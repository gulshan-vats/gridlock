import type { RoadFeature } from '../../types/road';
import type { TrafficSignal } from '../../types/signal';
import {
  METRICS_EMIT_INTERVAL_MS,
  SIMULATION_TICK_MS,
} from '../../utils/constants';
import { buildRoadGraph } from '../graph/buildGraph';
import type { RoadGraph } from '../graph/graphTypes';
import { findRouteAStar } from '../pathfinding/astar';
import { evaluateVehicleControls } from '../engine/carFollowing';
import { computeEdgeCongestion } from '../engine/congestionCalculator';
import { computeSimulationMetrics } from '../engine/metricsCalculator';
import {
  buildSignalLookup,
  stepTrafficSignals,
} from '../engine/trafficSignalManager';
import {
  getEffectiveTargetVehicles,
  pickRandomOpenRoute,
  spawnVehicleIfNeeded,
} from '../engine/vehicleManager';
import {
  interpolateAlongEdge,
  toRenderItem,
  type SimVehicle,
} from '../engine/vehicleMovement';
import type {
  ActivityEvent,
  MainToWorkerMessage,
  SimulationSpeed,
  SimulationStatus,
  TimeOfDayMode,
  WorkerToMainMessage,
} from '../types/simulationTypes';

let roads: RoadFeature[] = [];
let graph: RoadGraph = buildRoadGraph([]);
let vehicles: SimVehicle[] = [];
let signals: TrafficSignal[] = [];
let status: SimulationStatus = 'idle';
let speedMultiplier: SimulationSpeed = 1;
let spawnRate = 35;
let timeOfDay: TimeOfDayMode = 'normal';

let simTimeSeconds = 0;
let nextVehicleSeq = 1;
let completedTripDurations: number[] = [];
let spawnCooldownSeconds = 0;
let lastMetricsEmitMs = 0;
let timerHandle: ReturnType<typeof setInterval> | null = null;
const lastCongestionAlertByRoad = new Map<string, number>();

function post(msg: WorkerToMainMessage) {
  self.postMessage(msg);
}

