import type { LngLat } from '../../types/road';
import type { VehicleRenderItem, VehicleState } from '../../types/vehicle';
import { computeBearingDegrees } from '../../utils/geo';
import type { GraphEdge } from '../graph/graphTypes';

export interface SimVehicle {
  id: string;
  routeEdgeIds: string[];
  routeIndex: number;
  currentEdgeId: string;
  distanceAlongEdge: number; // meters from edge start
  speedMps: number;
  targetSpeedMps: number;
  state: VehicleState;
  position: LngLat;
  bearing: number;
  tripStartTime: number;
  goalNodeId: string;
  rerouteFlashUntil: number;
}

export function interpolateAlongEdge(
  edge: GraphEdge,
  distanceMeters: number
): { position: LngLat; bearing: number } {
  const coords = edge.coordinates;
  if (coords.length < 2) {
    return {
      position: coords[0] ?? [0, 0],
      bearing: edge.bearingStart,
    };
  }
  const t = Math.max(
    0,
    Math.min(1, edge.lengthMeters > 0 ? distanceMeters / edge.lengthMeters : 0)
  );
  const start = coords[0];
  const end = coords[coords.length - 1];
  const position: LngLat = [
    start[0] + (end[0] - start[0]) * t,
    start[1] + (end[1] - start[1]) * t,
  ];
  const bearing = computeBearingDegrees(start, end);
  return { position, bearing };
}

export function toRenderItem(v: SimVehicle): VehicleRenderItem {
  return {
    id: v.id,
    position: v.position,
    bearing: v.bearing,
    speedKmh: v.speedMps * 3.6,
    state: v.state,
    edgeId: v.currentEdgeId,
  };
}
