"use client";

import { useState } from "react";

const LEGEND_ITEMS = [
  { badge: "PK", label: "Primary Key", color: "bg-amber-500/20 text-amber-300" },
  { badge: "FK", label: "Foreign Key", color: "bg-blue-500/20 text-blue-300" },
  { badge: "UQ", label: "Unique", color: "bg-purple-500/20 text-purple-300" },
  { badge: "NN", label: "Not Null", color: "bg-zinc-500/20 text-zinc-300" },
  { badge: "?", label: "Nullable", color: "bg-yellow-500/20 text-yellow-300" },
  { badge: "DF", label: "Has Default", color: "bg-teal-500/20 text-teal-300" },
];

const HANDLE_ITEMS = [
  { color: "bg-emerald-500", label: "Source (drag from)" },
  { color: "bg-blue-500", label: "Target (drag to)" },
];

export function Legend() {
  const [open, setOpen] = useState(false);

  return (
    <div className="absolute top-3 left-3 z-10">
      <button
        onClick={() => setOpen(!open)}
        className="rounded-lg bg-[#18181b] border border-[#27272a] px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors shadow-lg"
      >
        {open ? "Hide" : "Legend"}
      </button>

      {open && (
        <div className="mt-1.5 rounded-lg bg-[#18181b] border border-[#27272a] shadow-lg p-3 space-y-3 min-w-[180px]">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5">
              Column Badges
            </p>
            <div className="space-y-1">
              {LEGEND_ITEMS.map((item) => (
                <div key={item.badge} className="flex items-center gap-2">
                  <span
                    className={`text-[9px] px-1 rounded font-bold ${item.color} w-6 text-center`}
                  >
                    {item.badge}
                  </span>
                  <span className="text-[11px] text-foreground">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5">
              Connection Handles
            </p>
            <div className="space-y-1">
              {HANDLE_ITEMS.map((item) => (
                <div key={item.label} className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${item.color} flex-shrink-0`}
                  />
                  <span className="text-[11px] text-foreground">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1.5">
              Hover a column to see handles.
              <br />
              Drag between handles to create FK.
              <br />
              Double-click a table to focus its process.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
