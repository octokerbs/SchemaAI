"use client";

import { useState } from "react";
import type { SchemaDefinition } from "@/lib/schema-types";
import { generateAllSQL, type SqlDialect } from "@/lib/sql-export";

interface ExportDialogProps {
  projectId: string;
  schema: SchemaDefinition;
  onClose: () => void;
}

const DIALECTS: { value: SqlDialect; label: string }[] = [
  { value: "postgresql", label: "PostgreSQL" },
  { value: "sqlserver", label: "SQL Server" },
  { value: "mysql", label: "MySQL" },
];

export function ExportDialog({
  projectId,
  schema,
  onClose,
}: ExportDialogProps) {
  const [dialect, setDialect] = useState<SqlDialect>("postgresql");
  const [downloading, setDownloading] = useState(false);
  const [preview, setPreview] = useState<
    { filename: string; content: string }[]
  >(() => generateAllSQL(schema, "postgresql"));

  function handleDialectChange(d: SqlDialect) {
    setDialect(d);
    setPreview(generateAllSQL(schema, d));
  }

  async function handleDownload() {
    setDownloading(true);
    try {
      const res = await fetch(`/api/project/${projectId}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dialect }),
      });

      if (!res.ok) throw new Error("Export failed");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `schema_${dialect}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-full max-w-3xl max-h-[80vh] bg-background border border-border rounded-xl shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-lg font-semibold">Export SQL</h2>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            &times;
          </button>
        </div>

        {/* Dialect picker */}
        <div className="flex gap-2 px-6 py-3 border-b border-border">
          {DIALECTS.map((d) => (
            <button
              key={d.value}
              onClick={() => handleDialectChange(d.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                dialect === d.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-accent text-muted-foreground hover:text-foreground"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        {/* Preview */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {preview.map((file) => (
            <div key={file.filename}>
              <h3 className="text-xs font-mono text-muted-foreground mb-2">
                {file.filename}
              </h3>
              <pre className="bg-accent border border-border rounded-lg p-3 text-xs font-mono text-foreground overflow-x-auto">
                {file.content}
              </pre>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="px-4 py-2 rounded-lg bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {downloading ? "Downloading..." : "Download ZIP"}
          </button>
        </div>
      </div>
    </div>
  );
}
