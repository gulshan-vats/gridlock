import type { CongestionDistribution, SimulationMetrics } from '../types/simulationTypes';
import type { SimVehicle } from './vehicleMovement';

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
