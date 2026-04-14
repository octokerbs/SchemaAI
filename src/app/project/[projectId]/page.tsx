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
import { ImportDialog } from "@/components/import/ImportDialog";
import { useChat, type ChatMessageUI } from "@/hooks/useChat";
import type { SchemaDefinition, Relation } from "@/lib/schema-types";
import { EMPTY_SCHEMA } from "@/lib/schema-types";
import { syncRelations } from "@/lib/schema-sync";
import { focusProcess } from "@/lib/schema-focus";

export default function ProjectPage() {
  const router = useRouter();
  const { projectId } = useParams<{ projectId: string }>();
  const [projectName, setProjectName] = useState("");
  const [schema, setSchema] = useState<SchemaDefinition>(EMPTY_SCHEMA);
  const [loading, setLoading] = useState(true);
  const [showExport, setShowExport] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [pendingConnection, setPendingConnection] =
    useState<PendingConnection | null>(null);
  const [focusedTableId, setFocusedTableId] = useState<string | null>(null);
  const [focusDepth, setFocusDepth] = useState(2); // default: 2 levels deep

  const handleSchemaUpdate = useCallback((newSchema: SchemaDefinition) => {
    setSchema(syncRelations(newSchema));
  }, []);

  const { messages, sendMessage: rawSendMessage, isStreaming, setInitialMessages } = useChat({
    projectId,
    onSchemaUpdate: handleSchemaUpdate,
  });

  // Intercept messages to detect focus commands via @mentions
  const FOCUS_KEYWORDS = /\b(focus|process|show|related|relations|dependencies|context|explore)\b/i;

  const sendMessage = useCallback(
    (text: string) => {
      // Check for @tablename patterns
      const mentionMatch = text.match(/@(\S+)/);
      if (mentionMatch && FOCUS_KEYWORDS.test(text)) {
        const tableName = mentionMatch[1];
        const table = schema.tables.find(
          (t) => t.name.toLowerCase() === tableName.toLowerCase()
        );
        if (table) {
          setFocusedTableId(table.id);
        }
      }

      // "show all" / "clear focus" commands
      if (/\b(show all|all tables|clear focus|unfocus|reset)\b/i.test(text)) {
        setFocusedTableId(null);
      }

      rawSendMessage(text);
    },
    [rawSendMessage, schema]
  );

  useEffect(() => {
    async function loadProject() {
      const res = await fetch(`/api/project/${projectId}`);
      if (!res.ok) {
        router.push("/projects");
        return;
      }
      const data = await res.json();
      setProjectName(data.name);
      setSchema(syncRelations(data.schema || EMPTY_SCHEMA));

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

  // Compute the display schema (focused subset or full)
  const displaySchema = focusedTableId
    ? focusProcess(schema, focusedTableId, focusDepth)
    : schema;

  const focusedTableName = focusedTableId
    ? schema.tables.find((t) => t.id === focusedTableId)?.name
    : null;

  // Focus on a table's process via double-click
  const handleFocusTable = useCallback(
    (tableId: string) => {
      setFocusedTableId(tableId);
    },
    []
  );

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
            onClick={() => setShowImport(true)}
            className="rounded-lg border border-primary px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
          >
            Import DB
          </button>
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
              {focusedTableName && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-3 rounded-lg bg-primary/10 border border-primary/30 px-4 py-2 shadow-lg">
                  <span className="text-xs text-primary font-medium">
                    <span className="font-bold">{focusedTableName}</span>
                    {" "}&mdash; {displaySchema.tables.length} table{displaySchema.tables.length !== 1 ? "s" : ""}
                  </span>
                  <div className="flex items-center gap-1 border-l border-primary/30 pl-3">
                    <span className="text-[10px] text-primary/70">Depth:</span>
                    {[1, 2, 3].map((d) => (
                      <button
                        key={d}
                        onClick={() => setFocusDepth(d)}
                        className={`text-[10px] w-5 h-5 rounded flex items-center justify-center font-bold transition-colors ${
                          focusDepth === d
                            ? "bg-primary text-primary-foreground"
                            : "text-primary hover:bg-primary/20"
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      onClick={() => setFocusDepth(0)}
                      className={`text-[10px] px-1.5 h-5 rounded flex items-center justify-center font-bold transition-colors ${
                        focusDepth === 0
                          ? "bg-primary text-primary-foreground"
                          : "text-primary hover:bg-primary/20"
                      }`}
                    >
                      All
                    </button>
                  </div>
                  <button
                    onClick={() => setFocusedTableId(null)}
                    className="text-xs px-2 py-0.5 rounded bg-primary text-primary-foreground hover:bg-primary/80 transition-colors"
                  >
                    Clear
                  </button>
                </div>
              )}
              <SchemaCanvas
                schema={displaySchema}
                onManualConnect={handleManualConnect}
                onTableSelect={handleTableSelect}
                onFocusTable={handleFocusTable}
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

      {/* Import Dialog */}
      {showImport && (
        <ImportDialog
          projectId={projectId}
          onImport={(imported) => setSchema(syncRelations(imported))}
          onClose={() => setShowImport(false)}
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
