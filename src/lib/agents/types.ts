import type {
  AssignedTask,
  CritiqueIssue,
  DevilCritique,
  EventInput,
  FinalEventPlan,
  MastermindPlan,
  WorkhorseDraft,
} from "../schemas";

/** Identifier for one of the three TriadPlan agents. */
export type AgentName = "mastermind" | "workhorse" | "devil";

/** Execution status of an agent in the War Room UI. */
export type AgentStatus = "idle" | "thinking" | "done" | "rejected" | "error";

/** Server-Sent Events emitted during multi-agent orchestration. */
export type SSEEvent =
  | { type: "round_start"; round: number; maxRounds: number }
  | { type: "agent_state"; agent: AgentName; status: AgentStatus; message: string }
  | { type: "tasks_assigned"; tasks: AssignedTask[] }
  | { type: "tasks_completed"; taskIds: string[] }
  | { type: "log"; timestamp: string; agent: AgentName | "system"; message: string }
  | { type: "critique"; round: number; critique: DevilCritique; auditErrors: string[] }
  | { type: "complete"; plan: FinalEventPlan }
  | { type: "error"; message: string };

/** Abstraction for running the three TriadPlan agents (live Gemini or mock). */
export interface AgentRunner {
  runMastermind(
    input: EventInput,
    daysUntilEvent: number,
    critique?: CritiqueIssue[],
    signal?: AbortSignal
  ): Promise<MastermindPlan>;
  runWorkhorse(
    input: EventInput,
    mastermind: MastermindPlan,
    previousDraft?: WorkhorseDraft,
    critique?: CritiqueIssue[],
    signal?: AbortSignal
  ): Promise<WorkhorseDraft>;
  runDevil(
    input: EventInput,
    daysUntilEvent: number,
    draft: WorkhorseDraft,
    auditErrors: string[],
    auditWarnings: string[],
    signal?: AbortSignal
  ): Promise<DevilCritique>;
}

/**
 * Sleeps for `ms` milliseconds while respecting an optional `AbortSignal`.
 */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });
}

