"use client";

import { useEffect, useRef } from "react";
import type { ChatMessageUI } from "@/hooks/useChat";
import type { Table } from "@/lib/schema-types";
import { ChatMessage } from "./ChatMessage";
import { ChatInput } from "./ChatInput";

interface ChatPanelProps {
  messages: ChatMessageUI[];
  onSend: (message: string) => void;
  isStreaming: boolean;
  tables: Table[];
  selectedTable: string | null;
}

export function ChatPanel({
  messages,
  onSend,
  isStreaming,
  tables,
  selectedTable,
}: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="flex flex-col h-full">
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm text-center px-6">
            <div className="space-y-2">
              <p className="font-medium">Start designing your schema</p>
              <p className="text-xs">
                Describe your application and I&apos;ll create the database schema for you.
              </p>
              {tables.length > 0 && (
                <p className="text-xs mt-4">
                  Tip: type <span className="text-primary font-mono">@</span> to mention a table, or click one in the diagram.
                </p>
              )}
            </div>
          </div>
        ) : (
          messages.map((msg) => <ChatMessage key={msg.id} message={msg} />)
        )}
      </div>
      <ChatInput
        onSend={onSend}
        disabled={isStreaming}
        tables={tables}
        selectedTable={selectedTable}
      />
    </div>
  );
}
