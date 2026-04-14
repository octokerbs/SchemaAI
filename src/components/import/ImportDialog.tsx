"use client";

import { useState } from "react";
import type { DbDriver } from "@/lib/db-introspect";
import type { SchemaDefinition } from "@/lib/schema-types";

interface ImportDialogProps {
  projectId: string;
  onImport: (schema: SchemaDefinition) => void;
  onClose: () => void;
}

const DRIVERS: { value: DbDriver; label: string; defaultPort: number }[] = [
  { value: "postgresql", label: "PostgreSQL", defaultPort: 5432 },
  { value: "mssql", label: "SQL Server", defaultPort: 1433 },
];

export function ImportDialog({ projectId, onImport, onClose }: ImportDialogProps) {
  const [driver, setDriver] = useState<DbDriver>("postgresql");
  const [host, setHost] = useState("localhost");
  const [port, setPort] = useState("5432");
  const [database, setDatabase] = useState("");
  const [username, setUsername] = useState("postgres");
  const [password, setPassword] = useState("");
  const [schema, setSchema] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleDriverChange(d: DbDriver) {
    setDriver(d);
    const driverInfo = DRIVERS.find((dr) => dr.value === d);
    setPort(String(driverInfo?.defaultPort || 5432));
    setUsername(d === "mssql" ? "sa" : "postgres");
    setSchema(d === "mssql" ? "dbo" : "public");
  }

  async function handleImport() {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/project/${projectId}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          driver,
          host,
          port: parseInt(port) || undefined,
          database,
          username,
          password,
          schema: schema || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Import failed");
      }

      const importedSchema = await res.json();
      onImport(importedSchema);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-full max-w-lg bg-background border border-border rounded-xl shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border">
          <h2 className="text-lg font-semibold">Import from Database</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Connect to an existing database and import its schema
          </p>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* Driver */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">
              Database Engine
            </label>
            <div className="flex gap-2">
              {DRIVERS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => handleDriverChange(d.value)}
                  className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    driver === d.value
                      ? "bg-primary text-primary-foreground"
                      : "bg-accent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Host + Port */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Host
              </label>
              <input
                type="text"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="localhost"
                className="w-full rounded-lg border border-border bg-accent px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div className="w-24">
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Port
              </label>
              <input
                type="text"
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="w-full rounded-lg border border-border bg-accent px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {/* Database */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Database Name
            </label>
            <input
              type="text"
              value={database}
              onChange={(e) => setDatabase(e.target.value)}
              placeholder="myapp_production"
              className="w-full rounded-lg border border-border bg-accent px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {/* Username + Password */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border border-border bg-accent px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-border bg-accent px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {/* Schema */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Schema <span className="text-muted-foreground">(optional)</span>
            </label>
            <input
              type="text"
              value={schema}
              onChange={(e) => setSchema(e.target.value)}
              placeholder={driver === "mssql" ? "dbo" : "public"}
              className="w-full rounded-lg border border-border bg-accent px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-danger/10 border border-danger/20 px-3 py-2 text-sm text-danger">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border">
          <p className="text-[11px] text-muted-foreground">
            This will replace the current schema
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleImport}
              disabled={loading || !database}
              className="px-4 py-2 rounded-lg bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? "Connecting..." : "Import Schema"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
