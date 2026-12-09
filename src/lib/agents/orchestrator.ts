import { GoogleGenAI, ThinkingLevel, type Schema } from "@google/genai";
import {
  DEVIL_CRITIQUE_RESPONSE_SCHEMA,
  DevilCritiqueSchema,
  MASTERMIND_RESPONSE_SCHEMA,
  MastermindPlanSchema,
  WORKHORSE_RESPONSE_SCHEMA,
  WorkhorseDraftSchema,
  type CritiqueIssue,
  type DevilCritique,
  type EventInput,
  type FinalEventPlan,
  type MastermindPlan,
  type RevisionRound,
  type WorkhorseDraft,
} from "../schemas";
import {
  auditWorkhorseDraft,
  getDaysUntilEvent,
  normalizeDraftMath,
} from "../validator";
import {
  DEVIL_ADVOCATE_SYSTEM_PROMPT,
  MASTERMIND_SYSTEM_PROMPT,
  WORKHORSE_SYSTEM_PROMPT,
  formatUntrustedUserInput,
} from "./prompts";

export const MAX_ROUNDS = 3;

export type AgentName = "mastermind" | "workhorse" | "devil";
export type AgentStatus = "idle" | "thinking" | "done" | "rejected" | "error";

export type SSEEvent =
  | { type: "round_start"; round: number; maxRounds: number }
  | { type: "agent_state"; agent: AgentName; status: AgentStatus; message: string }
  | { type: "log"; timestamp: string; agent: AgentName | "system"; message: string }
  | { type: "critique"; round: number; critique: DevilCritique; auditErrors: string[] }
  | { type: "complete"; plan: FinalEventPlan }
  | { type: "error"; message: string };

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

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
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

async function callGeminiWithRetry<T>(
  ai: GoogleGenAI,
  params: {
    model: string;
    thinkingLevel: ThinkingLevel;
    systemInstruction: string;
    userPrompt: string;
    responseSchema: Schema;
    parse: (raw: unknown) => T;
  },
  signal?: AbortSignal
): Promise<T> {
  const maxRetries = 2;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    try {
      const response = await ai.models.generateContent({
        model: params.model,
        contents: params.userPrompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: "application/json",
          responseSchema: params.responseSchema,
          thinkingConfig: {
            thinkingLevel: params.thinkingLevel,
          },
        },
      });

      const text = response.text;
      if (!text) {
        throw new Error("Empty response from Gemini model");
      }
      const parsedJson = JSON.parse(text);
      return params.parse(parsedJson);
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes("429") ||
        msg.includes("500") ||
        msg.includes("502") ||
        msg.includes("503") ||
        msg.includes("504") ||
        msg.toLowerCase().includes("rate limit");

      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      const backoffMs = 1000 * Math.pow(2, attempt);
      await sleep(backoffMs, signal);
    }
  }
  throw lastError;
}

export function createGeminiAgentRunner(): AgentRunner {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  const ai = new GoogleGenAI({ apiKey });

  const modelMastermind = process.env.MODEL_MASTERMIND || "gemini-4-neon";
  const modelWorkhorse = process.env.MODEL_WORKHORSE || "gemini-4-hydrogen";
  const modelAdvocate = process.env.MODEL_ADVOCATE || "gemini-4-neon";

  return {
    async runMastermind(input, daysUntilEvent, critique, signal) {
      const userBlock = formatUntrustedUserInput(input, daysUntilEvent);
      const revisionNote = critique?.length
        ? `\n\nDevil's Advocate requested Mastermind revisions:\n${JSON.stringify(critique, null, 2)}`
        : "";
      return callGeminiWithRetry(
        ai,
        {
          model: modelMastermind,
          thinkingLevel: ThinkingLevel.HIGH,
          systemInstruction: MASTERMIND_SYSTEM_PROMPT,
          userPrompt: `${userBlock}${revisionNote}`,
          responseSchema: MASTERMIND_RESPONSE_SCHEMA,
          parse: (raw) => MastermindPlanSchema.parse(raw),
        },
        signal
      );
    },

    async runWorkhorse(input, mastermind, previousDraft, critique, signal) {
      const daysUntilEvent = getDaysUntilEvent(input.eventDate);
      const userBlock = formatUntrustedUserInput(input, daysUntilEvent);
      const revisionNote =
        previousDraft && critique?.length
          ? `\n\nPREVIOUS DRAFT:\n${JSON.stringify(previousDraft)}\n\nFIX THESE ISSUES:\n${JSON.stringify(critique, null, 2)}`
          : "";
      return callGeminiWithRetry(
        ai,
        {
          model: modelWorkhorse,
          thinkingLevel: ThinkingLevel.MEDIUM,
          systemInstruction: WORKHORSE_SYSTEM_PROMPT,
          userPrompt: `${userBlock}\n\nMASTERMIND PLAN:\n${JSON.stringify(mastermind)}${revisionNote}`,
          responseSchema: WORKHORSE_RESPONSE_SCHEMA,
          parse: (raw) => WorkhorseDraftSchema.parse(raw),
        },
        signal
      );
    },

    async runDevil(input, daysUntilEvent, draft, auditErrors, auditWarnings, signal) {
      const userBlock = formatUntrustedUserInput(input, daysUntilEvent);
      const auditReport = JSON.stringify({ auditErrors, auditWarnings }, null, 2);
      return callGeminiWithRetry(
        ai,
        {
          model: modelAdvocate,
          thinkingLevel: ThinkingLevel.HIGH,
          systemInstruction: DEVIL_ADVOCATE_SYSTEM_PROMPT,
          userPrompt: `${userBlock}\n\nDETERMINISTIC AUDIT REPORT:\n${auditReport}\n\nWORKHORSE DRAFT:\n${JSON.stringify(draft)}`,
          responseSchema: DEVIL_CRITIQUE_RESPONSE_SCHEMA,
          parse: (raw) => DevilCritiqueSchema.parse(raw),
        },
        signal
      );
    },
  };
}

