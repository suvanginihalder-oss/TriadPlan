"use client";

import React, { useMemo, useState } from "react";
import { CheckSquare, Square } from "lucide-react";
import type { ChecklistItem } from "@/lib/schemas";

interface ChecklistTabProps {
  checklist: ChecklistItem[];
  checkedIds: Record<string, boolean>;
  onToggleCheck: (id: string) => void;
}

/** Renders the phase/priority-filterable checklist with accessible toggle states. */
export function ChecklistTab({
  checklist,
  checkedIds,
  onToggleCheck,
}: ChecklistTabProps) {
  const [phaseFilter, setPhaseFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");

  const phases = useMemo(() => {
    const set = new Set(checklist.map((c) => c.phase));
    return ["all", ...Array.from(set)];
  }, [checklist]);

  const filteredChecklist = useMemo(() => {
    return checklist.filter((item) => {
      if (phaseFilter !== "all" && item.phase !== phaseFilter) return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter) return false;
      return true;
    });
  }, [checklist, phaseFilter, priorityFilter]);

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap gap-2">
        <select
          aria-label="Filter by phase"
          value={phaseFilter}
          onChange={(e) => setPhaseFilter(e.target.value)}
          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:focus-visible:ring-zinc-200"
        >
          {phases.map((p) => (
            <option key={p} value={p}>
              {p === "all" ? "All Phases" : p}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:focus-visible:ring-zinc-200"
        >
          <option value="all">All Priorities</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>
      </div>

      <div className="space-y-2">
        {filteredChecklist.map((item) => {
          const checked = Boolean(checkedIds[item.id]);
          return (
            <button
              key={item.id}
              type="button"
              role="checkbox"
              aria-checked={checked}
              onClick={() => onToggleCheck(item.id)}
              className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-200 ${
                checked
                  ? "border-emerald-200 bg-emerald-50/40 opacity-75 dark:border-emerald-900/40 dark:bg-emerald-950/20"
                  : "border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/40 dark:hover:bg-zinc-800/40"
              }`}
            >
              {checked ? (
                <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <Square className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
              )}
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {item.phase}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                      item.priority === "high"
                        ? "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
                        : item.priority === "medium"
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                          : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                    }`}
                  >
                    {item.priority}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {item.owner} &bull; {item.effort}
                  </span>
                </div>
                <div
                  className={`mt-1 text-sm font-medium ${
                    checked
                      ? "line-through text-zinc-500"
                      : "text-zinc-900 dark:text-zinc-100"
                  }`}
                >
                  {item.task}
                </div>
                {item.dependencyNotes && (
                  <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Dependency: {item.dependencyNotes}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}