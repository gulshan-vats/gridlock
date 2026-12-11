import { create } from 'zustand';
import type {
  ActivityEvent,
  ActivityEventType,
  EdgeCongestion,
  SimulationMetrics,
} from '../simulation/types/simulationTypes';

export interface SpeedHistoryPoint {
  timeLabel: string;
  timestamp: number;
  avgSpeedKmh: number;
  carsOnRoad: number;
}

export interface MetricsSnapshot {
  label: string;
  capturedAt: number;
  metrics: SimulationMetrics;
}

const EMPTY_METRICS: SimulationMetrics = {
  carsOnRoad: 0,
  avgTripTimeSeconds: 0,
  avgSpeedKmh: 0,
  activeSignals: 0,
  completedTrips: 0,
  congestionDistribution: {
    smooth: 0,
    moderate: 0,
    heavy: 0,
  },
  timestamp: Date.now(),
};

interface AnalyticsState {
  metrics: SimulationMetrics;
  speedHistory: SpeedHistoryPoint[];
  edgeCongestion: EdgeCongestion[];
  activityFeed: ActivityEvent[];
  beforeSnapshot: MetricsSnapshot | null;
  afterSnapshot: MetricsSnapshot | null;

  pushMetricsUpdate: (
    metrics: SimulationMetrics,
    edgeCongestion: EdgeCongestion[]
  ) => void;
  pushEvents: (events: ActivityEvent[]) => void;
  logEvent: (type: ActivityEventType, message: string) => void;
  captureSnapshot: (slot: 'before' | 'after') => void;
  clearSnapshots: () => void;
  resetAnalytics: () => void;
}

function formatClock(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export const useAnalyticsStore = create<AnalyticsState>((set, get) => ({
  metrics: EMPTY_METRICS,
  speedHistory: [],
  edgeCongestion: [],
  activityFeed: [],
  beforeSnapshot: null,
  afterSnapshot: null,

  pushMetricsUpdate: (metrics, edgeCongestion) => {
    const now = Date.now();
    const cutoff = now - 60_000;
    const prev = get().speedHistory;
    const last = prev[prev.length - 1];

    // Sample chart points at ~1s intervals to keep 60s window clean
    const shouldAppend = !last || now - last.timestamp >= 950;
    const nextHistory = shouldAppend
      ? [
          ...prev.filter((p) => p.timestamp >= cutoff),
          {
            timeLabel: formatClock(now),
            timestamp: now,
            avgSpeedKmh: Number(metrics.avgSpeedKmh.toFixed(1)),
            carsOnRoad: metrics.carsOnRoad,
          },
        ]
      : prev;

    set({
      metrics,
      edgeCongestion,
      speedHistory: nextHistory,
    });
  },

  pushEvents: (events) => {
    if (events.length === 0) return;
    set((state) => ({
      activityFeed: [...events.reverse(), ...state.activityFeed].slice(0, 60),
    }));
  },

  logEvent: (type, message) => {
    const event: ActivityEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      message,
      timestamp: Date.now(),
    };
    set((state) => ({
      activityFeed: [event, ...state.activityFeed].slice(0, 60),
    }));
  },

  captureSnapshot: (slot) => {
    const { metrics } = get();
    const snapshot: MetricsSnapshot = {
      label: slot === 'before' ? 'Before' : 'After',
      capturedAt: Date.now(),
      metrics: {
        ...metrics,
        congestionDistribution: { ...metrics.congestionDistribution },
      },
    };
    if (slot === 'before') {
      set({ beforeSnapshot: snapshot });
    } else {
      set({ afterSnapshot: snapshot });
    }
  },

  clearSnapshots: () => set({ beforeSnapshot: null, afterSnapshot: null }),

  resetAnalytics: () =>
    set({
      metrics: { ...EMPTY_METRICS, timestamp: Date.now() },
      speedHistory: [],
      edgeCongestion: [],
    }),
}));
