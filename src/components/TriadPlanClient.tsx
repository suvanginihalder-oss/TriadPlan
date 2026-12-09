"use client";

import React, { useRef, useState } from "react";
import type { AgentName, SSEEvent } from "@/lib/agents/orchestrator";
import type {
  AssignedTask,
  EventInput,
  FinalEventPlan,
  RevisionRound,
} from "@/lib/schemas";
import { EventForm } from "./EventForm";
import {
  AgentWarRoom,
  type AgentUIState,
  type LogEntry,
} from "./AgentWarRoom";
import { PlanWorkspace } from "./PlanWorkspace";

const INITIAL_AGENTS: Record<AgentName, AgentUIState> = {
  mastermind: { status: "idle", message: "Waiting for event parameters..." },
  workhorse: { status: "idle", message: "Waiting for Mastermind brief..." },
  devil: { status: "idle", message: "Waiting for Workhorse draft..." },
};

const PLAN_STORAGE_KEY = "triadplan_last_plan";

export function TriadPlanClient() {
  const [isRunning, setIsRunning] = useState(false);
  const [round, setRound] = useState(0);
  const [maxRounds, setMaxRounds] = useState(3);
  const [agents, setAgents] = useState<Record<AgentName, AgentUIState>>(INITIAL_AGENTS);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [revisions, setRevisions] = useState<RevisionRound[]>([]);
  const [assignedTasks, setAssignedTasks] = useState<AssignedTask[]>([]);
  const [completedTaskIds, setCompletedTaskIds] = useState<string[]>([]);
  const [failedTaskIds, setFailedTaskIds] = useState<string[]>([]);
  const [plan, setPlan] = useState<FinalEventPlan | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const saved = localStorage.getItem(PLAN_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleStop = () => {
    abortRef.current?.abort();
    setIsRunning(false);
    setLogs((prev) => [
      ...prev,
      {
        timestamp: new Date().toISOString(),
        agent: "system",
        message: "Generation stopped by user.",
      },
    ]);
  };

  const handleSubmit = async (input: EventInput) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRunning(true);
    setRound(1);
    setAgents(INITIAL_AGENTS);
    setLogs([]);
    setRevisions([]);
    setAssignedTasks([]);
    setCompletedTaskIds([]);
    setFailedTaskIds([]);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed with status ${res.status}`);
      }

      if (!res.body) {
        throw new Error("Streaming response body is unavailable.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr) continue;

          const event = JSON.parse(jsonStr) as SSEEvent;
          if (event.type === "round_start") {
            setRound(event.round);
            setMaxRounds(event.maxRounds);
          } else if (event.type === "agent_state") {
            setAgents((prev) => ({
              ...prev,
              [event.agent]: { status: event.status, message: event.message },
            }));
          } else if (event.type === "log") {
            setLogs((prev) => [
              ...prev,
              {
                timestamp: event.timestamp,
                agent: event.agent,
                message: event.message,
              },
            ]);
          } else if (event.type === "tasks_assigned") {
            setAssignedTasks(event.tasks);
          } else if (event.type === "tasks_completed") {
            setCompletedTaskIds(event.taskIds);
          } else if (event.type === "critique") {
            const failed = event.critique.issues.flatMap((i) => i.failedTaskIds ?? []);
            setFailedTaskIds(failed);
            setRevisions((prev) => [
              ...prev,
              {
                round: event.round,
                critique: event.critique,
                auditErrors: event.auditErrors,
              },
            ]);
          } else if (event.type === "complete") {
            setPlan(event.plan);
            try {
              localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(event.plan));
            } catch {
              // ignore storage quota
            }
          } else if (event.type === "error") {
            setErrorMsg(event.message);
          }
        }
      }
    } catch (err: unknown) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to generate event plan."
        );
      }
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <EventForm onSubmit={handleSubmit} onStop={handleStop} isRunning={isRunning} />

      {errorMsg && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-800/60 dark:bg-red-950/30 dark:text-red-200">
          {errorMsg}
        </div>
      )}

      <AgentWarRoom
        round={round}
        maxRounds={maxRounds}
        isRunning={isRunning}
        agents={agents}
        logs={logs}
        revisions={revisions}
        assignedTasks={assignedTasks}
        completedTaskIds={completedTaskIds}
        failedTaskIds={failedTaskIds}
      />

      {plan && <PlanWorkspace plan={plan} />}
    </div>
  );
}
