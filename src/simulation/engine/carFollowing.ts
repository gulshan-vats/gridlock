import type { TrafficSignal } from '../../types/signal';
import {
  SAFE_FOLLOWING_DISTANCE_METERS,
  SIGNAL_STOP_LINE_METERS,
  VEHICLE_STOP_DISTANCE_METERS,
} from '../../utils/constants';
import type { RoadGraph } from '../graph/graphTypes';
import type { VehicleState } from '../../types/vehicle';
import type { SimVehicle } from './vehicleMovement';

export interface VehicleControlDecision {
  targetSpeedMps: number;
  maxAdvanceDistance: number;
  state: VehicleState;
}

/**
 * Evaluates car-following spacing and red traffic signal stop-lines
 * deterministically for every active vehicle on the road graph.
 */
export function evaluateVehicleControls(
  vehicles: SimVehicle[],
  graph: RoadGraph,
  signalByNodeId: Map<string, TrafficSignal>,
  simTimeSeconds: number
): Map<string, VehicleControlDecision> {
  const decisions = new Map<string, VehicleControlDecision>();

  // Group vehicles by current directed edge and sort descending by progress
  const byEdge = new Map<string, SimVehicle[]>();
  for (const v of vehicles) {
    const list = byEdge.get(v.currentEdgeId);
    if (list) {
      list.push(v);
    } else {
      byEdge.set(v.currentEdgeId, [v]);
    }
  }

  for (const list of byEdge.values()) {
    list.sort((a, b) => b.distanceAlongEdge - a.distanceAlongEdge);
  }

  // Track trailing vehicle distance on each edge for spillback checks across junctions
  const trailingDistanceOnEdge = new Map<string, number>();
  for (const [edgeId, list] of byEdge.entries()) {
    if (list.length > 0) {
      trailingDistanceOnEdge.set(
        edgeId,
        list[list.length - 1].distanceAlongEdge
      );
    }
  }

  for (const list of byEdge.values()) {
    for (let idx = 0; idx < list.length; idx++) {
      const v = list[idx];
      const edge = graph.edges.get(v.currentEdgeId);
      if (!edge) continue;

      const freeFlowMps = edge.speedLimitKmh / 3.6;
      let targetSpeedMps = freeFlowMps;
      let maxAdvanceDistance = edge.lengthMeters + 100;
      let state: VehicleState =
        v.rerouteFlashUntil > simTimeSeconds ? 'Rerouting' : 'Moving';

      // 1. Car-following check against nearest vehicle ahead on the same directed edge
      if (idx > 0) {
        const leader = list[idx - 1];
        const gap = leader.distanceAlongEdge - v.distanceAlongEdge;
        maxAdvanceDistance = Math.min(
          maxAdvanceDistance,
          Math.max(v.distanceAlongEdge, leader.distanceAlongEdge - VEHICLE_STOP_DISTANCE_METERS)
        );

        if (gap <= VEHICLE_STOP_DISTANCE_METERS) {
          targetSpeedMps = 0;
          state = 'Stopped';
        } else if (gap <= SAFE_FOLLOWING_DISTANCE_METERS) {
          const factor =
            (gap - VEHICLE_STOP_DISTANCE_METERS) /
            (SAFE_FOLLOWING_DISTANCE_METERS - VEHICLE_STOP_DISTANCE_METERS);
          const followSpeed = Math.min(freeFlowMps, leader.speedMps + 2.5) * factor;
          if (followSpeed < targetSpeedMps) {
            targetSpeedMps = Math.max(0, followSpeed);
            state = targetSpeedMps < 0.5 ? 'Stopped' : 'Slowing';
          }
        }
      } else {
        // 2. Leader on edge: check spillback onto next route edge if near end
        const distToEnd = edge.lengthMeters - v.distanceAlongEdge;
        const nextEdgeId = v.routeEdgeIds[v.routeIndex + 1];
        if (nextEdgeId && distToEnd < SAFE_FOLLOWING_DISTANCE_METERS) {
          const nextTrailing = trailingDistanceOnEdge.get(nextEdgeId);
          if (nextTrailing !== undefined) {
            const combinedGap = distToEnd + nextTrailing;
            if (combinedGap <= VEHICLE_STOP_DISTANCE_METERS) {
              targetSpeedMps = 0;
              maxAdvanceDistance = Math.min(maxAdvanceDistance, edge.lengthMeters - 1);
              state = 'Stopped';
            } else if (combinedGap <= SAFE_FOLLOWING_DISTANCE_METERS) {
              const factor =
                (combinedGap - VEHICLE_STOP_DISTANCE_METERS) /
                (SAFE_FOLLOWING_DISTANCE_METERS - VEHICLE_STOP_DISTANCE_METERS);
              targetSpeedMps = Math.min(targetSpeedMps, freeFlowMps * factor);
              state = 'Slowing';
            }
          }
        }
      }

      // 3. Traffic signal check at edge.toNodeId
      const signal = signalByNodeId.get(edge.toNodeId);
      if (signal && signal.state === 'red') {
        const distToStopLine = edge.lengthMeters - v.distanceAlongEdge;
        // Stop before intersection if approaching stop-line zone (don't trap vehicles already inside last 2m)
        if (distToStopLine >= 1.5 && distToStopLine <= SIGNAL_STOP_LINE_METERS * 2) {
          const stopPosition = Math.max(0, edge.lengthMeters - 4);
          maxAdvanceDistance = Math.min(maxAdvanceDistance, stopPosition);

          if (distToStopLine <= 5.5) {
            targetSpeedMps = 0;
            state = 'Stopped';
          } else {
            const factor = Math.max(
              0,
              (distToStopLine - 5.5) / (SIGNAL_STOP_LINE_METERS * 2 - 5.5)
            );
            const approachSpeed = freeFlowMps * factor;
            if (approachSpeed < targetSpeedMps) {
              targetSpeedMps = approachSpeed;
              if (state !== 'Stopped') state = 'Slowing';
            }
          }
        }
      }

      decisions.set(v.id, {
        targetSpeedMps,
        maxAdvanceDistance,
        state,
      });
    }
  }

  return decisions;
}