export function createMockAgentRunner(): AgentRunner {
  let workhorseCalls = 0;

  return {
    async runMastermind(input, daysUntilEvent, _critique, signal) {
      await sleep(350, signal);
      const perGuest = input.totalBudget / input.guests;
      const rapidSprintMode = daysUntilEvent <= 7;
      const scaleTier =
        input.guests <= 30
          ? "intimate"
          : input.guests <= 150
            ? "medium"
            : input.guests <= 500
              ? "large"
              : "mega";

      const feasibilityAlert =
        perGuest < 10
          ? `Low per-guest budget (${perGuest.toFixed(2)} ${input.currency}/guest for ${input.guests} guests). Pivoting to community/DIY/potluck-style logistics with minimal paid catering.`
          : null;

      return {
        feasibilitySummary: `${input.eventType} for ${input.guests} guests in ${daysUntilEvent} days (${scaleTier} tier).`,
        scaleTier,
        rapidSprintMode,
        feasibilityAlert,
        scheduleBrief: `Build a chronological run-of-show${input.startTime ? ` starting at ${input.startTime}` : ""} with 15-minute setup and teardown buffers.`,
        budgetAllocationStrategy: `Allocate ${input.totalBudget} ${input.currency} across Venue, Catering, AV/Tech, Decor, Staffing, Permits/Insurance, and 10% Contingency Reserve.`,
        checklistPhasesBrief: rapidSprintMode
          ? "Rapid Sprint Mode: Immediate (Today), T-2 Days, Day-Of, Post-Event."
          : "Phases: Immediate, T-30 Days, T-7 Days, Day-Of, Post-Event.",
        keyConstraints: [
          `Budget cap: ${input.totalBudget} ${input.currency}`,
          `Guest count: ${input.guests}`,
          rapidSprintMode ? "Rapid Sprint Mode active" : "Standard lead-time",
        ],
      };
    },

    async runWorkhorse(input, _mastermind, _previousDraft, critique, signal) {
      await sleep(450, signal);
      workhorseCalls += 1;
      const isRevision = workhorseCalls > 1 || (critique && critique.length > 0);

      const startHour = input.startTime ? Number(input.startTime.split(":")[0]) : 9;
      const fmt = (h: number, m = 0) =>
        `${String(h % 24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

      const categories = [
        { category: "Venue & Space", pct: 30, priority: "must-have" as const, rationale: "Primary event space rental" },
        { category: "Catering & Refreshments", pct: 30, priority: "must-have" as const, rationale: "Food and beverage service" },
        { category: "AV & Tech", pct: 10, priority: "must-have" as const, rationale: "Sound, mics, and projection" },
        { category: "Decor & Signage", pct: 8, priority: "nice-to-have" as const, rationale: "Wayfinding and ambiance" },
        { category: "Staffing & Security", pct: 7, priority: "must-have" as const, rationale: "On-site coordinators and safety" },
        { category: "Permits & Insurance", pct: 5, priority: "must-have" as const, rationale: "Liability and municipal compliance" },
        { category: "Contingency Reserve", pct: isRevision ? 10 : 5, priority: "must-have" as const, rationale: "Emergency buffer" },
      ];

      const budgetSplit = categories.map((c) => {
        const amount = Number(((input.totalBudget * c.pct) / 100).toFixed(2));
        return {
          category: c.category,
          amount,
          percentage: c.pct,
          costPerGuest: Number((amount / input.guests).toFixed(2)),
          priority: c.priority,
          rationale: c.rationale,
        };
      });

      const days = getDaysUntilEvent(input.eventDate);
      const phase1 = days <= 7 ? "Immediate (Today)" : "T-30 Days";
      const phase2 = days <= 7 ? "T-1 Day" : "T-7 Days";

      return {
        schedule: [
          {
            startTime: fmt(startHour, 0),
            endTime: fmt(startHour + 1, 0),
            durationMinutes: 60,
            title: "Setup & Vendor Load-In",
            ownerRole: "Operations Lead",
            locationZone: "Main Hall",
            bufferMinutes: 15,
            notes: "Verify AV check and signage placement.",
          },
          {
            startTime: fmt(startHour + 1, 15),
            endTime: fmt(startHour + 2, 0),
            durationMinutes: 45,
            title: "Guest Check-In & Welcome",
            ownerRole: "Registration Team",
            locationZone: "Lobby",
            bufferMinutes: 10,
            notes: "Accessibility check and badge/wristband distribution.",
          },
          {
            startTime: fmt(startHour + 2, 10),
            endTime: fmt(startHour + 4, 10),
            durationMinutes: 120,
            title: `Core ${input.eventType} Program`,
            ownerRole: "Program Director",
            locationZone: "Main Stage",
            bufferMinutes: 15,
            notes: "Main activities and catering service.",
          },
          {
            startTime: fmt(startHour + 4, 25),
            endTime: fmt(startHour + 5, 15),
            durationMinutes: 50,
            title: "Wrap-Up & Teardown",
            ownerRole: "Operations Lead",
            locationZone: "All Zones",
            bufferMinutes: 0,
            notes: "Final sweep and vendor sign-off.",
          },
        ],
        budgetSplit,
        checklist: [
          {
            id: "chk-1",
            task: "Confirm venue capacity, accessibility, and emergency exits",
            phase: phase1,
            owner: "Operations Lead",
            effort: "2h",
            priority: "high",
            dependencyNotes: "Required before floorplan finalization",
          },
          {
            id: "chk-2",
            task: "Finalize dietary-inclusive menu and headcount",
            phase: phase2,
            owner: "Catering Coordinator",
            effort: "1.5h",
            priority: "high",
            dependencyNotes: "Depends on RSVP lock",
          },
          {
            id: "chk-3",
            task: "Run full AV & microphone soundcheck",
            phase: "Day-Of",
            owner: "AV Tech",
            effort: "45m",
            priority: "high",
            dependencyNotes: "Complete before doors open",
          },
          {
            id: "chk-4",
            task: "Reconcile final vendor invoices against contingency",
            phase: "Post-Event",
            owner: "Finance Lead",
            effort: "1h",
            priority: "medium",
            dependencyNotes: "Within 48 hours of wrap-up",
          },
        ],
      };
    },

    async runDevil(_input, _daysUntilEvent, _draft, auditErrors, _auditWarnings, signal) {
      await sleep(300, signal);
      if (auditErrors.length > 0) {
        return {
          approved: false,
          summary: `Rejected due to ${auditErrors.length} deterministic audit error(s).`,
          issues: auditErrors.map((err) => ({
            targetAgent: "workhorse" as const,
            section: "budget" as const,
            severity: "critical" as const,
            problem: err,
            exactFixRequired: "Adjust budget line items so amounts sum to 100% of totalBudget.",
          })),
        };
      }
      return {
        approved: true,
        summary: "All math, timeline buffers, and scale checks passed.",
        issues: [],
      };
    },
  };
}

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
        message: round === 1 ? "Analyzing constraints & building work packages..." : "Revising strategy...",
      });
      mastermindPlan = await runner.runMastermind(
        input,
        daysUntilEvent,
        mastermindIssues,
        signal
      );
      emit({
        type: "agent_state",
        agent: "mastermind",
        status: "done",
        message: `Scale: ${mastermindPlan.scaleTier}${mastermindPlan.rapidSprintMode ? " (Rapid Sprint)" : ""}`,
      });
      log("mastermind", mastermindPlan.feasibilitySummary);
    }

    const workhorseIssues = lastCritique?.issues;
    emit({
      type: "agent_state",
      agent: "workhorse",
      status: "thinking",
      message: round === 1 ? "Drafting schedule, budget split & checklist..." : "Patching flagged sections...",
    });
    currentDraft = await runner.runWorkhorse(
      input,
      mastermindPlan,
      currentDraft ?? undefined,
      workhorseIssues,
      signal
    );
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

    const hasCritical =
      !critique.approved ||
      audit.errors.length > 0 ||
      critique.issues.some((i) => i.severity === "critical");

    const normalizedCritique: DevilCritique = {
      ...critique,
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
    } else {
      emit({
        type: "agent_state",
        agent: "devil",
        status: "rejected",
        message: `Rejected (${normalizedCritique.issues.length} issue(s) found).`,
      });
      log("devil", `Round ${round} rejected: ${normalizedCritique.summary}`);
      lastCritique = normalizedCritique;
    }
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

