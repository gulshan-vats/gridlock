export const HYDERABAD_CENTER: [number, number] = [78.4482, 17.4239];
export const INITIAL_ZOOM = 14.3;

export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export const DEFAULT_SPEED_LIMIT_KMH = 40;
export const SIGNAL_CYCLE_SECONDS = 8;
export const NODE_SNAP_TOLERANCE_METERS = 8;
export const SIMULATION_TICK_MS = 50; // 20 Hz deterministic tick
export const METRICS_EMIT_INTERVAL_MS = 500;
export const SAFE_FOLLOWING_DISTANCE_METERS = 14;
export const VEHICLE_STOP_DISTANCE_METERS = 8;
export const SIGNAL_STOP_LINE_METERS = 12;

export const TIME_OF_DAY_CONFIG = {
  normal: {
    label: 'Normal',
    windowLabel: '12:00 – 16:00',
    spawnMultiplier: 1.0,
    hour: 13,
  },
  morning_rush: {
    label: 'Morning Rush',
    windowLabel: '08:00 – 10:00',
    spawnMultiplier: 1.85,
    hour: 9,
  },
  evening_rush: {
    label: 'Evening Rush',
    windowLabel: '17:00 – 19:00',
    spawnMultiplier: 2.1,
    hour: 18,
  },
} as const;
