"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { SchemaCanvas } from "@/components/schema-visualizer/SchemaCanvas";
import { Legend } from "@/components/schema-visualizer/Legend";
import {
  ConnectionDialog,
  type PendingConnection,
} from "@/components/schema-visualizer/ConnectionDialog";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { ExportDialog } from "@/components/export/ExportDialog";
import { useChat, type ChatMessageUI } from "@/hooks/useChat";
import type { SchemaDefinition, Relation } from "@/lib/schema-types";
import { EMPTY_SCHEMA } from "@/lib/schema-types";

export default function ProjectPage() {
  const router = useRouter();
  const { projectId } = useParams<{ projectId: string }>();
  const [projectName, setProjectName] = useState("");
  const [schema, setSchema] = useState<SchemaDefinition>(EMPTY_SCHEMA);
  const [loading, setLoading] = useState(true);
  const [showExport, setShowExport] = useState(false);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [pendingConnection, setPendingConnection] =
    useState<PendingConnection | null>(null);

  const handleSchemaUpdate = useCallback((newSchema: SchemaDefinition) => {
    setSchema(newSchema);
  }, []);

  const { messages, sendMessage, isStreaming, setInitialMessages } = useChat({
    projectId,
    onSchemaUpdate: handleSchemaUpdate,
  });

  useEffect(() => {
    async function loadProject() {
      const res = await fetch(`/api/project/${projectId}`);
      if (!res.ok) {
        router.push("/projects");
        return;
      }
      const data = await res.json();
      setProjectName(data.name);
      setSchema(data.schema || EMPTY_SCHEMA);

      if (data.messages?.length > 0) {
        const chatMessages: ChatMessageUI[] = data.messages.map(
          (m: { id: string; role: string; content: string }) => ({
            id: m.id,
            role: m.role as "user" | "model",
            content: m.content,
          })
        );
        setInitialMessages(chatMessages);
      }

      setLoading(false);
    }
    loadProject();
  }, [projectId, router, setInitialMessages]);

  // Persist schema to the server
  const persistSchema = useCallback(
    async (newSchema: SchemaDefinition) => {
      await fetch(`/api/project/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schema: newSchema }),
      });
    },
    [projectId]
  );

  // Manual connect: open dialog to pick relationship type
  const handleManualConnect = useCallback((connection: PendingConnection) => {
    setPendingConnection(connection);
  }, []);

  // Confirm manual connection: update schema directly
  const handleConfirmConnection = useCallback(
    (relation: Relation) => {
      const newSchema = { ...schema };

      // Check if relation already exists
      const exists = newSchema.relations.some(
        (r) =>
          r.sourceTableId === relation.sourceTableId &&
          r.sourceColumnId === relation.sourceColumnId &&
          r.targetTableId === relation.targetTableId &&
          r.targetColumnId === relation.targetColumnId
      );

      if (!exists) {
        // Add the FK reference to the source column
        const sourceTable = newSchema.tables.find(
          (t) => t.id === relation.sourceTableId
        );
        const sourceCol = sourceTable?.columns.find(
          (c) => c.id === relation.sourceColumnId
        );
        if (sourceCol) {
          sourceCol.references = {
            tableId: relation.targetTableId,
            columnId: relation.targetColumnId,
          };
        }

        newSchema.relations = [...newSchema.relations, relation];
      }

      setSchema(newSchema);
      persistSchema(newSchema);
      setPendingConnection(null);
    },
    [schema, persistSchema]
  );

  // Save positions into schema and persist when user drags tables
  const handlePositionsChange = useCallback(
    (positions: Map<string, { x: number; y: number }>) => {
      const newSchema: SchemaDefinition = {
        ...schema,
        tables: schema.tables.map((table) => {
          const pos = positions.get(table.id);
          return pos ? { ...table, position: pos } : table;
        }),
      };
      setSchema(newSchema);
      persistSchema(newSchema);
    },
    [schema, persistSchema]
  );

  // Click table in visualizer -> insert @mention in chat
  const handleTableSelect = useCallback((tableName: string | null) => {
    setSelectedTable(tableName);
    if (tableName) {
      setTimeout(() => setSelectedTable(null), 100);
    }
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-muted-foreground">
        Loading project...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Toolbar */}
      <header className="flex items-center justify-between border-b border-border px-4 py-2 flex-shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/projects")}
            className="text-muted-foreground hover:text-foreground transition-colors text-sm"
          >
            &larr; Projects
          </button>
          <h1 className="text-sm font-semibold">{projectName}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {schema.tables.length} table{schema.tables.length !== 1 ? "s" : ""}
            {schema.relations.length > 0 &&
              ` / ${schema.relations.length} relation${schema.relations.length !== 1 ? "s" : ""}`}
          </span>
          <button
            onClick={() => setShowExport(true)}
            disabled={schema.tables.length === 0}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Export SQL
          </button>
        </div>
      </header>

      {/* Main workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Schema Visualizer */}
        <div className="flex-1 relative">
          {schema.tables.length === 0 ? (
            <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
              <div className="text-center space-y-2">
                <p className="text-lg font-medium">No tables yet</p>
                <p className="text-xs">
                  Start chatting to design your schema
                </p>
              </div>
            </div>
          ) : (
            <>
              <Legend />
              <SchemaCanvas
                schema={schema}
                onManualConnect={handleManualConnect}
                onTableSelect={handleTableSelect}
                onPositionsChange={handlePositionsChange}
              />
            </>
          )}
        </div>

        {/* Chat Panel */}
        <div className="w-[480px] border-l border-border flex-shrink-0">
          <ChatPanel
            messages={messages}
            onSend={sendMessage}
            isStreaming={isStreaming}
            tables={schema.tables}
            selectedTable={selectedTable}
          />
        </div>
      </div>

      {/* Connection Dialog */}
      {pendingConnection && (
        <ConnectionDialog
          connection={pendingConnection}
          schema={schema}
          onConfirm={handleConfirmConnection}
          onCancel={() => setPendingConnection(null)}
        />
      )}

      {/* Export Dialog */}
      {showExport && (
        <ExportDialog
          projectId={projectId}
          schema={schema}
          onClose={() => setShowExport(false)}
        />
      )}
    </div>
  );
}
