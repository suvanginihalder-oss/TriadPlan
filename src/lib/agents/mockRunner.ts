import { getDaysUntilEvent } from "../validator";
import { sleep, type AgentRunner } from "./types";

/**
 * Creates a deterministic mock `AgentRunner` for local demos and tests
 * without consuming Gemini API quota.
 */
export function createMockAgentRunner(): AgentRunner {
  let workhorseCalls = 0;

  return {
    async runMastermind(input, daysUntilEvent, _critique, signal) {
      await sleep(150, signal);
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
        assignedTasks: [
          {
            id: "task-sched-1",
            title: "Build chronological run-of-show with buffers",
            section: "schedule",
            assignedTo: "Workhorse",
            acceptanceCriteria: "Non-overlapping blocks with >=10m transition buffers",
          },
          {
            id: "task-budget-1",
            title: "Allocate 100% of budget with contingency reserve",
            section: "budget",
            assignedTo: "Workhorse",
            acceptanceCriteria: "Exact sum equals totalBudget and includes Contingency Reserve",
          },
          {
            id: "task-check-1",
            title: "Create phase-grouped operational checklist",
            section: "checklist",
            assignedTo: "Workhorse",
            acceptanceCriteria: "Lead-time phases match daysUntilEvent",
          },
        ],
      };
    },

    async runWorkhorse(input, mastermind, _previousDraft, critique, signal) {
      await sleep(200, signal);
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
            notes: "Accessibility check and badge distribution.",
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
        completedTaskIds: mastermind.assignedTasks.map((t) => t.id),
      };
    },

    async runDevil(_input, _daysUntilEvent, _draft, auditErrors, _auditWarnings, signal) {
      await sleep(150, signal);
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
            failedTaskIds: ["task-budget-1"],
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

