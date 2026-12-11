import { TIME_OF_DAY_CONFIG } from '../../utils/constants';
import type { RoadGraph } from '../graph/graphTypes';
import { findRouteAStar, getReachableNodes } from '../pathfinding/astar';
import type { TimeOfDayMode } from '../types/simulationTypes';
import { interpolateAlongEdge, type SimVehicle } from './vehicleMovement';

export interface SpawnContext {
  vehicles: SimVehicle[];
  graph: RoadGraph;
  spawnRate: number;
  timeOfDay: TimeOfDayMode;
  simTimeSeconds: number;
  nextVehicleSeq: number;
}

export function getEffectiveTargetVehicles(
  spawnRate: number,
  timeOfDay: TimeOfDayMode
): number {
  const mult = TIME_OF_DAY_CONFIG[timeOfDay].spawnMultiplier;
  return Math.max(0, Math.round(spawnRate * mult));
}

export function pickRandomOpenRoute(
  graph: RoadGraph,
  preferredStartNodeId?: string
): { startNodeId: string; goalNodeId: string; routeEdgeIds: string[] } | null {
  const openNodes = graph.nodeList.filter((node) =>
    node.outgoingEdgeIds.some((eid) => graph.edges.get(eid)?.status === 'Open')
  );
  if (openNodes.length < 2) return null;

  const startNode = preferredStartNodeId
    ? graph.nodes.get(preferredStartNodeId) ??
      openNodes[Math.floor(Math.random() * openNodes.length)]
    : openNodes[Math.floor(Math.random() * openNodes.length)];

  const reachable = getReachableNodes(graph, startNode.id);
  if (reachable.length === 0) return null;

  // Prefer nodes at least a few hops away if available
  const goalNodeId = reachable[Math.floor(Math.random() * reachable.length)];
  const routeEdgeIds = findRouteAStar(graph, startNode.id, goalNodeId);
  if (!routeEdgeIds || routeEdgeIds.length === 0) return null;

  return { startNodeId: startNode.id, goalNodeId, routeEdgeIds };
}

export function spawnVehicleIfNeeded(
  ctx: SpawnContext
): { spawned: SimVehicle | null; nextSeq: number } {
  const target = getEffectiveTargetVehicles(ctx.spawnRate, ctx.timeOfDay);
  if (ctx.vehicles.length >= target) {
    return { spawned: null, nextSeq: ctx.nextVehicleSeq };
  }

  const route = pickRandomOpenRoute(ctx.graph);
  if (!route) {
    return { spawned: null, nextSeq: ctx.nextVehicleSeq };
  }

  const firstEdge = ctx.graph.edges.get(route.routeEdgeIds[0]);
  if (!firstEdge || firstEdge.status === 'Closed') {
    return { spawned: null, nextSeq: ctx.nextVehicleSeq };
  }

  // Prevent spawning directly on top of another vehicle at edge entry
  const tooClose = ctx.vehicles.some(
    (v) => v.currentEdgeId === firstEdge.id && v.distanceAlongEdge < 14
  );
  if (tooClose) {
    return { spawned: null, nextSeq: ctx.nextVehicleSeq };
  }

  const initialSpeedMps = (firstEdge.speedLimitKmh / 3.6) * 0.75;
  const { position, bearing } = interpolateAlongEdge(firstEdge, 0);

  const vehicle: SimVehicle = {
    id: `veh-${ctx.nextVehicleSeq}`,
    routeEdgeIds: route.routeEdgeIds,
    routeIndex: 0,
    currentEdgeId: firstEdge.id,
    distanceAlongEdge: 0,
    speedMps: initialSpeedMps,
    targetSpeedMps: firstEdge.speedLimitKmh / 3.6,
    state: 'Moving',
    position,
    bearing,
    tripStartTime: ctx.simTimeSeconds,
    goalNodeId: route.goalNodeId,
    rerouteFlashUntil: 0,
  };

  return {
    spawned: vehicle,
    nextSeq: ctx.nextVehicleSeq + 1,
  };
}
