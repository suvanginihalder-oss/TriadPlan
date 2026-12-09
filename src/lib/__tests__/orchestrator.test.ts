import { describe, expect, it } from "vitest";
import {
  MAX_ROUNDS,
  orchestrateEventPlan,
  type AgentRunner,
  type SSEEvent,
} from "../agents/orchestrator";
import type { EventInput, MastermindPlan, WorkhorseDraft } from "../schemas";

const input: EventInput = {
  eventType: "Corporate Offsite",
  eventDate: "2027-08-10",
  startTime: "09:00",
  endTime: "17:00",
  totalBudget: 2000,
  currency: "USD",
  guests: 40,
  venueContext: "Seattle",
  indoorOutdoor: "indoor",
  notes: "",
};

const mockMastermind: MastermindPlan = {
  feasibilitySummary: "Feasible",
  scaleTier: "medium",
  rapidSprintMode: false,
  feasibilityAlert: null,
  scheduleBrief: "9-5",
  budgetAllocationStrategy: "50/50",
  checklistPhasesBrief: "Standard",
  keyConstraints: ["None"],
};

const validDraft: WorkhorseDraft = {
  schedule: [
    {
      startTime: "09:00",
      endTime: "12:00",
      durationMinutes: 180,
      title: "Morning Session",
      ownerRole: "Host",
      locationZone: "Room A",
      bufferMinutes: 15,
      notes: "Keynote",
    },
  ],
  budgetSplit: [
    {
      category: "Venue",
      amount: 1500,
      percentage: 75,
      costPerGuest: 37.5,
      priority: "must-have",
      rationale: "Space",
    },
    {
      category: "Contingency Reserve",
      amount: 500,
      percentage: 25,
      costPerGuest: 12.5,
      priority: "must-have",
      rationale: "Buffer",
    },
  ],
  checklist: [
    {
      id: "c1",
      task: "Book room",
      phase: "T-30 Days",
      owner: "Ops",
      effort: "1h",
      priority: "high",
      dependencyNotes: "None",
    },
  ],
};

describe("orchestrateEventPlan", () => {
  it("approves on Round 1 when no issues exist", async () => {
    const runner: AgentRunner = {
      runMastermind: async () => mockMastermind,
      runWorkhorse: async () => validDraft,
      runDevil: async () => ({ approved: true, summary: "All good", issues: [] }),
    };

    const events: SSEEvent[] = [];
    const plan = await orchestrateEventPlan(input, (e) => events.push(e), {
      runner,
    });

    expect(plan.approved).toBe(true);
    expect(plan.roundsUsed).toBe(1);
    expect(plan.unresolvedWarnings).toHaveLength(0);
    expect(events.some((e) => e.type === "complete")).toBe(true);
  });

  it("handles Devil's Advocate rejection -> revision -> approval", async () => {
    let devilCalls = 0;
    const runner: AgentRunner = {
      runMastermind: async () => mockMastermind,
      runWorkhorse: async () => validDraft,
      runDevil: async () => {
        devilCalls += 1;
        if (devilCalls === 1) {
          return {
            approved: false,
            summary: "Missing dietary note",
            issues: [
              {
                targetAgent: "workhorse",
                section: "checklist",
                severity: "critical",
                problem: "Missing dietary check",
                exactFixRequired: "Add dietary check task",
              },
            ],
          };
        }
        return { approved: true, summary: "Fixed", issues: [] };
      },
    };

    const plan = await orchestrateEventPlan(input, () => {}, { runner });
    expect(plan.approved).toBe(true);
    expect(plan.roundsUsed).toBe(2);
    expect(plan.revisionHistory).toHaveLength(2);
    expect(plan.revisionHistory[0].critique.approved).toBe(false);
    expect(plan.revisionHistory[1].critique.approved).toBe(true);
  });

  it("terminates at MAX_ROUNDS = 3 with unresolvedWarnings if never approved", async () => {
    const runner: AgentRunner = {
      runMastermind: async () => mockMastermind,
      runWorkhorse: async () => validDraft,
      runDevil: async () => ({
        approved: false,
        summary: "Still flawed",
        issues: [
          {
            targetAgent: "workhorse",
            section: "budget",
            severity: "critical",
            problem: "Unresolved budget risk",
            exactFixRequired: "Adjust",
          },
        ],
      }),
    };

    const plan = await orchestrateEventPlan(input, () => {}, { runner });
    expect(plan.approved).toBe(false);
    expect(plan.roundsUsed).toBe(MAX_ROUNDS);
    expect(plan.unresolvedWarnings.length).toBeGreaterThan(0);
  });
});

