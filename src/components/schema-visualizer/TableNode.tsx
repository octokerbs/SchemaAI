"use client";

import { memo } from "react";
import { Handle, Position } from "@xyflow/react";
import type { Table } from "@/lib/schema-types";

interface TableNodeProps {
  data: { table: Table };
}

function TableNodeComponent({ data }: TableNodeProps) {
  const { table } = data;

  return (
    <div className="bg-[#18181b] border border-[#27272a] rounded-lg shadow-lg min-w-[320px]">
      <div className="bg-primary/10 border-b border-[#27272a] px-4 py-2.5 rounded-t-lg">
        <h3 className="text-sm font-semibold text-primary tracking-wide">
          {table.name}
        </h3>
      </div>

      {/* Column header */}
      <div className="px-5 py-1 flex items-center gap-2 text-[10px] text-muted-foreground border-b border-[#27272a]/50 font-medium uppercase tracking-wider">
        <span className="w-12">Key</span>
        <span className="flex-1">Column</span>
        <span className="text-right">Type</span>
        <span className="w-16 text-right">Attrs</span>
      </div>

      <div className="divide-y divide-[#27272a]/50">
        {table.columns.map((col) => (
          <div
            key={col.id}
            className="group/col relative px-5 py-1.5 flex items-center gap-2 text-xs hover:bg-[#1f1f23] transition-colors"
          >
            {/* Target handle on the left */}
            <Handle
              type="target"
              position={Position.Left}
              id={`${col.id}-target`}
              className="!w-3 !h-3 !bg-blue-500 !border-2 !border-[#18181b] !-left-[7px] !opacity-0 group-hover/col:!opacity-100 hover:!opacity-100 hover:!scale-125 !transition-all"
            />

            {/* Key badges */}
            <span className="w-12 flex gap-0.5 flex-shrink-0">
              {col.primaryKey && (
                <span className="text-[9px] px-1 rounded bg-amber-500/20 text-amber-300 font-bold">
                  PK
                </span>
              )}
              {col.references && (
                <span className="text-[9px] px-1 rounded bg-blue-500/20 text-blue-300 font-bold">
                  FK
                </span>
              )}
            </span>

            {/* Column name */}
            <span className="flex-1 text-foreground font-medium whitespace-nowrap">
              {col.name}
            </span>

            {/* Type */}
            <span className="text-right text-muted-foreground font-mono text-[11px] whitespace-nowrap">
              {col.type}
            </span>

            {/* Attribute badges */}
            <span className="w-16 flex gap-0.5 justify-end flex-shrink-0">
              {col.unique && !col.primaryKey && (
                <span className="text-[9px] px-1 rounded bg-purple-500/20 text-purple-300">
                  UQ
                </span>
              )}
              {!col.nullable && !col.primaryKey && (
                <span className="text-[9px] px-1 rounded bg-zinc-500/20 text-zinc-300">
                  NN
                </span>
              )}
              {col.nullable && (
                <span className="text-[9px] px-1 rounded bg-yellow-500/20 text-yellow-300">
                  ?
                </span>
              )}
              {col.defaultValue && (
                <span
                  className="text-[9px] px-1 rounded bg-teal-500/20 text-teal-300"
                  title={`DEFAULT ${col.defaultValue}`}
                >
                  DF
                </span>
              )}
            </span>

            {/* Source handle on the right */}
            <Handle
              type="source"
              position={Position.Right}
              id={`${col.id}-source`}
              className="!w-3 !h-3 !bg-emerald-500 !border-2 !border-[#18181b] !-right-[7px] !opacity-0 group-hover/col:!opacity-100 hover:!opacity-100 hover:!scale-125 !transition-all"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export const TableNode = memo(TableNodeComponent);
