import { describe, expect, it } from "vitest";
import { auditWorkhorseDraft, normalizeDraftMath } from "../validator";
import type { EventInput, WorkhorseDraft } from "../schemas";

const baseInput: EventInput = {
  eventType: "Tech Hackathon",
  eventDate: "2027-06-15",
  startTime: "09:00",
  endTime: "18:00",
  totalBudget: 1000,
  currency: "USD",
  guests: 50,
  venueContext: "Austin",
  indoorOutdoor: "indoor",
  notes: "",
};

const validDraft: WorkhorseDraft = {
  schedule: [
    {
      startTime: "09:00",
      endTime: "10:00",
      durationMinutes: 60,
      title: "Setup",
      ownerRole: "Ops",
      locationZone: "Main Hall",
      bufferMinutes: 15,
      notes: "Load-in",
    },
    {
      startTime: "10:15",
      endTime: "12:00",
      durationMinutes: 105,
      title: "Hacking",
      ownerRole: "Lead",
      locationZone: "Main Hall",
      bufferMinutes: 0,
      notes: "Kickoff",
    },
  ],
  budgetSplit: [
    {
      category: "Venue",
      amount: 600,
      percentage: 60,
      costPerGuest: 12,
      priority: "must-have",
      rationale: "Space",
    },
    {
      category: "Contingency Reserve",
      amount: 400,
      percentage: 40,
      costPerGuest: 8,
      priority: "must-have",
      rationale: "Buffer",
    },
  ],
  checklist: [
    {
      id: "1",
      task: "Confirm AV",
      phase: "T-7 Days",
      owner: "Ops",
      effort: "1h",
      priority: "high",
      dependencyNotes: "None",
    },
  ],
  completedTaskIds: ["task-1", "task-2", "task-3"],
};

describe("auditWorkhorseDraft", () => {
  it("passes a mathematically sound and non-overlapping draft", () => {
    const res = auditWorkhorseDraft(validDraft, baseInput, new Date("2027-05-01"));
    expect(res.passed).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("catches budget sum mismatch and schedule overlap", () => {
    const badDraft: WorkhorseDraft = {
      ...validDraft,
      schedule: [
        validDraft.schedule[0],
        { ...validDraft.schedule[1], startTime: "09:30" },
      ],
      budgetSplit: [
        { ...validDraft.budgetSplit[0], amount: 500 },
        validDraft.budgetSplit[1],
      ],
    };
    const res = auditWorkhorseDraft(badDraft, baseInput, new Date("2027-05-01"));
    expect(res.passed).toBe(false);
    expect(res.errors.some((e) => e.includes("does not match total budget"))).toBe(true);
    expect(res.errors.some((e) => e.includes("Schedule overlap"))).toBe(true);
  });

  it("catches lead-time hallucinations when event is within 7 days", () => {
    const urgentInput: EventInput = { ...baseInput, eventDate: "2027-05-05" };
    const hallucinatedDraft: WorkhorseDraft = {
      ...validDraft,
      checklist: [
        { ...validDraft.checklist[0], phase: "T-30 Days" },
      ],
    };
    const res = auditWorkhorseDraft(
      hallucinatedDraft,
      urgentInput,
      new Date("2027-05-01")
    );
    expect(res.passed).toBe(false);
    expect(res.errors.some((e) => e.includes("Lead-time hallucination"))).toBe(true);
  });

  it("normalizes minor rounding drift to exact totalBudget", () => {
    const drifted: WorkhorseDraft = {
      ...validDraft,
      budgetSplit: [
        { ...validDraft.budgetSplit[0], amount: 600.4, percentage: 60 },
        { ...validDraft.budgetSplit[1], amount: 400.4, percentage: 40 },
      ],
    };
    const normalized = normalizeDraftMath(drifted, baseInput);
    const sum = normalized.budgetSplit.reduce((a, b) => a + b.amount, 0);
    expect(sum).toBeCloseTo(1000, 2);
  });
});