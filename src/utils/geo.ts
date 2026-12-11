import type { LngLat } from '../types/road';

const EARTH_RADIUS_M = 6371000;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export interface Point2D {
  x: number;
  y: number;
}

export function haversineMeters(a: LngLat, b: LngLat): number {
  const dLat = (b[1] - a[1]) * DEG_TO_RAD;
  const dLng = (b[0] - a[0]) * DEG_TO_RAD;
  const lat1 = a[1] * DEG_TO_RAD;
  const lat2 = b[1] * DEG_TO_RAD;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function polylineLengthMeters(coords: LngLat[]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineMeters(coords[i - 1], coords[i]);
  }
  return total;
}

/**
 * Local equirectangular projection in meters relative to an origin [lng, lat].
 * Highly accurate for city-scale geometry (Hyderabad neighborhood / metro scale).
 */
export function toLocalMeters(point: LngLat, origin: LngLat): Point2D {
  const cosLat = Math.cos(origin[1] * DEG_TO_RAD);
  const x = (point[0] - origin[0]) * DEG_TO_RAD * EARTH_RADIUS_M * cosLat;
  const y = (point[1] - origin[1]) * DEG_TO_RAD * EARTH_RADIUS_M;
  return { x, y };
}

export function toLngLat(p: Point2D, origin: LngLat): LngLat {
  const cosLat = Math.cos(origin[1] * DEG_TO_RAD);
  const lng = origin[0] + (p.x / (EARTH_RADIUS_M * cosLat)) * RAD_TO_DEG;
  const lat = origin[1] + (p.y / EARTH_RADIUS_M) * RAD_TO_DEG;
  return [lng, lat];
}

export function computeBearingDegrees(from: LngLat, to: LngLat): number {
  const lat1 = from[1] * DEG_TO_RAD;
  const lat2 = to[1] * DEG_TO_RAD;
  const dLng = (to[0] - from[0]) * DEG_TO_RAD;

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const brng = Math.atan2(y, x) * RAD_TO_DEG;
  return (brng + 360) % 360;
}

export function pointToSegmentDistanceMeters(
  p: LngLat,
  a: LngLat,
  b: LngLat
): { distanceMeters: number; closest: LngLat; t: number } {
  const mp = toLocalMeters(p, a);
  const mb = toLocalMeters(b, a);
  const lenSq = mb.x * mb.x + mb.y * mb.y;
  if (lenSq < 1e-9) {
    return { distanceMeters: Math.hypot(mp.x, mp.y), closest: a, t: 0 };
  }
  const t = Math.max(0, Math.min(1, (mp.x * mb.x + mp.y * mb.y) / lenSq));
  const proj = { x: mb.x * t, y: mb.y * t };
  const dx = mp.x - proj.x;
  const dy = mp.y - proj.y;
  return {
    distanceMeters: Math.hypot(dx, dy),
    closest: toLngLat(proj, a),
    t,
  };
}
