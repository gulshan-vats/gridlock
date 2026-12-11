import type { LngLat, RoadFeature } from '../../types/road';
import { NODE_SNAP_TOLERANCE_METERS } from '../../utils/constants';
import { computeBearingDegrees, haversineMeters } from '../../utils/geo';
import type { GraphEdge, GraphNode, RoadGraph } from './graphTypes';
import { detectAndSplitIntersections } from './intersectionDetection';

function countConnectedComponents(graphNodes: GraphNode[], edges: Map<string, GraphEdge>): number {
  const openAdj = new Map<string, string[]>();
  for (const node of graphNodes) {
    openAdj.set(node.id, []);
  }
  for (const edge of edges.values()) {
    if (edge.status === 'Closed') continue;
    openAdj.get(edge.fromNodeId)?.push(edge.toNodeId);
    openAdj.get(edge.toNodeId)?.push(edge.fromNodeId);
  }

  const visited = new Set<string>();
  let components = 0;

  for (const node of graphNodes) {
    if (visited.has(node.id)) continue;
    const neighbors = openAdj.get(node.id) ?? [];
    if (neighbors.length === 0) continue; // isolated node from closed road
    components++;
    const queue = [node.id];
    visited.add(node.id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const next of openAdj.get(curr) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
  }

  return components;
}

export function buildRoadGraph(roads: RoadFeature[]): RoadGraph {
  const splitSegments = detectAndSplitIntersections(roads);
  const nodes = new Map<string, GraphNode>();
  const nodeList: GraphNode[] = [];
  const edges = new Map<string, GraphEdge>();
  const edgeList: GraphEdge[] = [];

  const getOrCreateNode = (pos: LngLat, roadId: string): GraphNode => {
    for (const existing of nodeList) {
      if (haversineMeters(existing.position, pos) <= NODE_SNAP_TOLERANCE_METERS) {
        if (!existing.roadIds.includes(roadId)) {
          existing.roadIds.push(roadId);
        }
        return existing;
      }
    }
    const id = `node-${nodeList.length + 1}`;
    const node: GraphNode = {
      id,
      position: pos,
      outgoingEdgeIds: [],
      incomingEdgeIds: [],
      roadIds: [roadId],
      isIntersection: false,
    };
    nodes.set(id, node);
    nodeList.push(node);
    return node;
  };

  let undirectedCount = 0;
  const seenUndirectedPairs = new Set<string>();

  for (const seg of splitSegments) {
    const fromNode = getOrCreateNode(seg.start, seg.roadId);
    const toNode = getOrCreateNode(seg.end, seg.roadId);
    if (fromNode.id === toNode.id) continue;

    const lengthMeters = haversineMeters(fromNode.position, toNode.position);
    if (lengthMeters < 1.5) continue;

    const pairKey =
      fromNode.id < toNode.id
        ? `${fromNode.id}__${toNode.id}`
        : `${toNode.id}__${fromNode.id}`;

    // Avoid duplicate parallel edges between identical snapped nodes
    if (seenUndirectedPairs.has(pairKey)) continue;
    seenUndirectedPairs.add(pairKey);
    undirectedCount++;

    const fwdId = `edge-${undirectedCount}-fwd`;
    const revId = `edge-${undirectedCount}-rev`;

    const bearingFwd = computeBearingDegrees(fromNode.position, toNode.position);
    const bearingRev = computeBearingDegrees(toNode.position, fromNode.position);

    const fwdEdge: GraphEdge = {
      id: fwdId,
      undirectedKey: pairKey,
      roadId: seg.roadId,
      roadName: seg.roadName,
      fromNodeId: fromNode.id,
      toNodeId: toNode.id,
      coordinates: [fromNode.position, toNode.position],
      lengthMeters,
      speedLimitKmh: seg.speedLimit,
      status: seg.status,
      bearingStart: bearingFwd,
      bearingEnd: bearingFwd,
    };

    const revEdge: GraphEdge = {
      id: revId,
      undirectedKey: pairKey,
      roadId: seg.roadId,
      roadName: seg.roadName,
      fromNodeId: toNode.id,
      toNodeId: fromNode.id,
      coordinates: [toNode.position, fromNode.position],
      lengthMeters,
      speedLimitKmh: seg.speedLimit,
      status: seg.status,
      bearingStart: bearingRev,
      bearingEnd: bearingRev,
    };

    edges.set(fwdId, fwdEdge);
    edges.set(revId, revEdge);
    edgeList.push(fwdEdge, revEdge);

    fromNode.outgoingEdgeIds.push(fwdId);
    toNode.incomingEdgeIds.push(fwdId);
    toNode.outgoingEdgeIds.push(revId);
    fromNode.incomingEdgeIds.push(revId);
  }

  let intersectionCount = 0;
  for (const node of nodeList) {
    const neighborIds = new Set<string>();
    for (const eid of node.outgoingEdgeIds) {
      const edge = edges.get(eid);
      if (edge) neighborIds.add(edge.toNodeId);
    }
    // An intersection is a 3+ way junction or where 2+ distinct roads meet
    node.isIntersection = neighborIds.size >= 3 || (neighborIds.size >= 2 && node.roadIds.length >= 2);
    if (node.isIntersection) intersectionCount++;
  }

  const disconnectedComponents = countConnectedComponents(nodeList, edges);

  return {
    nodes,
    edges,
    nodeList,
    edgeList,
    summary: {
      nodeCount: nodeList.length,
      edgeCount: undirectedCount,
      intersectionCount,
      disconnectedComponents,
      nodes: nodeList.map((n) => ({
        id: n.id,
        position: n.position,
        degree: n.outgoingEdgeIds.length,
        isIntersection: n.isIntersection,
      })),
    },
  };
}
