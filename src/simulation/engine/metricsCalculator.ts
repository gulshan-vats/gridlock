import type { RoadGraph } from '../graph/graphTypes';
import type {
  CongestionDistribution,
  CongestionLevel,
  EdgeCongestion,
  SimulationMetrics,
} from '../types/simulationTypes';
import type { SimVehicle } from './vehicleMovement';

export function computeEdgeCongestion(
  graph: RoadGraph,
  vehicles: SimVehicle[]
): {
  edgeCongestion: EdgeCongestion[];
  distribution: CongestionDistribution;
} {
  // Aggregate per undirected road segment so overlapping bidirectional lanes show combined load cleanly
  const grouped = new Map<
    string,
    {
      edgeId: string;
      roadId: string;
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
      (speedRatio < 0.42 || item.stoppedCount >= 2 || congestionRatio >= 0.58)
    ) {
      level = 'heavy';
    } else if (vehicleCount > 0 && speedRatio < 0.75) {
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

export function computeSimulationMetrics(
  vehicles: SimVehicle[],
  completedTripDurations: number[],
  activeSignalsCount: number,
  distribution: CongestionDistribution
): SimulationMetrics {
  const carsOnRoad = vehicles.length;
  const avgSpeedKmh =
    carsOnRoad > 0
      ? vehicles.reduce((acc, v) => acc + v.speedMps * 3.6, 0) / carsOnRoad
      : 0;

  const recentTrips = completedTripDurations.slice(-50);
  const avgTripTimeSeconds =
    recentTrips.length > 0
      ? recentTrips.reduce((a, b) => a + b, 0) / recentTrips.length
      : 0;

  return {
    carsOnRoad,
    avgTripTimeSeconds,
    avgSpeedKmh,
    activeSignals: activeSignalsCount,
    completedTrips: completedTripDurations.length,
    congestionDistribution: distribution,
    timestamp: Date.now(),
  };
}
