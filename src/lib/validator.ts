import type { EventInput, WorkhorseDraft } from "./schemas";

export interface AuditResult {
  passed: boolean;
  errors: string[];
  warnings: string[];
  daysUntilEvent: number;
  computedBudgetSum: number;
  computedPercentageSum: number;
}

export function getDaysUntilEvent(eventDateStr: string, now = new Date()): number {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${eventDateStr}T00:00:00`);
  const diffMs = target.getTime() - today.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function parseTimeToMinutes(timeStr: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function auditWorkhorseDraft(
  draft: WorkhorseDraft,
  input: EventInput,
  now = new Date()
): AuditResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const daysUntilEvent = getDaysUntilEvent(input.eventDate, now);

  // 1. Budget & negative number checks
  let computedBudgetSum = 0;
  let computedPercentageSum = 0;

  for (const item of draft.budgetSplit) {
    if (item.amount < 0 || item.percentage < 0 || item.costPerGuest < 0) {
      errors.push(
        `Negative value detected in budget category "${item.category}".`
      );
    }
    computedBudgetSum += item.amount;
    computedPercentageSum += item.percentage;

    const expectedPerGuest = item.amount / input.guests;
    if (Math.abs(item.costPerGuest - expectedPerGuest) > Math.max(1, expectedPerGuest * 0.05)) {
      warnings.push(
        `Cost-per-guest for "${item.category}" (${item.costPerGuest.toFixed(2)}) differs from exact amount/guests (${expectedPerGuest.toFixed(2)}).`
      );
    }
  }

  const budgetTolerance = Math.max(1, input.totalBudget * 0.01);
  if (Math.abs(computedBudgetSum - input.totalBudget) > budgetTolerance) {
    errors.push(
      `Budget line items sum to ${computedBudgetSum.toFixed(2)} ${input.currency}, which does not match total budget ${input.totalBudget.toFixed(2)} ${input.currency}.`
    );
  }

  if (Math.abs(computedPercentageSum - 100) > 1.0) {
    errors.push(
      `Budget percentages sum to ${computedPercentageSum.toFixed(1)}% instead of 100%.`
    );
  }

  const hasContingency = draft.budgetSplit.some((b) =>
    /contingency|reserve|buffer|emergency/i.test(b.category)
  );
  if (!hasContingency) {
    warnings.push("Budget split is missing a Contingency / Reserve line item.");
  }

  // 2. Schedule chronological order & overlap checks
  let prevEnd: number | null = null;
  let prevTitle = "";

  for (const block of draft.schedule) {
    if (block.durationMinutes < 0 || block.bufferMinutes < 0) {
      errors.push(
        `Negative duration or buffer in schedule block "${block.title}".`
      );
    }
    const start = parseTimeToMinutes(block.startTime);
    const end = parseTimeToMinutes(block.endTime);
    if (start === null || end === null) {
      errors.push(`Invalid time format in schedule block "${block.title}".`);
      continue;
    }
    if (end <= start) {
      errors.push(
        `Schedule block "${block.title}" ends (${block.endTime}) before or at its start (${block.startTime}).`
      );
    }
    if (prevEnd !== null && start < prevEnd) {
      errors.push(
        `Schedule overlap: "${block.title}" (${block.startTime}) starts before "${prevTitle}" ends.`
      );
    }
    prevEnd = end;
    prevTitle = block.title;
  }

  // 3. Lead-time sanity check
  if (daysUntilEvent <= 7) {
    const longLeadPattern = /\b(t-30|t-60|t-90|30 days|60 days|90 days|months? ahead|6 weeks)\b/i;
    for (const item of draft.checklist) {
      if (longLeadPattern.test(item.phase) || longLeadPattern.test(item.task)) {
        errors.push(
          `Lead-time hallucination: Event is in ${daysUntilEvent} day(s), but checklist item "${item.task}" references long-lead phase "${item.phase}".`
        );
      }
    }
  }

  return {
    passed: errors.length === 0,
    errors,
    warnings,
    daysUntilEvent,
    computedBudgetSum,
    computedPercentageSum,
  };
}

export function normalizeDraftMath(
  draft: WorkhorseDraft,
  input: EventInput
): WorkhorseDraft {
  const totalAmount = draft.budgetSplit.reduce((acc, item) => acc + item.amount, 0);
  if (totalAmount <= 0 || draft.budgetSplit.length === 0) {
    return draft;
  }

  const scale = input.totalBudget / totalAmount;
  let runningAmount = 0;
  let runningPct = 0;

  const normalizedBudget = draft.budgetSplit.map((item, idx) => {
    const isLast = idx === draft.budgetSplit.length - 1;
    const amount = isLast
      ? Number((input.totalBudget - runningAmount).toFixed(2))
      : Number((item.amount * scale).toFixed(2));
    const percentage = isLast
      ? Number((100 - runningPct).toFixed(1))
      : Number(((amount / input.totalBudget) * 100).toFixed(1));

    runningAmount += amount;
    runningPct += percentage;

    return {
      ...item,
      amount: Math.max(0, amount),
      percentage: Math.max(0, percentage),
      costPerGuest: Number((Math.max(0, amount) / input.guests).toFixed(2)),
    };
  });

  return {
    ...draft,
    budgetSplit: normalizedBudget,
  };
}

