"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckSquare,
  Download,
  FileText,
  Printer,
  Wallet,
  Zap,
} from "lucide-react";
import type { FinalEventPlan } from "@/lib/schemas";
import { ScheduleTab } from "./workspace/ScheduleTab";
import { BudgetTab } from "./workspace/BudgetTab";
import { ChecklistTab } from "./workspace/ChecklistTab";

interface PlanWorkspaceProps {
  plan: FinalEventPlan;
}

type TabKey = "schedule" | "budget" | "checklist";

const TAB_ORDER: TabKey[] = ["schedule", "budget", "checklist"];

/** Displays the verified Schedule, Budget Split, and Checklist with accessible tab navigation. */
export function PlanWorkspace({ plan }: PlanWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("schedule");
  const tabRefs = useRef<Record<TabKey, HTMLButtonElement | null>>({
    schedule: null,
    budget: null,
    checklist: null,
  });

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

  const completedCount = plan.draft.checklist.filter((c) => checkedIds[c.id]).length;
  const perGuestTotal = (plan.input.totalBudget / plan.input.guests).toFixed(2);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, current: TabKey) => {
    const idx = TAB_ORDER.indexOf(current);
    let nextTab: TabKey | null = null;
    if (e.key === "ArrowRight") nextTab = TAB_ORDER[(idx + 1) % TAB_ORDER.length];
    else if (e.key === "ArrowLeft")
      nextTab = TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length];
    else if (e.key === "Home") nextTab = TAB_ORDER[0];
    else if (e.key === "End") nextTab = TAB_ORDER[TAB_ORDER.length - 1];

    if (nextTab) {
      e.preventDefault();
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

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
          `- **${s.startTime}-${s.endTime}** | ${s.title} (${s.ownerRole}, ${s.locationZone}, buffer ${s.bufferMinutes}m)`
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
              {plan.input.eventDate} &bull; {plan.input.guests} guests &bull;{" "}
              {plan.input.totalBudget.toLocaleString()} {plan.input.currency} (
              {perGuestTotal} {plan.input.currency}/guest) &bull; Approved in{" "}
              {plan.roundsUsed} round{plan.roundsUsed > 1 ? "s" : ""}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJSON}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:focus-visible:ring-zinc-200"
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:focus-visible:ring-zinc-200"
            >
              <FileText className="h-3.5 w-3.5" />
              Markdown
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        {/* WAI-ARIA Tablist */}
        <div
          role="tablist"
          aria-label="Event plan sections"
          className="no-print mb-5 flex flex-wrap gap-2"
        >
          <button
            ref={(el) => {
              tabRefs.current.schedule = el;
            }}
            id="tab-schedule"
            type="button"
            role="tab"
            aria-selected={activeTab === "schedule"}
            aria-controls="panel-schedule"
            tabIndex={activeTab === "schedule" ? 0 : -1}
            onClick={() => setActiveTab("schedule")}
            onKeyDown={(e) => handleTabKeyDown(e, "schedule")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-200 ${
              activeTab === "schedule"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            <CalendarClock className="h-4 w-4" />
            Schedule ({plan.draft.schedule.length})
          </button>

          <button
            ref={(el) => {
              tabRefs.current.budget = el;
            }}
            id="tab-budget"
            type="button"
            role="tab"
            aria-selected={activeTab === "budget"}
            aria-controls="panel-budget"
            tabIndex={activeTab === "budget" ? 0 : -1}
            onClick={() => setActiveTab("budget")}
            onKeyDown={(e) => handleTabKeyDown(e, "budget")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-200 ${
              activeTab === "budget"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            <Wallet className="h-4 w-4" />
            Budget Split ({plan.draft.budgetSplit.length})
          </button>

          <button
            ref={(el) => {
              tabRefs.current.checklist = el;
            }}
            id="tab-checklist"
            type="button"
            role="tab"
            aria-selected={activeTab === "checklist"}
            aria-controls="panel-checklist"
            tabIndex={activeTab === "checklist" ? 0 : -1}
            onClick={() => setActiveTab("checklist")}
            onKeyDown={(e) => handleTabKeyDown(e, "checklist")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-200 ${
              activeTab === "checklist"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            <CheckSquare className="h-4 w-4" />
            Checklist ({completedCount}/{plan.draft.checklist.length})
          </button>
        </div>

        <div
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
        >
          {activeTab === "schedule" && (
            <ScheduleTab schedule={plan.draft.schedule} />
          )}
          {activeTab === "budget" && (
            <BudgetTab
              budgetSplit={plan.draft.budgetSplit}
              currency={plan.input.currency}
              perGuestTotal={perGuestTotal}
            />
          )}
          {activeTab === "checklist" && (
            <ChecklistTab
              checklist={plan.draft.checklist}
              checkedIds={checkedIds}
              onToggleCheck={toggleCheck}
            />
          )}
        </div>
      </div>
    </section>
  );
}