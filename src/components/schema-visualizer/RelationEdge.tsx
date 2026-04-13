"use client";

import { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from "@xyflow/react";
import type { Relation } from "@/lib/schema-types";

interface RelationEdgeData {
  relation: Relation;
  [key: string]: unknown;
}

function RelationEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  const relation = (data as RelationEdgeData)?.relation;
  const label = relation?.type === "one-to-many"
    ? "1:N"
    : relation?.type === "one-to-one"
      ? "1:1"
      : "N:M";

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{ stroke: "#6366f1", strokeWidth: 2 }}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: "all",
          }}
          className="bg-[#18181b] border border-[#27272a] rounded px-1.5 py-0.5 text-[10px] font-mono text-primary"
        >
          {label}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

export const RelationEdge = memo(RelationEdgeComponent);
