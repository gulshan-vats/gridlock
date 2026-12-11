import type { RoadGraph } from '../graph/graphTypes';
import type {
  CongestionDistribution,
  CongestionLevel,
  EdgeCongestion,
} from '../types/simulationTypes';
import type { SimVehicle } from './vehicleMovement';

export function computeEdgeCongestion(
  graph: RoadGraph,
  vehicles: SimVehicle[]
): {
  edgeCongestion: EdgeCongestion[];
  distribution: CongestionDistribution;
} {
  const grouped = new Map<
    string,
    {
      edgeId: string;
      roadId: string;
      roadName: string;
      coordinates: [number, number][];
      speedLimitKmh: number;
      speeds: number[];
      stoppedCount: number;
    }
  >();

  for (const edge of graph.edgeList) {
    if (edge.status === 'Closed') continue;
    if (!grouped.has(edge.undirectedKey)) {
      grouped.set(edge.undirectedKey, {
        edgeId: edge.id,
        roadId: edge.roadId,
        roadName: edge.roadName,
        coordinates: edge.coordinates,
        speedLimitKmh: edge.speedLimitKmh,
        speeds: [],
        stoppedCount: 0,
      });
    }
  }

  for (const v of vehicles) {
    const edge = graph.edges.get(v.currentEdgeId);
    if (!edge) continue;
    const entry = grouped.get(edge.undirectedKey);
    if (!entry) continue;
    entry.speeds.push(v.speedMps * 3.6);
    if (v.state === 'Stopped') entry.stoppedCount++;
  }

  const distribution: CongestionDistribution = {
    smooth: 0,
    moderate: 0,
    heavy: 0,
  };

  const edgeCongestion: EdgeCongestion[] = [];

  for (const item of grouped.values()) {
    const vehicleCount = item.speeds.length;
    const avgSpeedKmh =
      vehicleCount > 0
        ? item.speeds.reduce((a, b) => a + b, 0) / vehicleCount
        : item.speedLimitKmh;

    const speedRatio =
      item.speedLimitKmh > 0 ? avgSpeedKmh / item.speedLimitKmh : 1;
    const congestionRatio =
      vehicleCount === 0 ? 0 : Math.max(0, Math.min(1, 1 - speedRatio));

    let level: CongestionLevel = 'smooth';
    if (
      vehicleCount > 0 &&
      (speedRatio < 0.45 || item.stoppedCount >= 2 || congestionRatio >= 0.55)
    ) {
      level = 'heavy';
    } else if (vehicleCount > 0 && speedRatio < 0.78) {
      level = 'moderate';
    }

    distribution[level]++;

    edgeCongestion.push({
      edgeId: item.edgeId,
      roadId: item.roadId,
      coordinates: item.coordinates,
      avgSpeedKmh,
      speedLimitKmh: item.speedLimitKmh,
      vehicleCount,
      congestionRatio,
      level,
    });
  }

  return { edgeCongestion, distribution };
}
