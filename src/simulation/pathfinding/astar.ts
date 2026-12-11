import { haversineMeters } from '../../utils/geo';
import type { RoadGraph } from '../graph/graphTypes';

const MAX_HEURISTIC_SPEED_MPS = 110 / 3.6; // Admissible upper bound for urban speeds

/**
 * Computes minimum travel-time route between two nodes using A*,
 * skipping closed road edges. Returns ordered edgeIds or null if unreachable.
 */
export function findRouteAStar(
  graph: RoadGraph,
  startNodeId: string,
  goalNodeId: string
): string[] | null {
  if (startNodeId === goalNodeId) return [];
  const startNode = graph.nodes.get(startNodeId);
  const goalNode = graph.nodes.get(goalNodeId);
  if (!startNode || !goalNode) return null;

  const openSet = new Set<string>([startNodeId]);
  const closedSet = new Set<string>();

  const cameFromEdge = new Map<string, string>();
  const cameFromNode = new Map<string, string>();

  const gScore = new Map<string, number>([[startNodeId, 0]]);
  const fScore = new Map<string, number>([
    [
      startNodeId,
      haversineMeters(startNode.position, goalNode.position) /
        MAX_HEURISTIC_SPEED_MPS,
    ],
  ]);

  let iterations = 0;
  const maxIterations = Math.max(200, graph.nodeList.length * 12);

  while (openSet.size > 0 && iterations < maxIterations) {
    iterations++;

    // Pick lowest fScore node in openSet
    let currentId: string | null = null;
    let bestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        currentId = id;
      }
    }

    if (!currentId) break;
    if (currentId === goalNodeId) {
      const path: string[] = [];
      let cursor = goalNodeId;
      while (cursor !== startNodeId) {
        const edgeId = cameFromEdge.get(cursor);
        const prevNode = cameFromNode.get(cursor);
        if (!edgeId || !prevNode) return null;
        path.push(edgeId);
        cursor = prevNode;
      }
      path.reverse();
      return path;
    }

    openSet.delete(currentId);
    closedSet.add(currentId);

    const currentNode = graph.nodes.get(currentId);
    if (!currentNode) continue;
    const currentG = gScore.get(currentId) ?? Infinity;

    for (const edgeId of currentNode.outgoingEdgeIds) {
      const edge = graph.edges.get(edgeId);
      if (!edge || edge.status === 'Closed') continue;

      const neighborId = edge.toNodeId;
      if (closedSet.has(neighborId)) continue;

      const speedMps = Math.max(2.5, edge.speedLimitKmh / 3.6);
      const edgeCost = edge.lengthMeters / speedMps;
      const tentativeG = currentG + edgeCost;

      if (tentativeG < (gScore.get(neighborId) ?? Infinity)) {
        const neighborNode = graph.nodes.get(neighborId);
        if (!neighborNode) continue;
        cameFromEdge.set(neighborId, edgeId);
        cameFromNode.set(neighborId, currentId);
        gScore.set(neighborId, tentativeG);
        const h =
          haversineMeters(neighborNode.position, goalNode.position) /
          MAX_HEURISTIC_SPEED_MPS;
        fScore.set(neighborId, tentativeG + h);
        openSet.add(neighborId);
      }
    }
  }

  return null;
}

/**
 * Returns all nodeIds reachable from startNodeId via Open edges.
 */
export function getReachableNodes(
  graph: RoadGraph,
  startNodeId: string
): string[] {
  const visited = new Set<string>([startNodeId]);
  const queue = [startNodeId];
  const reachable: string[] = [];

  while (queue.length > 0) {
    const id = queue.shift()!;
    const node = graph.nodes.get(id);
    if (!node) continue;

    for (const edgeId of node.outgoingEdgeIds) {
      const edge = graph.edges.get(edgeId);
      if (!edge || edge.status === 'Closed') continue;
      if (!visited.has(edge.toNodeId)) {
        visited.add(edge.toNodeId);
        reachable.push(edge.toNodeId);
        queue.push(edge.toNodeId);
      }
    }
  }

  return reachable;
}
