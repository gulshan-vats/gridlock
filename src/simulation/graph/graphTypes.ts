import type { GraphSummary } from '../types/simulationTypes';
import type { LngLat, RoadStatus } from '../../types/road';

export interface GraphNode {
  id: string;
  position: LngLat;
  outgoingEdgeIds: string[];
  incomingEdgeIds: string[];
  roadIds: string[];
  isIntersection: boolean;
}

export interface GraphEdge {
  id: string;
  undirectedKey: string;
  roadId: string;
  roadName: string;
  fromNodeId: string;
  toNodeId: string;
  coordinates: LngLat[];
  lengthMeters: number;
  speedLimitKmh: number;
  status: RoadStatus;
  bearingStart: number;
  bearingEnd: number;
}

export interface RoadGraph {
  nodes: Map<string, GraphNode>;
  edges: Map<string, GraphEdge>;
  nodeList: GraphNode[];
  edgeList: GraphEdge[];
  summary: GraphSummary;
}
