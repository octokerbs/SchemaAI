"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import type { Table } from "@/lib/schema-types";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled: boolean;
  tables: Table[];
  selectedTable: string | null;
}

export function ChatInput({
  onSend,
  disabled,
  tables,
  selectedTable,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const [mentionFilter, setMentionFilter] = useState("");
  const [mentionIndex, setMentionIndex] = useState(0);
  const [mentionStart, setMentionStart] = useState(-1);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mentionRef = useRef<HTMLDivElement>(null);

  // Insert @TableName when a table is clicked in the visualizer
  useEffect(() => {
    if (selectedTable && textareaRef.current) {
      const mention = `@${selectedTable} `;
      const cursorPos = textareaRef.current.selectionStart || value.length;
      const before = value.slice(0, cursorPos);
      const after = value.slice(cursorPos);
      const newValue = before + mention + after;
      setValue(newValue);
      // Focus and place cursor after the mention
      setTimeout(() => {
        textareaRef.current?.focus();
        const newPos = cursorPos + mention.length;
        textareaRef.current?.setSelectionRange(newPos, newPos);
      }, 0);
    }
  }, [selectedTable]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredTables = tables.filter((t) =>
    t.name.toLowerCase().includes(mentionFilter.toLowerCase())
  );

  const insertMention = useCallback(
    (tableName: string) => {
      const before = value.slice(0, mentionStart);
      const after = value.slice(
        textareaRef.current?.selectionStart || mentionStart
      );
      const newValue = `${before}@${tableName} ${after}`;
      setValue(newValue);
      setShowMentions(false);
      setMentionFilter("");
      setMentionStart(-1);
      setTimeout(() => {
        textareaRef.current?.focus();
        const pos = before.length + tableName.length + 2;
        textareaRef.current?.setSelectionRange(pos, pos);
      }, 0);
    },
    [value, mentionStart]
  );

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const newValue = e.target.value;
    setValue(newValue);

    const cursorPos = e.target.selectionStart || 0;
    const textBeforeCursor = newValue.slice(0, cursorPos);

    // Check if we're in a @mention
    const lastAt = textBeforeCursor.lastIndexOf("@");
    if (lastAt !== -1) {
      const textAfterAt = textBeforeCursor.slice(lastAt + 1);
      // Only show if no space after @
      if (!textAfterAt.includes(" ")) {
        setShowMentions(true);
        setMentionFilter(textAfterAt);
        setMentionStart(lastAt);
        setMentionIndex(0);
        return;
      }
    }
    setShowMentions(false);
    setMentionFilter("");
    setMentionStart(-1);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim() || disabled) return;
    onSend(value.trim());
    setValue("");
    setShowMentions(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (showMentions && filteredTables.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIndex((i) => Math.min(i + 1, filteredTables.length - 1));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIndex((i) => Math.max(i - 1, 0));
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertMention(filteredTables[mentionIndex].name);
        return;
      }
      if (e.key === "Escape") {
        setShowMentions(false);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  function handleInput() {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`;
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border-t border-border p-4">
      <div className="relative">
        {/* @mention dropdown */}
        {showMentions && filteredTables.length > 0 && (
          <div
            ref={mentionRef}
            className="absolute bottom-full left-0 mb-1 w-full max-h-40 overflow-y-auto rounded-lg border border-border bg-accent shadow-lg z-10"
          >
            {filteredTables.map((table, i) => (
              <button
                key={table.id}
                type="button"
                onClick={() => insertMention(table.name)}
                className={`w-full text-left px-3 py-2 text-sm flex items-center gap-2 transition-colors ${
                  i === mentionIndex
                    ? "bg-primary/20 text-primary"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <span className="text-primary font-mono text-xs">@</span>
                <span className="font-medium">{table.name}</span>
                <span className="text-muted-foreground text-xs ml-auto">
                  {table.columns.length} cols
                </span>
              </button>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onInput={handleInput}
          placeholder={
            tables.length > 0
              ? "Type @ to mention a table... (Enter to send)"
              : "Describe your app... (Enter to send, Shift+Enter for newline)"
          }
          disabled={disabled}
          rows={1}
          className="w-full resize-none rounded-lg border border-border bg-accent px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
        />
      </div>
    </form>
  );
}
