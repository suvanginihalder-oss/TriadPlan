"use client";

import React, { useState } from "react";
import {
  Brain,
  Hammer,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  Terminal,
} from "lucide-react";
import type { AgentName, AgentStatus } from "@/lib/agents/orchestrator";
import type { AssignedTask, RevisionRound } from "@/lib/schemas";

export interface AgentUIState {
  status: AgentStatus;
  message: string;
}

export interface LogEntry {
  timestamp: string;
  agent: AgentName | "system";
  message: string;
}

interface AgentWarRoomProps {
  round: number;
  maxRounds: number;
  isRunning: boolean;
  agents: Record<AgentName, AgentUIState>;
  logs: LogEntry[];
  revisions: RevisionRound[];
  assignedTasks?: AssignedTask[];
  completedTaskIds?: string[];
  failedTaskIds?: string[];
}

const AGENT_META: Record<
  AgentName,
  { title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }
> = {
  mastermind: {
    title: "Mastermind",
    subtitle: "Architect & Feasibility",
    icon: Brain,
  },
  workhorse: {
    title: "Workhorse",
    subtitle: "Schedule, Budget & Ops",
    icon: Hammer,
  },
  devil: {
    title: "Devil's Advocate",
    subtitle: "Math & Risk Auditor",
    icon: ShieldAlert,
  },
};

function StatusBadge({ status }: { status: AgentStatus }) {
  switch (status) {
    case "thinking":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
          <Loader2 className="h-3 w-3 animate-spin" />
          Thinking
        </span>
      );
    case "done":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
          <CheckCircle2 className="h-3 w-3" />
          Done
        </span>
      );
    case "rejected":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/40 dark:text-red-300">
          <XCircle className="h-3 w-3" />
          Rejected
        </span>
      );
    case "error":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/40 dark:text-red-300">
          Error
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
          Idle
        </span>
      );
  }
}

export function AgentWarRoom({
  round,
  maxRounds,
  isRunning,
  agents,
  logs,
  revisions,
  assignedTasks = [],
  completedTaskIds = [],
  failedTaskIds = [],
}: AgentWarRoomProps) {
  const [showDiffLog, setShowDiffLog] = useState(true);

  if (round === 0 && !isRunning && logs.length === 0) {
    return null;
  }

  return (
    <section className="no-print rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Agent War Room
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Live critique-and-revision pipeline
          </p>
        </div>
        <span className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
          Round {Math.max(1, round)} of {maxRounds}
        </span>
      </div>

      {/* 3-Agent Pipeline Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {(["mastermind", "workhorse", "devil"] as AgentName[]).map((key) => {
          const meta = AGENT_META[key];
          const Icon = meta.icon;
          const state = agents[key];
          return (
            <div
              key={key}
              className={`rounded-xl border p-4 transition ${
                state.status === "thinking"
                  ? "border-amber-300 bg-amber-50/40 dark:border-amber-700/60 dark:bg-amber-950/20"
                  : state.status === "rejected"
                    ? "border-red-300 bg-red-50/40 dark:border-red-800/60 dark:bg-red-950/20"
                    : "border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-950/40"
              }`}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
                  <div>
                    <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {meta.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {meta.subtitle}
                    </div>
                  </div>
                </div>
                <StatusBadge status={state.status} />
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-300">
                {state.message || "Waiting..."}
              </p>
            </div>
          );
        })}
      </div>

      {/* Assigned Task Breakdown */}
      {assignedTasks.length > 0 && (
        <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
          <div className="mb-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            Mastermind Assigned Task Breakdown
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {assignedTasks.map((task) => {
              const isFailed = failedTaskIds.includes(task.id);
              const isCompleted = completedTaskIds.includes(task.id);
              const isAudited =
                isCompleted && !isFailed && agents.devil.status === "done";
              const label = isFailed
                ? "Sent Back"
                : isAudited
                  ? "Audited"
                  : isCompleted
                    ? "Completed"
                    : "Assigned";
              const badgeClass = isFailed
                ? "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
                : isAudited
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                  : isCompleted
                    ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300"
                    : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";

              return (
                <div
                  key={task.id}
                  className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase text-zinc-500">
                      {task.section}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}>
                      {label}
                    </span>
                  </div>
                  <div className="font-medium text-zinc-900 dark:text-zinc-100">
                    {task.title}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Streaming Log */}
      {logs.length > 0 && (
        <div
          aria-live="polite"
          className="mt-4 rounded-xl border border-zinc-200 bg-zinc-950 p-3 text-xs text-zinc-200 dark:border-zinc-800"
        >
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <Terminal className="h-3.5 w-3.5" />
            Live Stream Log
          </div>
          <div className="max-h-36 space-y-1 overflow-y-auto font-mono">
            {logs.map((entry, idx) => (
              <div key={idx} className="leading-relaxed">
                <span className="text-zinc-500">
                  [{new Date(entry.timestamp).toLocaleTimeString()}]
                </span>{" "}
                <span className="font-semibold text-emerald-400">
                  {entry.agent}:
                </span>{" "}
                <span>{entry.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expandable Rejection & Revision Diff Log */}
      {revisions.length > 0 && (
        <div className="mt-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setShowDiffLog((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800/50"
          >
            <span>
              Rejection &amp; Revision Diff Log ({revisions.length} round
              {revisions.length > 1 ? "s" : ""})
            </span>
            {showDiffLog ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showDiffLog && (
            <div className="space-y-3 border-t border-zinc-200 p-4 dark:border-zinc-800">
              {revisions.map((rev) => (
                <div
                  key={rev.round}
                  className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      Round {rev.round}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        rev.critique.approved
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                          : "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
                      }`}
                    >
                      {rev.critique.approved ? "Approved" : "Rejected"}
                    </span>
                  </div>
                  <p className="mb-2 text-zinc-600 dark:text-zinc-300">
                    {rev.critique.summary}
                  </p>
                  {rev.critique.issues.length > 0 && (
                    <ul className="space-y-1.5">
                      {rev.critique.issues.map((issue, i) => (
                        <li
                          key={i}
                          className="rounded border border-red-200 bg-red-50/70 p-2 text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
                        >
                          <div className="font-semibold">
                            [{issue.section.toUpperCase()} → {issue.targetAgent}]{" "}
                            {issue.problem}
                          </div>
                          <div className="mt-0.5 text-[11px] opacity-90">
                            Fix: {issue.exactFixRequired}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

