import type { Node, Edge } from "@xyflow/react";
import dagre from "@dagrejs/dagre";
import type { SchemaDefinition } from "@/lib/schema-types";

const NODE_WIDTH = 320;
const NODE_HEIGHT_BASE = 52;
const NODE_HEIGHT_PER_COL = 32;

/**
 * Convert schema to React Flow nodes/edges.
 * If existingPositions is provided, reuse positions for known tables
 * and only run dagre for new ones.
 */
export function schemaToFlow(
  schema: SchemaDefinition,
  existingPositions?: Map<string, { x: number; y: number }>
): {
  nodes: Node[];
  edges: Edge[];
} {
  if (schema.tables.length === 0) {
    return { nodes: [], edges: [] };
  }

  const nodes: Node[] = schema.tables.map((table) => ({
    id: table.id,
    type: "tableNode",
    position:
      existingPositions?.get(table.id) ||
      table.position ||
      { x: 0, y: 0 },
    data: { table },
    width: NODE_WIDTH,
    height: NODE_HEIGHT_BASE + table.columns.length * NODE_HEIGHT_PER_COL,
  }));

  const edges: Edge[] = schema.relations.map((rel) => ({
    id: rel.id,
    source: rel.sourceTableId,
    sourceHandle: `${rel.sourceColumnId}-source`,
    target: rel.targetTableId,
    targetHandle: `${rel.targetColumnId}-target`,
    type: "relationEdge",
    data: { relation: rel },
    animated: true,
  }));

  // Check if all nodes already have a position (from saved data or existing map)
  const hasSavedPositions = schema.tables.some((t) => t.position);
  const hasExistingPositions = existingPositions && existingPositions.size > 0;

  // If no positions at all, run full dagre layout
  if (!hasExistingPositions && !hasSavedPositions) {
    return applyDagreLayout(nodes, edges);
  }

  // Only layout nodes that don't have a position yet
  const newNodes = nodes.filter(
    (n) => !existingPositions?.has(n.id) && !schema.tables.find((t) => t.id === n.id)?.position
  );

  if (newNodes.length === 0) {
    // All nodes already have positions - just update data, keep positions
    return { nodes, edges };
  }

  // Run dagre on ALL nodes to get good positions for new ones,
  // then keep existing positions for old nodes
  const { nodes: layoutedNodes } = applyDagreLayout(nodes, edges);

  const finalNodes = layoutedNodes.map((node) => {
    const existing = existingPositions?.get(node.id);
    if (existing) {
      return { ...node, position: existing };
    }
    return node;
  });

  return { nodes: finalNodes, edges };
}

function applyDagreLayout(
  nodes: Node[],
  edges: Edge[]
): { nodes: Node[]; edges: Edge[] } {
  const g = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: "TB",
    nodesep: 80,
    ranksep: 100,
    marginx: 40,
    marginy: 40,
  });

  nodes.forEach((node) => {
    g.setNode(node.id, {
      width: node.width || NODE_WIDTH,
      height: node.height || NODE_HEIGHT_BASE,
    });
  });

  edges.forEach((edge) => {
    g.setEdge(edge.source, edge.target);
  });

  dagre.layout(g);

  const layoutedNodes = nodes.map((node) => {
    const pos = g.node(node.id);
    return {
      ...node,
      position: {
        x: pos.x - (node.width || NODE_WIDTH) / 2,
        y: pos.y - (node.height || NODE_HEIGHT_BASE) / 2,
      },
    };
  });

  return { nodes: layoutedNodes, edges };
}
