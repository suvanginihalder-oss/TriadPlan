import type {
  CritiqueIssue,
  DevilCritique,
  EventInput,
  FinalEventPlan,
  MastermindPlan,
  RevisionRound,
  WorkhorseDraft,
} from "../schemas";
import {
  auditWorkhorseDraft,
  getDaysUntilEvent,
  normalizeDraftMath,
} from "../validator";
import { createGeminiAgentRunner } from "./geminiRunner";
import { createMockAgentRunner } from "./mockRunner";
import type { AgentName, AgentRunner, SSEEvent } from "./types";

export type { AgentName, AgentRunner, AgentStatus, SSEEvent } from "./types";

/** Maximum number of critique-and-revision rounds before finalizing. */
export const MAX_ROUNDS = 3;

function synthesizeAuditIssues(auditErrors: string[]): CritiqueIssue[] {
  return auditErrors.map((err) => ({
    targetAgent: "workhorse",
    section: err.toLowerCase().includes("schedule")
      ? "schedule"
      : err.toLowerCase().includes("checklist") || err.toLowerCase().includes("lead-time")
        ? "checklist"
        : "budget",
    severity: "critical",
    problem: err,
    exactFixRequired: `Resolve deterministic audit error: ${err}`,
    failedTaskIds: [],
  }));
}

/**
 * Orchestrates the 3-agent TriadPlan loop (Mastermind -> Workhorse -> Devil's Advocate)
 * with deterministic math/logic auditing, bounded retries, and SSE event streaming.
 */
export async function orchestrateEventPlan(
  input: EventInput,
  emit: (event: SSEEvent) => void,
  options?: { runner?: AgentRunner; signal?: AbortSignal }
): Promise<FinalEventPlan> {
  const signal = options?.signal;
  const runner =
    options?.runner ??
    (process.env.MOCK_MODE === "true" || !process.env.GEMINI_API_KEY
      ? createMockAgentRunner()
      : createGeminiAgentRunner());

  const daysUntilEvent = getDaysUntilEvent(input.eventDate);
  const log = (agent: AgentName | "system", message: string) => {
    emit({ type: "log", timestamp: new Date().toISOString(), agent, message });
  };

  let mastermindPlan: MastermindPlan | null = null;
  let currentDraft: WorkhorseDraft | null = null;
  let lastCritique: DevilCritique | null = null;
  const revisionHistory: RevisionRound[] = [];
  let roundsUsed = 0;

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    roundsUsed = round;
    emit({ type: "round_start", round, maxRounds: MAX_ROUNDS });
    log("system", `Starting Round ${round} of ${MAX_ROUNDS}`);

    const mastermindIssues = lastCritique?.issues.filter(
      (i) => i.targetAgent === "mastermind"
    );
    if (!mastermindPlan || (mastermindIssues && mastermindIssues.length > 0)) {
      emit({
        type: "agent_state",
        agent: "mastermind",
        status: "thinking",
        message: round === 1 ? "Analyzing constraints & assigning tasks..." : "Revising strategy...",
      });
      mastermindPlan = await runner.runMastermind(
        input,
        daysUntilEvent,
        mastermindIssues,
        signal
      );
      if (mastermindPlan.assignedTasks.length > 0) {
        emit({ type: "tasks_assigned", tasks: mastermindPlan.assignedTasks });
      }
      emit({
        type: "agent_state",
        agent: "mastermind",
        status: "done",
        message: `Scale: ${mastermindPlan.scaleTier}${mastermindPlan.rapidSprintMode ? " (Rapid Sprint)" : ""}`,
      });
      log("mastermind", mastermindPlan.feasibilitySummary);
    }

    emit({
      type: "agent_state",
      agent: "workhorse",
      status: "thinking",
      message: round === 1 ? "Executing assigned tasks..." : "Patching flagged sections...",
    });
    currentDraft = await runner.runWorkhorse(
      input,
      mastermindPlan,
      currentDraft ?? undefined,
      lastCritique?.issues,
      signal
    );
    if (currentDraft.completedTaskIds.length > 0) {
      emit({ type: "tasks_completed", taskIds: currentDraft.completedTaskIds });
    }
    emit({
      type: "agent_state",
      agent: "workhorse",
      status: "done",
      message: `Drafted ${currentDraft.schedule.length} schedule blocks, ${currentDraft.budgetSplit.length} budget items, ${currentDraft.checklist.length} tasks.`,
    });
    log("workhorse", `Completed Round ${round} draft.`);

    emit({
      type: "agent_state",
      agent: "devil",
      status: "thinking",
      message: "Running deterministic audit & ruthless critique...",
    });
    const audit = auditWorkhorseDraft(currentDraft, input);
    const critique = await runner.runDevil(
      input,
      daysUntilEvent,
      currentDraft,
      audit.errors,
      audit.warnings,
      signal
    );

    const issues =
      critique.issues.length === 0 && audit.errors.length > 0
        ? synthesizeAuditIssues(audit.errors)
        : critique.issues;

    const hasCritical =
      !critique.approved ||
      audit.errors.length > 0 ||
      issues.some((i) => i.severity === "critical");

    const normalizedCritique: DevilCritique = {
      ...critique,
      issues,
      approved: !hasCritical,
    };

    revisionHistory.push({
      round,
      critique: normalizedCritique,
      auditErrors: audit.errors,
    });

    emit({
      type: "critique",
      round,
      critique: normalizedCritique,
      auditErrors: audit.errors,
    });

    if (normalizedCritique.approved) {
      emit({
        type: "agent_state",
        agent: "devil",
        status: "done",
        message: "Approved! All critical checks passed.",
      });
      log("devil", `Round ${round} approved: ${normalizedCritique.summary}`);
      lastCritique = normalizedCritique;
      break;
    }

    emit({
      type: "agent_state",
      agent: "devil",
      status: "rejected",
      message: `Rejected (${normalizedCritique.issues.length} issue(s) found).`,
    });
    log("devil", `Round ${round} rejected: ${normalizedCritique.summary}`);
    lastCritique = normalizedCritique;
  }

  if (!mastermindPlan || !currentDraft) {
    throw new Error("Orchestrator failed to produce an event plan.");
  }

  const finalDraft = normalizeDraftMath(currentDraft, input);
  const finalAudit = auditWorkhorseDraft(finalDraft, input);
  const unresolvedWarnings: string[] = [];

  if (!lastCritique?.approved) {
    unresolvedWarnings.push(
      `Plan finalized after ${MAX_ROUNDS} rounds with unresolved critique items.`
    );
    for (const issue of lastCritique?.issues ?? []) {
      unresolvedWarnings.push(`[${issue.section}] ${issue.problem}`);
    }
  }
  for (const w of finalAudit.warnings) {
    unresolvedWarnings.push(w);
  }

  const finalPlan: FinalEventPlan = {
    id: crypto.randomUUID(),
    input,
    mastermind: mastermindPlan,
    draft: finalDraft,
    roundsUsed,
    approved: Boolean(lastCritique?.approved),
    unresolvedWarnings,
    revisionHistory,
    generatedAt: new Date().toISOString(),
  };

  emit({ type: "complete", plan: finalPlan });
  return finalPlan;
}
