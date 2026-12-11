import type { LngLat, RoadFeature, RoadStatus } from '../../types/road';
import { HYDERABAD_CENTER, NODE_SNAP_TOLERANCE_METERS } from '../../utils/constants';
import { toLngLat, toLocalMeters, type Point2D } from '../../utils/geo';

export interface SplitSegment {
  roadId: string;
  roadName: string;
  speedLimit: number;
  status: RoadStatus;
  start: LngLat;
  end: LngLat;
}

interface RawSubSegment {
  roadId: string;
  roadName: string;
  speedLimit: number;
  status: RoadStatus;
  segIndex: number;
  aLngLat: LngLat;
  bLngLat: LngLat;
  a: Point2D;
  b: Point2D;
  splits: number[]; // sorted t in [0, 1]
}

function segmentIntersection2D(
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  p4: Point2D
): { t: number; u: number } | null {
  const dx1 = p2.x - p1.x;
  const dy1 = p2.y - p1.y;
  const dx2 = p4.x - p3.x;
  const dy2 = p4.y - p3.y;

  const denom = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(denom) < 1e-6) {
    return null; // parallel or collinear
  }

  const dx3 = p3.x - p1.x;
  const dy3 = p3.y - p1.y;

  const t = (dx3 * dy2 - dy3 * dx2) / denom;
  const u = (dx3 * dy1 - dy3 * dx1) / denom;

  if (t >= -1e-4 && t <= 1 + 1e-4 && u >= -1e-4 && u <= 1 + 1e-4) {
    return {
      t: Math.max(0, Math.min(1, t)),
      u: Math.max(0, Math.min(1, u)),
    };
  }
  return null;
}

function projectPointToSegment2D(
  p: Point2D,
  a: Point2D,
  b: Point2D
): { t: number; dist: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) {
    return { t: 0, dist: Math.hypot(p.x - a.x, p.y - a.y) };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const px = a.x + dx * t;
  const py = a.y + dy * t;
  return { t, dist: Math.hypot(p.x - px, p.y - py) };
}

/**
 * Splits intersecting and T-junction segments across all road features
 * so shared crossings become explicit graph junctions.
 */
export function detectAndSplitIntersections(roads: RoadFeature[]): SplitSegment[] {
  const origin = HYDERABAD_CENTER;
  const rawSegments: RawSubSegment[] = [];

  for (const road of roads) {
    const coords = road.geometry.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;

    for (let i = 1; i < coords.length; i++) {
      const aLngLat = coords[i - 1];
      const bLngLat = coords[i];
      const a = toLocalMeters(aLngLat, origin);
      const b = toLocalMeters(bLngLat, origin);
      if (Math.hypot(b.x - a.x, b.y - a.y) < 1) continue;

      rawSegments.push({
        roadId: road.properties.id,
        roadName: road.properties.name,
        speedLimit: road.properties.speedLimit,
        status: road.properties.status,
        segIndex: i - 1,
        aLngLat,
        bLngLat,
        a,
        b,
        splits: [0, 1],
      });
    }
  }

  for (let i = 0; i < rawSegments.length; i++) {
    const s1 = rawSegments[i];
    for (let j = i + 1; j < rawSegments.length; j++) {
      const s2 = rawSegments[j];
      // Skip consecutive segments of the same road
      if (
        s1.roadId === s2.roadId &&
        Math.abs(s1.segIndex - s2.segIndex) <= 1
      ) {
        continue;
      }

      // 1. Proper / touching segment-segment intersection
      const hit = segmentIntersection2D(s1.a, s1.b, s2.a, s2.b);
      if (hit) {
        s1.splits.push(hit.t);
        s2.splits.push(hit.u);
      }

      // 2. Endpoint-to-segment T-junction snapping within tolerance
      const p1OnS2 = projectPointToSegment2D(s1.a, s2.a, s2.b);
      if (p1OnS2.dist <= NODE_SNAP_TOLERANCE_METERS) {
        s2.splits.push(p1OnS2.t);
      }
      const p2OnS2 = projectPointToSegment2D(s1.b, s2.a, s2.b);
      if (p2OnS2.dist <= NODE_SNAP_TOLERANCE_METERS) {
        s2.splits.push(p2OnS2.t);
      }
      const q1OnS1 = projectPointToSegment2D(s2.a, s1.a, s1.b);
      if (q1OnS1.dist <= NODE_SNAP_TOLERANCE_METERS) {
        s1.splits.push(q1OnS1.t);
      }
      const q2OnS1 = projectPointToSegment2D(s2.b, s1.a, s1.b);
      if (q2OnS1.dist <= NODE_SNAP_TOLERANCE_METERS) {
        s1.splits.push(q2OnS1.t);
      }
    }
  }

  const result: SplitSegment[] = [];

  for (const seg of rawSegments) {
    const len = Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y);
    const sorted = [...seg.splits].sort((x, y) => x - y);
    const deduped: number[] = [0];

    for (const t of sorted) {
      const prev = deduped[deduped.length - 1];
      if ((t - prev) * len >= 1.5 && (1 - t) * len >= 1.5) {
        deduped.push(t);
      }
    }
    deduped.push(1);

    for (let k = 1; k < deduped.length; k++) {
      const t0 = deduped[k - 1];
      const t1 = deduped[k];
      if ((t1 - t0) * len < 1) continue;

      const p0: Point2D = {
        x: seg.a.x + (seg.b.x - seg.a.x) * t0,
        y: seg.a.y + (seg.b.y - seg.a.y) * t0,
      };
      const p1: Point2D = {
        x: seg.a.x + (seg.b.x - seg.a.x) * t1,
        y: seg.a.y + (seg.b.y - seg.a.y) * t1,
      };

      result.push({
        roadId: seg.roadId,
        roadName: seg.roadName,
        speedLimit: seg.speedLimit,
        status: seg.status,
        start: t0 === 0 ? seg.aLngLat : toLngLat(p0, origin),
        end: t1 === 1 ? seg.bLngLat : toLngLat(p1, origin),
      });
    }
  }

  return result;
}
