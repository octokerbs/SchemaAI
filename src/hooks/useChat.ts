"use client";

import { useState, useCallback } from "react";
import type { SchemaDefinition } from "@/lib/schema-types";

export interface ChatMessageUI {
  id: string;
  role: "user" | "model";
  content: string;
}

interface UseChatOptions {
  projectId: string;
  onSchemaUpdate: (schema: SchemaDefinition) => void;
}

export function useChat({ projectId, onSchemaUpdate }: UseChatOptions) {
  const [messages, setMessages] = useState<ChatMessageUI[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);

  const setInitialMessages = useCallback((msgs: ChatMessageUI[]) => {
    setMessages(msgs);
  }, []);

  const sendMessage = useCallback(
    async (text: string) => {
      const userMsg: ChatMessageUI = {
        id: `user-${Date.now()}`,
        role: "user",
        content: text,
      };

      const assistantMsg: ChatMessageUI = {
        id: `model-${Date.now()}`,
        role: "model",
        content: "",
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setIsStreaming(true);

      try {
        const res = await fetch(`/api/project/${projectId}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text }),
        });

        if (!res.ok) {
          throw new Error("Failed to send message");
        }

        const reader = res.body?.getReader();
        if (!reader) throw new Error("No response stream");

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          let eventType = "";
          for (const line of lines) {
            if (line.startsWith("event: ")) {
              eventType = line.slice(7);
            } else if (line.startsWith("data: ")) {
              const data = line.slice(6);
              try {
                const parsed = JSON.parse(data);

                if (eventType === "explanation") {
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantMsg.id
                        ? { ...m, content: parsed.explanation }
                        : m
                    )
                  );
                } else if (eventType === "schema") {
                  onSchemaUpdate(parsed);
                } else if (eventType === "error") {
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantMsg.id
                        ? {
                            ...m,
                            content: `Error: ${parsed.error}`,
                          }
                        : m
                    )
                  );
                }
              } catch {
                // Skip unparseable chunks
              }
            }
          }
        }
      } catch (error) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsg.id
              ? {
                  ...m,
                  content: `Error: ${error instanceof Error ? error.message : "Something went wrong"}`,
                }
              : m
          )
        );
      } finally {
        setIsStreaming(false);
      }
    },
    [projectId, onSchemaUpdate]
  );

  return { messages, sendMessage, isStreaming, setInitialMessages };
}
