import type { LngLat, RoadFeature } from '../../types/road';
import type { TrafficSignal } from '../../types/signal';
import type { VehicleRenderItem } from '../../types/vehicle';

export type SimulationStatus = 'idle' | 'running' | 'paused';
export type SimulationSpeed = 1 | 2 | 4;
export type TimeOfDayMode = 'normal' | 'morning_rush' | 'evening_rush';

export type CongestionLevel = 'smooth' | 'moderate' | 'heavy';

export interface EdgeCongestion {
  edgeId: string;
  roadId: string;
  coordinates: LngLat[];
  avgSpeedKmh: number;
  speedLimitKmh: number;
  vehicleCount: number;
  congestionRatio: number; // 0 = free-flow, 1 = gridlock
  level: CongestionLevel;
}

export interface CongestionDistribution {
  smooth: number;
  moderate: number;
  heavy: number;
}

export interface SimulationMetrics {
  carsOnRoad: number;
  avgTripTimeSeconds: number;
  avgSpeedKmh: number;
  activeSignals: number;
  completedTrips: number;
  congestionDistribution: CongestionDistribution;
  timestamp: number;
}

export type ActivityEventType =
  | 'road_closed'
  | 'road_reopened'
  | 'signal_placed'
  | 'congestion_detected'
  | 'vehicle_rerouted'
  | 'simulation_started'
  | 'simulation_paused'
  | 'simulation_reset'
  | 'demo_loaded';

export interface ActivityEvent {
  id: string;
  type: ActivityEventType;
  message: string;
  timestamp: number;
}

export interface GraphSummaryNode {
  id: string;
  position: LngLat;
  degree: number;
  isIntersection: boolean;
}

export interface GraphSummary {
  nodeCount: number;
  edgeCount: number;
  intersectionCount: number;
  disconnectedComponents: number;
  nodes: GraphSummaryNode[];
}

export type MainToWorkerMessage =
  | {
      type: 'INIT_OR_UPDATE_ROADS';
      payload: {
        roads: RoadFeature[];
      };
    }
  | {
      type: 'SET_STATUS';
      payload: {
        status: SimulationStatus;
      };
    }
  | {
      type: 'SET_PARAMS';
      payload: {
        speedMultiplier: SimulationSpeed;
        spawnRate: number; // target vehicles per minute / max target density
        timeOfDay: TimeOfDayMode;
      };
    }
  | {
      type: 'SYNC_SIGNALS';
      payload: {
        signals: TrafficSignal[];
      };
    }
  | {
      type: 'RESET';
    };

export type WorkerToMainMessage =
  | {
      type: 'GRAPH_BUILT';
      payload: {
        summary: GraphSummary;
      };
    }
  | {
      type: 'TICK_FRAME';
      payload: {
        vehicles: VehicleRenderItem[];
        signals: TrafficSignal[];
        simTimeSeconds: number;
      };
    }
  | {
      type: 'METRICS_UPDATE';
      payload: {
        metrics: SimulationMetrics;
        edgeCongestion: EdgeCongestion[];
      };
    }
  | {
      type: 'SIM_EVENTS';
      payload: {
        events: ActivityEvent[];
      };
    }
  | {
      type: 'ERROR';
      payload: {
        message: string;
      };
    };
