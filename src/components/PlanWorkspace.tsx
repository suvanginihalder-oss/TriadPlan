"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckSquare,
  Download,
  FileText,
  Printer,
  Square,
  Wallet,
  Zap,
} from "lucide-react";
import type { FinalEventPlan } from "@/lib/schemas";

interface PlanWorkspaceProps {
  plan: FinalEventPlan;
}

const BUDGET_COLORS = [
  "bg-emerald-500",
  "bg-blue-500",
  "bg-amber-500",
  "bg-violet-500",
  "bg-rose-500",
  "bg-cyan-500",
  "bg-zinc-500",
];

export function PlanWorkspace({ plan }: PlanWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<"schedule" | "budget" | "checklist">(
    "schedule"
  );
  const storageKey = `triadplan_checks_${plan.id}`;
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [phaseFilter, setPhaseFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const phases = useMemo(() => {
    const set = new Set(plan.draft.checklist.map((c) => c.phase));
    return ["all", ...Array.from(set)];
  }, [plan.draft.checklist]);

  const filteredChecklist = useMemo(() => {
    return plan.draft.checklist.filter((item) => {
      if (phaseFilter !== "all" && item.phase !== phaseFilter) return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter) return false;
      return true;
    });
  }, [plan.draft.checklist, phaseFilter, priorityFilter]);

  const completedCount = plan.draft.checklist.filter((c) => checkedIds[c.id]).length;
  const perGuestTotal = (plan.input.totalBudget / plan.input.guests).toFixed(2);

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = () => {
    downloadFile(
      `triadplan-${plan.input.eventType.toLowerCase().replace(/\s+/g, "-")}.json`,
      JSON.stringify(plan, null, 2),
      "application/json"
    );
  };

  const handleExportMarkdown = () => {
    const lines: string[] = [
      `# TriadPlan: ${plan.input.eventType}`,
      `- **Date**: ${plan.input.eventDate}`,
      `- **Guests**: ${plan.input.guests}`,
      `- **Total Budget**: ${plan.input.totalBudget} ${plan.input.currency} (${perGuestTotal} ${plan.input.currency}/guest)`,
      "",
      `## Schedule`,
      ...plan.draft.schedule.map(
        (s) =>
          `- **${s.startTime}–${s.endTime}** | ${s.title} (${s.ownerRole}, ${s.locationZone}, buffer ${s.bufferMinutes}m)`
      ),
      "",
      `## Budget Split`,
      ...plan.draft.budgetSplit.map(
        (b) =>
          `- **${b.category}**: ${b.amount} ${plan.input.currency} (${b.percentage}%, ${b.costPerGuest}/guest) [${b.priority}]`
      ),
      "",
      `## Checklist`,
      ...plan.draft.checklist.map(
        (c) =>
          `- [${checkedIds[c.id] ? "x" : " "}] **${c.phase}** | ${c.task} (${c.owner}, ${c.effort}, ${c.priority})`
      ),
    ];
    downloadFile(
      `triadplan-${plan.input.eventType.toLowerCase().replace(/\s+/g, "-")}.md`,
      lines.join("\n"),
      "text/markdown"
    );
  };

  return (
    <section className="space-y-4">
      {/* Feasibility Alert Banner */}
      {plan.mastermind.feasibilityAlert && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <div className="font-semibold">Feasibility Alert</div>
            <p className="mt-0.5 text-xs leading-relaxed">
              {plan.mastermind.feasibilityAlert}
            </p>
          </div>
        </div>
      )}

      {/* Unresolved Risks & Warnings Banner */}
      {plan.unresolvedWarnings.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900 dark:border-red-800/60 dark:bg-red-950/30 dark:text-red-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <div className="font-semibold">Unresolved Risks &amp; Warnings</div>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
              {plan.unresolvedWarnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90 sm:p-6">
        {/* Header & Export Actions */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                {plan.input.eventType}
              </h2>
              {plan.mastermind.rapidSprintMode && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  <Zap className="h-3 w-3" />
                  Rapid Sprint Mode
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {plan.input.eventDate} • {plan.input.guests} guests •{" "}
              {plan.input.totalBudget.toLocaleString()} {plan.input.currency} (
              {perGuestTotal} {plan.input.currency}/guest) • Approved in{" "}
              {plan.roundsUsed} round{plan.roundsUsed > 1 ? "s" : ""}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJSON}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <FileText className="h-3.5 w-3.5" />
              Markdown
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="no-print mb-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("schedule")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "schedule"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            <CalendarClock className="h-4 w-4" />
            Schedule ({plan.draft.schedule.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("budget")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "budget"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            <Wallet className="h-4 w-4" />
            Budget Split ({plan.draft.budgetSplit.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("checklist")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "checklist"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            <CheckSquare className="h-4 w-4" />
            Checklist ({completedCount}/{plan.draft.checklist.length})
          </button>
        </div>

        {/* Schedule Tab */}
        {activeTab === "schedule" && (
          <div className="space-y-3">
            {plan.draft.schedule.map((item, idx) => (
              <div
                key={idx}
                className="print-break-inside-avoid flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-950/40 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
                      {item.startTime} – {item.endTime}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {item.durationMinutes}m (+{item.bufferMinutes}m buffer)
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.title}
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    {item.notes}
                  </p>
                </div>
                <div className="shrink-0 text-left text-xs text-zinc-600 dark:text-zinc-400 sm:text-right">
                  <div className="font-medium text-zinc-800 dark:text-zinc-200">
                    {item.ownerRole}
                  </div>
                  <div>{item.locationZone}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Budget Split Tab */}
        {activeTab === "budget" && (
          <div className="space-y-5">
            {/* Stacked Bar */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
                <span>Allocation Breakdown</span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {perGuestTotal} {plan.input.currency} / guest
                </span>
              </div>
              <div className="flex h-4 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                {plan.draft.budgetSplit.map((b, idx) => (
                  <div
                    key={b.category}
                    style={{ width: `${b.percentage}%` }}
                    title={`${b.category}: ${b.percentage}%`}
                    className={`${BUDGET_COLORS[idx % BUDGET_COLORS.length]} h-full`}
                  />
                ))}
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    <th className="py-2 pr-3 font-medium">Category</th>
                    <th className="py-2 pr-3 font-medium">Amount</th>
                    <th className="py-2 pr-3 font-medium">%</th>
                    <th className="py-2 pr-3 font-medium">Per Guest</th>
                    <th className="py-2 pr-3 font-medium">Priority</th>
                    <th className="py-2 font-medium">Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                  {plan.draft.budgetSplit.map((b, idx) => (
                    <tr key={b.category}>
                      <td className="py-2.5 pr-3 font-semibold text-zinc-900 dark:text-zinc-100">
                        <span
                          className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${
                            BUDGET_COLORS[idx % BUDGET_COLORS.length]
                          }`}
                        />
                        {b.category}
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        {b.amount.toLocaleString()} {plan.input.currency}
                      </td>
                      <td className="py-2.5 pr-3 font-mono">{b.percentage}%</td>
                      <td className="py-2.5 pr-3 font-mono">
                        {b.costPerGuest.toLocaleString()} {plan.input.currency}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            b.priority === "must-have"
                              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                              : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                          }`}
                        >
                          {b.priority}
                        </span>
                      </td>
                      <td className="py-2.5 text-zinc-600 dark:text-zinc-400">
                        {b.rationale}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Checklist Tab */}
        {activeTab === "checklist" && (
          <div className="space-y-4">
            <div className="no-print flex flex-wrap gap-2">
              <select
                aria-label="Filter by phase"
                value={phaseFilter}
                onChange={(e) => setPhaseFilter(e.target.value)}
                className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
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
                className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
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
                    onClick={() => toggleCheck(item.id)}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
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
                          {item.owner} • {item.effort}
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
        )}
      </div>
    </section>
  );
}
