import { z } from "zod";
import { Type, type Schema } from "@google/genai";

export const CurrencySchema = z.enum(["USD", "INR", "EUR", "GBP"]);
export type Currency = z.infer<typeof CurrencySchema>;

export const EventInputSchema = z.object({
  eventType: z
    .string()
    .trim()
    .min(2, "Event type must be at least 2 characters")
    .max(200, "Event type must be 200 characters or less"),
  eventDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Event date must be in YYYY-MM-DD format")
    .refine((dateStr) => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const parsed = new Date(`${dateStr}T00:00:00`);
      return !Number.isNaN(parsed.getTime()) && parsed >= today;
    }, "Event date cannot be in the past"),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Start time must be HH:MM")
    .optional()
    .or(z.literal("")),
  endTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "End time must be HH:MM")
    .optional()
    .or(z.literal("")),
  totalBudget: z
    .number()
    .finite()
    .positive("Total budget must be greater than 0")
    .max(1_000_000_000, "Budget exceeds maximum supported limit"),
  currency: CurrencySchema,
  guests: z
    .number()
    .int("Number of guests must be a whole number")
    .min(1, "At least 1 guest is required")
    .max(50000, "Maximum supported guest count is 50,000"),
  venueContext: z
    .string()
    .trim()
    .max(200, "Venue context must be 200 characters or less")
    .optional()
    .default(""),
  indoorOutdoor: z
    .enum(["indoor", "outdoor", "hybrid", "unspecified"])
    .optional()
    .default("unspecified"),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes must be 1000 characters or less")
    .optional()
    .default(""),
});

export type EventInput = z.infer<typeof EventInputSchema>;

export const AssignedTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  section: z.enum(["schedule", "budget", "checklist"]),
  assignedTo: z.literal("Workhorse"),
  acceptanceCriteria: z.string(),
});

export type AssignedTask = z.infer<typeof AssignedTaskSchema>;

/** Mastermind's strategic feasibility analysis and explicit task breakdown. */
export const MastermindPlanSchema = z.object({
  feasibilitySummary: z.string(),
  scaleTier: z.enum(["intimate", "medium", "large", "mega"]),
  rapidSprintMode: z.boolean(),
  feasibilityAlert: z.string().nullable().optional(),
  scheduleBrief: z.string(),
  budgetAllocationStrategy: z.string(),
  checklistPhasesBrief: z.string(),
  keyConstraints: z.array(z.string()),
  assignedTasks: z.array(AssignedTaskSchema).optional().default([]),
});

export type MastermindPlan = z.infer<typeof MastermindPlanSchema>;

export const ScheduleItemSchema = z.object({
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  durationMinutes: z.number().int().nonnegative(),
  title: z.string(),
  ownerRole: z.string(),
  locationZone: z.string(),
  bufferMinutes: z.number().int().nonnegative(),
  notes: z.string(),
});

export const BudgetItemSchema = z.object({
  category: z.string(),
  amount: z.number().nonnegative(),
  percentage: z.number().nonnegative(),
  costPerGuest: z.number().nonnegative(),
  priority: z.enum(["must-have", "nice-to-have"]),
  rationale: z.string(),
});

export const ChecklistItemSchema = z.object({
  id: z.string(),
  task: z.string(),
  phase: z.string(),
  owner: z.string(),
  effort: z.string(),
  priority: z.enum(["high", "medium", "low"]),
  dependencyNotes: z.string(),
});

/** Workhorse's complete execution draft covering schedule, budget, and checklist. */
export const WorkhorseDraftSchema = z.object({
  schedule: z.array(ScheduleItemSchema).min(1),
  budgetSplit: z.array(BudgetItemSchema).min(1),
  checklist: z.array(ChecklistItemSchema).min(1),
  completedTaskIds: z.array(z.string()).optional().default([]),
});

export type ScheduleItem = z.infer<typeof ScheduleItemSchema>;
export type BudgetItem = z.infer<typeof BudgetItemSchema>;
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;
export type WorkhorseDraft = z.infer<typeof WorkhorseDraftSchema>;

export const CritiqueIssueSchema = z.object({
  targetAgent: z.enum(["mastermind", "workhorse"]),
  section: z.enum(["schedule", "budget", "checklist", "general"]),
  severity: z.enum(["critical", "warning"]),
  problem: z.string(),
  exactFixRequired: z.string(),
  failedTaskIds: z.array(z.string()).optional().default([]),
});

