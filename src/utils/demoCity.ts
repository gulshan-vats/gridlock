import { buildRoadGraph } from '../simulation/graph/buildGraph';
import type { LngLat, RoadFeature } from '../types/road';
import type { TrafficSignal } from '../types/signal';
import { SIGNAL_CYCLE_SECONDS } from './constants';
import { haversineMeters } from './geo';

/**
 * Deterministic Hyderabad Urban Demo Network (Banjara Hills / Panjagutta corridor).
 * - 15 connected road segments
 * - 9 intersections (3x3 arterial lattice + bypass links)
 * - 1 deliberate central bottleneck (22 km/h)
 * - Parallel northern & southern alternate bypass routes
 * - 4 pre-placed traffic signals at major junctions
 */
const NODES: Record<string, LngLat> = {
  NW: [78.4415, 17.4295],
  NC: [78.4482, 17.4295],
  NE: [78.4549, 17.4295],

  CW: [78.4415, 17.4240],
  CC: [78.4482, 17.4240], // Central Hub
  CE: [78.4549, 17.4240],

  SW: [78.4415, 17.4185],
  SC: [78.4482, 17.4185],
  SE: [78.4549, 17.4185],
};

interface DemoEdgeSpec {
  id: string;
  name: string;
  from: keyof typeof NODES;
  to: keyof typeof NODES;
  speedLimit: number;
  via?: LngLat[];
}

const DEMO_SEGMENTS: DemoEdgeSpec[] = [
  // North Corridor (Alternate Route - fast)
  { id: 'demo-n-w', name: 'Panjagutta North Ave W', from: 'NW', to: 'NC', speedLimit: 50 },
  { id: 'demo-n-e', name: 'Somajiguda North Ave E', from: 'NC', to: 'NE', speedLimit: 50 },

  // Central Corridor (Deliberate Bottleneck in Center-East & Center-West)
  { id: 'demo-c-w', name: 'Road No. 12 West', from: 'CW', to: 'CC', speedLimit: 35 },
  { id: 'demo-c-bottleneck', name: 'Central Bottleneck Link', from: 'CC', to: 'CE', speedLimit: 20 },

  // South Corridor (Alternate Route - fast)
  { id: 'demo-s-w', name: 'Banjara South Ring W', from: 'SW', to: 'SC', speedLimit: 45 },
  { id: 'demo-s-e', name: 'Khairatabad South Ring E', from: 'SC', to: 'SE', speedLimit: 45 },

  // West N-S Arterial
  { id: 'demo-w-n', name: 'Jubilee West Blvd N', from: 'NW', to: 'CW', speedLimit: 45 },
  { id: 'demo-w-s', name: 'Jubilee West Blvd S', from: 'CW', to: 'SW', speedLimit: 45 },

  // Central N-S Spine
  { id: 'demo-m-n', name: 'Central Spine North', from: 'NC', to: 'CC', speedLimit: 35 },
  { id: 'demo-m-s', name: 'Central Spine South', from: 'CC', to: 'SC', speedLimit: 35 },

  // East N-S Arterial
  { id: 'demo-e-n', name: 'Hussain Sagar Link N', from: 'NE', to: 'CE', speedLimit: 45 },
  { id: 'demo-e-s', name: 'Hussain Sagar Link S', from: 'CE', to: 'SE', speedLimit: 45 },

  // Diagonal Relief & Bypass Connectors (brings total to 15 connected segments)
  {
    id: 'demo-bypass-ne',
    name: 'North-East Bypass',
    from: 'NC',
    to: 'CE',
    speedLimit: 50,
    via: [[78.4525, 17.4275]],
  },
  {
    id: 'demo-bypass-sw',
    name: 'South-West Connector',
    from: 'CW',
    to: 'SC',
    speedLimit: 40,
    via: [[78.4442, 17.4205]],
  },
  {
    id: 'demo-bypass-outer',
    name: 'Outer Ring Detour',
    from: 'NW',
    to: 'NE',
    speedLimit: 55,
    via: [[78.4482, 17.4322]],
  },
];

const SIGNAL_LOCATIONS: { key: keyof typeof NODES; initialRemaining: number; initialState: 'green' | 'red' }[] = [
  { key: 'CC', initialRemaining: 6, initialState: 'red' },
  { key: 'NC', initialRemaining: 8, initialState: 'green' },
  { key: 'CE', initialRemaining: 4, initialState: 'red' },
  { key: 'SC', initialRemaining: 7, initialState: 'green' },
];

export function createDemoCityData(): {
  roads: RoadFeature[];
  signals: TrafficSignal[];
  boundsCoords: LngLat[];
} {
  const now = Date.now();
  const roads: RoadFeature[] = DEMO_SEGMENTS.map((seg, idx) => {
    const start = NODES[seg.from];
    const end = NODES[seg.to];
    const coordinates: LngLat[] = seg.via ? [start, ...seg.via, end] : [start, end];

    return {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates,
      },
      properties: {
        id: seg.id,
        name: seg.name,
        coordinates,
        speedLimit: seg.speedLimit,
        status: 'Open',
        createdAt: now + idx,
      },
    };
  });

  // Build graph synchronously so signal nodeIds match the Web Worker graph deterministically
  const graph = buildRoadGraph(roads);
  const signals: TrafficSignal[] = [];

  for (let i = 0; i < SIGNAL_LOCATIONS.length; i++) {
    const spec = SIGNAL_LOCATIONS[i];
    const targetPos = NODES[spec.key];
    let matchedNode = null as (typeof graph.nodeList)[number] | null;
    let bestDist = 25;

    for (const node of graph.nodeList) {
      const d = haversineMeters(targetPos, node.position);
      if (d < bestDist) {
        bestDist = d;
        matchedNode = node;
      }
    }

    if (matchedNode) {
      signals.push({
        id: `sig-demo-${spec.key.toLowerCase()}`,
        nodeId: matchedNode.id,
        position: matchedNode.position,
        activeAxis: spec.initialState === 'green' ? 'ns' : 'ew',
        remainingSeconds: spec.initialRemaining,
        state: spec.initialState,
        cycleSeconds: SIGNAL_CYCLE_SECONDS,
      });
    }
  }

  const boundsCoords = roads.flatMap((r) => r.geometry.coordinates);
  return { roads, signals, boundsCoords };
}
