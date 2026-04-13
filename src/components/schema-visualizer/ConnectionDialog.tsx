"use client";

import { useState } from "react";
import type { SchemaDefinition, Relation } from "@/lib/schema-types";

export interface PendingConnection {
  sourceTableId: string;
  sourceColumnId: string;
  targetTableId: string;
  targetColumnId: string;
}

interface ConnectionDialogProps {
  connection: PendingConnection;
  schema: SchemaDefinition;
  onConfirm: (relation: Relation) => void;
  onCancel: () => void;
}

const RELATION_TYPES: { value: Relation["type"]; label: string; desc: string }[] = [
  { value: "one-to-many", label: "1 : N", desc: "One-to-Many (most common)" },
  { value: "one-to-one", label: "1 : 1", desc: "One-to-One" },
  { value: "many-to-many", label: "N : M", desc: "Many-to-Many (creates junction table)" },
];

const ON_DELETE_OPTIONS: { value: NonNullable<Relation["onDelete"]>; label: string }[] = [
  { value: "CASCADE", label: "CASCADE - delete children too" },
  { value: "SET NULL", label: "SET NULL - nullify the FK" },
  { value: "RESTRICT", label: "RESTRICT - block deletion" },
  { value: "NO ACTION", label: "NO ACTION - defer check" },
];

export function ConnectionDialog({
  connection,
  schema,
  onConfirm,
  onCancel,
}: ConnectionDialogProps) {
  const sourceTable = schema.tables.find((t) => t.id === connection.sourceTableId);
  const targetTable = schema.tables.find((t) => t.id === connection.targetTableId);

  const [sourceColId, setSourceColId] = useState(connection.sourceColumnId);
  const [targetColId, setTargetColId] = useState(connection.targetColumnId);
  const [relType, setRelType] = useState<Relation["type"]>("one-to-many");
  const [onDelete, setOnDelete] = useState<NonNullable<Relation["onDelete"]>>("CASCADE");

  if (!sourceTable || !targetTable) return null;

  function handleConfirm() {
    const sourceCol = sourceTable!.columns.find((c) => c.id === sourceColId);
    const targetCol = targetTable!.columns.find((c) => c.id === targetColId);
    if (!sourceCol || !targetCol) return;

    const relation: Relation = {
      id: `rel_${sourceTable!.name}_${sourceCol.name}_${targetTable!.name}_${targetCol.name}`,
      sourceTableId: sourceTable!.id,
      sourceColumnId: sourceColId,
      targetTableId: targetTable!.id,
      targetColumnId: targetColId,
      type: relType,
      onDelete,
    };

    onConfirm(relation);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-full max-w-md bg-background border border-border rounded-xl shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border">
          <h2 className="text-lg font-semibold">Create Relation</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Connect <span className="text-primary font-medium">{sourceTable.name}</span>
            {" "}&rarr;{" "}
            <span className="text-primary font-medium">{targetTable.name}</span>
          </p>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* Source column */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              FK Column ({sourceTable.name})
            </label>
            <select
              value={sourceColId}
              onChange={(e) => setSourceColId(e.target.value)}
              className="w-full rounded-lg border border-border bg-accent px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {sourceTable.columns.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name} ({col.type}){col.primaryKey ? " PK" : ""}{col.references ? " FK" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Target column */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              References ({targetTable.name})
            </label>
            <select
              value={targetColId}
              onChange={(e) => setTargetColId(e.target.value)}
              className="w-full rounded-lg border border-border bg-accent px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {targetTable.columns.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name} ({col.type}){col.primaryKey ? " PK" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Relation type */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-2">
              Relationship Type
            </label>
            <div className="space-y-1">
              {RELATION_TYPES.map((rt) => (
                <button
                  key={rt.value}
                  type="button"
                  onClick={() => setRelType(rt.value)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-3 transition-colors ${
                    relType === rt.value
                      ? "bg-primary/20 text-primary border border-primary/40"
                      : "bg-accent text-foreground hover:bg-muted border border-transparent"
                  }`}
                >
                  <span className="font-mono font-bold text-xs w-8">{rt.label}</span>
                  <span className="text-xs">{rt.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* On delete */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              ON DELETE
            </label>
            <select
              value={onDelete}
              onChange={(e) => setOnDelete(e.target.value as NonNullable<Relation["onDelete"]>)}
              className="w-full rounded-lg border border-border bg-accent px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {ON_DELETE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="px-4 py-2 rounded-lg bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Create Relation
          </button>
        </div>
      </div>
    </div>
  );
}