export const DevilCritiqueSchema = z.object({
  approved: z.boolean(),
  summary: z.string(),
  issues: z.array(CritiqueIssueSchema),
});

export type CritiqueIssue = z.infer<typeof CritiqueIssueSchema>;
export type DevilCritique = z.infer<typeof DevilCritiqueSchema>;

export interface RevisionRound {
  round: number;
  critique: DevilCritique;
  auditErrors: string[];
}

export interface FinalEventPlan {
  id: string;
  input: EventInput;
  mastermind: MastermindPlan;
  draft: WorkhorseDraft;
  roundsUsed: number;
  approved: boolean;
  unresolvedWarnings: string[];
  revisionHistory: RevisionRound[];
  generatedAt: string;
}

// Gemini responseSchema definitions
export const MASTERMIND_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    feasibilitySummary: { type: Type.STRING },
    scaleTier: {
      type: Type.STRING,
      enum: ["intimate", "medium", "large", "mega"],
    },
    rapidSprintMode: { type: Type.BOOLEAN },
    feasibilityAlert: { type: Type.STRING, nullable: true },
    scheduleBrief: { type: Type.STRING },
    budgetAllocationStrategy: { type: Type.STRING },
    checklistPhasesBrief: { type: Type.STRING },
    keyConstraints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    assignedTasks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          section: { type: Type.STRING, enum: ["schedule", "budget", "checklist"] },
          assignedTo: { type: Type.STRING, enum: ["Workhorse"] },
          acceptanceCriteria: { type: Type.STRING },
        },
        required: ["id", "title", "section", "assignedTo", "acceptanceCriteria"],
      },
    },
  },
  required: [
    "feasibilitySummary",
    "scaleTier",
    "rapidSprintMode",
    "scheduleBrief",
    "budgetAllocationStrategy",
    "checklistPhasesBrief",
    "keyConstraints",
    "assignedTasks",
  ],
};

export const WORKHORSE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    schedule: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          startTime: { type: Type.STRING },
          endTime: { type: Type.STRING },
          durationMinutes: { type: Type.INTEGER },
          title: { type: Type.STRING },
          ownerRole: { type: Type.STRING },
          locationZone: { type: Type.STRING },
          bufferMinutes: { type: Type.INTEGER },
          notes: { type: Type.STRING },
        },
        required: [
          "startTime",
          "endTime",
          "durationMinutes",
          "title",
          "ownerRole",
          "locationZone",
          "bufferMinutes",
          "notes",
        ],
      },
    },
    budgetSplit: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          amount: { type: Type.NUMBER },
          percentage: { type: Type.NUMBER },
          costPerGuest: { type: Type.NUMBER },
          priority: { type: Type.STRING, enum: ["must-have", "nice-to-have"] },
          rationale: { type: Type.STRING },
        },
        required: [
          "category",
          "amount",
          "percentage",
          "costPerGuest",
          "priority",
          "rationale",
        ],
      },
    },
    checklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          task: { type: Type.STRING },
          phase: { type: Type.STRING },
          owner: { type: Type.STRING },
          effort: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ["high", "medium", "low"] },
          dependencyNotes: { type: Type.STRING },
        },
        required: [
          "id",
          "task",
          "phase",
          "owner",
          "effort",
          "priority",
          "dependencyNotes",
        ],
      },
    },
    completedTaskIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ["schedule", "budgetSplit", "checklist", "completedTaskIds"],
};

export const DEVIL_CRITIQUE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    approved: { type: Type.BOOLEAN },
    summary: { type: Type.STRING },
    issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          targetAgent: { type: Type.STRING, enum: ["mastermind", "workhorse"] },
          section: {
            type: Type.STRING,
            enum: ["schedule", "budget", "checklist", "general"],
          },
          severity: { type: Type.STRING, enum: ["critical", "warning"] },
          problem: { type: Type.STRING },
          exactFixRequired: { type: Type.STRING },
          failedTaskIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          "targetAgent",
          "section",
          "severity",
          "problem",
          "exactFixRequired",
        ],
      },
    },
  },
  required: ["approved", "summary", "issues"],
};

