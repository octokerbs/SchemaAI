"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  type Node as RFNode,
  type Edge as RFEdge,
  type NodeTypes,
  type EdgeTypes,
  type Connection,
  type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { SchemaDefinition } from "@/lib/schema-types";
import { schemaToFlow } from "./schema-to-flow";
import { TableNode } from "./TableNode";
import { RelationEdge } from "./RelationEdge";
import type { PendingConnection } from "./ConnectionDialog";

const nodeTypes: NodeTypes = {
  tableNode: TableNode,
};

const edgeTypes: EdgeTypes = {
  relationEdge: RelationEdge,
};

interface SchemaCanvasProps {
  schema: SchemaDefinition;
  onManualConnect?: (connection: PendingConnection) => void;
  onTableSelect?: (tableName: string | null) => void;
  onFocusTable?: (tableId: string) => void;
  onPositionsChange?: (positions: Map<string, { x: number; y: number }>) => void;
}

function SchemaFlowInner({
  schema,
  onManualConnect,
  onTableSelect,
  onFocusTable,
  onPositionsChange,
}: SchemaCanvasProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<RFNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<RFEdge>([]);
  const { fitView } = useReactFlow();
  const prevSchemaRef = useRef<string>("");
  const [animating, setAnimating] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const positionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const isFirstLoad = useRef(true);

  // Track node positions when user drags them
  const handleNodesChange = useCallback(
    (changes: NodeChange<RFNode>[]) => {
      onNodesChange(changes);

      for (const change of changes) {
        if (change.type === "position" && change.position) {
          positionsRef.current.set(change.id, { ...change.position });
        }
      }
    },
    [onNodesChange]
  );

  // Persist positions when user finishes dragging
  const handleNodeDragStop = useCallback(
    () => {
      if (onPositionsChange) {
        onPositionsChange(new Map(positionsRef.current));
      }
    },
    [onPositionsChange]
  );

  useEffect(() => {
    const schemaStr = JSON.stringify(schema);
    if (schemaStr === prevSchemaRef.current) return;
    prevSchemaRef.current = schemaStr;

    const { nodes: newNodes, edges: newEdges } = schemaToFlow(
      schema,
      isFirstLoad.current ? undefined : positionsRef.current
    );

    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      // Save positions (from saved data or dagre)
      for (const node of newNodes) {
        positionsRef.current.set(node.id, { ...node.position });
      }
    } else {
      for (const node of newNodes) {
        if (!positionsRef.current.has(node.id)) {
          positionsRef.current.set(node.id, { ...node.position });
        }
      }
      setAnimating(true);
      setTimeout(() => setAnimating(false), 500);
    }

    // Remove positions for deleted tables
    const currentIds = new Set(schema.tables.map((t) => t.id));
    for (const id of positionsRef.current.keys()) {
      if (!currentIds.has(id)) {
        positionsRef.current.delete(id);
      }
    }

    setNodes(newNodes);
    setEdges(newEdges);
  }, [schema, setNodes, setEdges, fitView]);

  const onInit = useCallback(() => {
    fitView({ padding: 0.2 });
  }, [fitView]);

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!onManualConnect || !connection.source || !connection.target) return;
      if (connection.source === connection.target) return;

      const sourceColId = connection.sourceHandle?.replace(/-source$/, "") || "";
      const targetColId = connection.targetHandle?.replace(/-target$/, "") || "";

      onManualConnect({
        sourceTableId: connection.source,
        sourceColumnId: sourceColId,
        targetTableId: connection.target,
        targetColumnId: targetColId,
      });
    },
    [onManualConnect]
  );

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: RFNode) => {
      const table = schema.tables.find((t) => t.id === node.id);
      if (table && onTableSelect) {
        onTableSelect(table.name);
      }
    },
    [schema, onTableSelect]
  );

  const handleNodeDoubleClick = useCallback(
    (_: React.MouseEvent, node: RFNode) => {
      if (onFocusTable) {
        onFocusTable(node.id);
      }
    },
    [onFocusTable]
  );

  const handlePaneClick = useCallback(() => {
    if (onTableSelect) {
      onTableSelect(null);
    }
  }, [onTableSelect]);

  const proOptions = useMemo(() => ({ hideAttribution: true }), []);

  return (
    <div
      ref={containerRef}
      className={animating ? "animated-layout-active" : ""}
      style={{ width: "100%", height: "100%" }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={handleNodeDragStop}
        onConnect={handleConnect}
        onNodeClick={handleNodeClick}
        onNodeDoubleClick={handleNodeDoubleClick}
        onPaneClick={handlePaneClick}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onInit={onInit}
        proOptions={proOptions}
        snapToGrid
        snapGrid={[20, 20]}
        fitView
        minZoom={0.2}
        maxZoom={2}
        className="bg-background"
      >
        <Background color="#1e1e22" gap={20} size={1} />
        <Background color="#27272a" gap={100} size={1} offset={1} />
        <Controls
          showInteractive={false}
          className="!bg-muted !border-border !shadow-lg"
        />
      </ReactFlow>
    </div>
  );
}

export function SchemaCanvas({
  schema,
  onManualConnect,
  onTableSelect,
  onFocusTable,
  onPositionsChange,
}: SchemaCanvasProps) {
  return (
    <ReactFlowProvider>
      <SchemaFlowInner
        schema={schema}
        onManualConnect={onManualConnect}
        onTableSelect={onTableSelect}
        onFocusTable={onFocusTable}
        onPositionsChange={onPositionsChange}
      />
    </ReactFlowProvider>
  );
}