function makeEvent(
  type: ActivityEvent['type'],
  message: string
): ActivityEvent {
  return {
    id: `wevt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    message,
    timestamp: Date.now(),
  };
}

function reconcileVehiclesWithUpdatedGraph() {
  const newEvents: ActivityEvent[] = [];
  const nextVehicles: SimVehicle[] = [];
  let reroutedCount = 0;

  for (const v of vehicles) {
    // Check if current edge still exists and is open
    const matchedEdge = graph.edgeList.find(
      (e) => e.id === v.currentEdgeId && e.status === 'Open'
    );

    if (matchedEdge) {
      // Also validate remaining route edges are open
      const remainingValid = v.routeEdgeIds
        .slice(v.routeIndex)
        .every((eid) => graph.edges.get(eid)?.status === 'Open');

      if (remainingValid) {
        v.distanceAlongEdge = Math.min(
          v.distanceAlongEdge,
          matchedEdge.lengthMeters
        );
        const interp = interpolateAlongEdge(matchedEdge, v.distanceAlongEdge);
        v.position = interp.position;
        v.bearing = interp.bearing;
        nextVehicles.push(v);
        continue;
      }

      // Current edge is open, try rerouting from current edge's destination node
      const nextRoute = findRouteAStar(
        graph,
        matchedEdge.toNodeId,
        v.goalNodeId
      );
      if (nextRoute) {
        v.routeEdgeIds = [matchedEdge.id, ...nextRoute];
        v.routeIndex = 0;
        v.state = 'Rerouting';
        v.rerouteFlashUntil = simTimeSeconds + 1.5;
        reroutedCount++;
        nextVehicles.push(v);
        continue;
      }
    }

    // Current edge closed or goal unreachable: try picking a fresh route from nearest valid node
    const oldEdge = graph.edges.get(v.currentEdgeId);
    const anchorNodeId = oldEdge?.fromNodeId;
    const replacement = anchorNodeId
      ? pickRandomOpenRoute(graph, anchorNodeId)
      : null;

    if (replacement) {
      const startEdge = graph.edges.get(replacement.routeEdgeIds[0]);
      if (startEdge) {
        v.routeEdgeIds = replacement.routeEdgeIds;
        v.routeIndex = 0;
        v.currentEdgeId = startEdge.id;
        v.distanceAlongEdge = 0;
        v.goalNodeId = replacement.goalNodeId;
        v.state = 'Rerouting';
        v.rerouteFlashUntil = simTimeSeconds + 1.5;
        const interp = interpolateAlongEdge(startEdge, 0);
        v.position = interp.position;
        v.bearing = interp.bearing;
        reroutedCount++;
        nextVehicles.push(v);
      }
    }
    // Otherwise vehicle safely despawns when subgraph is disconnected
  }

  vehicles = nextVehicles;
  if (reroutedCount > 0) {
    newEvents.push(
      makeEvent(
        'vehicle_rerouted',
        `${reroutedCount} vehicle${reroutedCount === 1 ? '' : 's'} rerouted via A*`
      )
    );
  }
  if (newEvents.length > 0) {
    post({ type: 'SIM_EVENTS', payload: { events: newEvents } });
  }
}

function stepSimulation(dtSeconds: number) {
  simTimeSeconds += dtSeconds;

  // Advance traffic signals using exact simulation clock
  signals = stepTrafficSignals(signals, dtSeconds);
  const signalLookup = buildSignalLookup(signals);

  // Trim excess vehicles if user lowered spawn rate slider
  const maxTarget = getEffectiveTargetVehicles(spawnRate, timeOfDay);
  if (vehicles.length > maxTarget) {
    vehicles = vehicles.slice(0, maxTarget);
  }

  // Spawn vehicles gradually
  spawnCooldownSeconds -= dtSeconds;
  if (spawnCooldownSeconds <= 0 && vehicles.length < maxTarget) {
    const { spawned, nextSeq } = spawnVehicleIfNeeded({
      vehicles,
      graph,
      spawnRate,
      timeOfDay,
      simTimeSeconds,
      nextVehicleSeq,
    });
    nextVehicleSeq = nextSeq;
    if (spawned) {
      vehicles.push(spawned);
      spawnCooldownSeconds = 0.25;
    } else {
      spawnCooldownSeconds = 0.5;
    }
  }

  // Evaluate car-following & signal stop-line controls before advancing positions
  const controlDecisions = evaluateVehicleControls(
    vehicles,
    graph,
    signalLookup,
    simTimeSeconds
  );

  // Advance vehicles along their A* routes
  const updated: SimVehicle[] = [];
  for (const v of vehicles) {
    const edge = graph.edges.get(v.currentEdgeId);
    if (!edge || edge.status === 'Closed') {
      continue;
    }

    const decision = controlDecisions.get(v.id);
    const desiredSpeedMps = decision
      ? decision.targetSpeedMps
      : edge.speedLimitKmh / 3.6;

    const accel = 4.5;
    const decel = 9.5;
    if (v.speedMps < desiredSpeedMps) {
      v.speedMps = Math.min(desiredSpeedMps, v.speedMps + accel * dtSeconds);
    } else if (v.speedMps > desiredSpeedMps) {
      v.speedMps = Math.max(desiredSpeedMps, v.speedMps - decel * dtSeconds);
    }

    let nextDist = v.distanceAlongEdge + v.speedMps * dtSeconds;
    if (decision) {
      nextDist = Math.min(nextDist, decision.maxAdvanceDistance);
    }
    v.distanceAlongEdge = Math.max(v.distanceAlongEdge, nextDist);

    v.state = decision
      ? decision.state
      : v.rerouteFlashUntil > simTimeSeconds
        ? 'Rerouting'
        : 'Moving';

    // Advance across edge boundary if reached end
    if (v.distanceAlongEdge >= edge.lengthMeters) {
      const overflow = v.distanceAlongEdge - edge.lengthMeters;
      const nextIndex = v.routeIndex + 1;

      if (nextIndex < v.routeEdgeIds.length) {
        const nextEdge = graph.edges.get(v.routeEdgeIds[nextIndex]);
        if (nextEdge && nextEdge.status === 'Open') {
          v.routeIndex = nextIndex;
          v.currentEdgeId = nextEdge.id;
          v.distanceAlongEdge = Math.min(overflow, nextEdge.lengthMeters);
          const interp = interpolateAlongEdge(nextEdge, v.distanceAlongEdge);
          v.position = interp.position;
          v.bearing = interp.bearing;
          updated.push(v);
          continue;
        }
      }

      // Trip finished: record trip duration and assign a new reachable route
      const duration = Math.max(1, simTimeSeconds - v.tripStartTime);
      completedTripDurations.push(duration);
      if (completedTripDurations.length > 200) {
        completedTripDurations = completedTripDurations.slice(-100);
      }

      const nextRoute = pickRandomOpenRoute(graph, edge.toNodeId);
      if (nextRoute) {
        const startEdge = graph.edges.get(nextRoute.routeEdgeIds[0]);
        if (startEdge) {
          v.routeEdgeIds = nextRoute.routeEdgeIds;
          v.routeIndex = 0;
          v.currentEdgeId = startEdge.id;
          v.distanceAlongEdge = 0;
          v.goalNodeId = nextRoute.goalNodeId;
          v.tripStartTime = simTimeSeconds;
          const interp = interpolateAlongEdge(startEdge, 0);
          v.position = interp.position;
          v.bearing = interp.bearing;
          updated.push(v);
        }
      }
      continue;
    }

    const interp = interpolateAlongEdge(edge, v.distanceAlongEdge);
    v.position = interp.position;
    v.bearing = interp.bearing;
    updated.push(v);
  }

  vehicles = updated;
}

function emitFrameAndMetrics(forceMetrics = false) {
  post({
    type: 'TICK_FRAME',
    payload: {
      vehicles: vehicles.map(toRenderItem),
      signals,
      simTimeSeconds,
    },
  });

  const now = Date.now();
  if (forceMetrics || now - lastMetricsEmitMs >= METRICS_EMIT_INTERVAL_MS) {
    lastMetricsEmitMs = now;
    const { edgeCongestion, distribution } = computeEdgeCongestion(
      graph,
      vehicles
    );

    const congestionEvents: ActivityEvent[] = [];
    for (const ec of edgeCongestion) {
      if (ec.level === 'heavy') {
        const lastAlert = lastCongestionAlertByRoad.get(ec.roadId) ?? 0;
        if (now - lastAlert > 8000) {
          lastCongestionAlertByRoad.set(ec.roadId, now);
          const roadName =
            roads.find((r) => r.properties.id === ec.roadId)?.properties.name ??
            'Road segment';
          congestionEvents.push(
            makeEvent(
              'congestion_detected',
              `Heavy congestion on ${roadName} (${ec.avgSpeedKmh.toFixed(0)} km/h)`
            )
          );
        }
      }
    }
    if (congestionEvents.length > 0) {
      post({ type: 'SIM_EVENTS', payload: { events: congestionEvents.slice(0, 2) } });
    }

    const metrics = computeSimulationMetrics(
      vehicles,
      completedTripDurations,
      signals.length,
      distribution
    );
    post({
      type: 'METRICS_UPDATE',
      payload: {
        metrics,
        edgeCongestion,
      },
    });
  }
}

function startLoop() {
  if (timerHandle !== null) return;
  const dtSeconds = SIMULATION_TICK_MS / 1000;
  timerHandle = setInterval(() => {
    if (status !== 'running') return;
    for (let s = 0; s < speedMultiplier; s++) {
      stepSimulation(dtSeconds);
    }
    emitFrameAndMetrics(false);
  }, SIMULATION_TICK_MS);
}

function stopLoop() {
  if (timerHandle !== null) {
    clearInterval(timerHandle);
    timerHandle = null;
  }
}

self.onmessage = (event: MessageEvent<MainToWorkerMessage>) => {
  try {
    const msg = event.data;
    switch (msg.type) {
      case 'INIT_OR_UPDATE_ROADS': {
        roads = msg.payload.roads;
        graph = buildRoadGraph(roads);
        post({
          type: 'GRAPH_BUILT',
          payload: { summary: graph.summary },
        });
        reconcileVehiclesWithUpdatedGraph();
        emitFrameAndMetrics(true);
        break;
      }

      case 'SET_STATUS': {
        status = msg.payload.status;
        if (status === 'running') {
          startLoop();
        } else {
          stopLoop();
        }
        emitFrameAndMetrics(true);
        break;
      }

      case 'SET_PARAMS': {
        speedMultiplier = msg.payload.speedMultiplier;
        spawnRate = msg.payload.spawnRate;
        timeOfDay = msg.payload.timeOfDay;
        break;
      }

      case 'SYNC_SIGNALS': {
        signals = msg.payload.signals;
        emitFrameAndMetrics(true);
        break;
      }

      case 'RESET': {
        stopLoop();
        status = 'idle';
        vehicles = [];
        simTimeSeconds = 0;
        completedTripDurations = [];
        spawnCooldownSeconds = 0;
        signals = signals.map((s) => ({
          ...s,
          activeAxis: 'ns',
          state: 'green',
          remainingSeconds: s.cycleSeconds,
        }));
        emitFrameAndMetrics(true);
        break;
      }
    }
  } catch (err) {
    post({
      type: 'ERROR',
      payload: {
        message: err instanceof Error ? err.message : 'Simulation worker error',
      },
    });
  }
};
