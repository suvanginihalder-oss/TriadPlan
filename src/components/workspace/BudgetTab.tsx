"use client";

import React from "react";
import type { BudgetItem, Currency } from "@/lib/schemas";

const BUDGET_COLORS = [
  "bg-emerald-500",
  "bg-blue-500",
  "bg-amber-500",
  "bg-violet-500",
  "bg-rose-500",
  "bg-cyan-500",
  "bg-zinc-500",
];

interface BudgetTabProps {
  budgetSplit: BudgetItem[];
  currency: Currency;
  perGuestTotal: string;
}

/** Renders the visual stacked budget bar and itemized allocation table. */
export function BudgetTab({
  budgetSplit,
  currency,
  perGuestTotal,
}: BudgetTabProps) {
  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
          <span>Allocation Breakdown</span>
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
            {perGuestTotal} {currency} / guest
          </span>
        </div>
        <div
          className="flex h-4 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
          role="img"
          aria-label="Budget allocation distribution bar"
        >
          {budgetSplit.map((b, idx) => (
            <div
              key={b.category}
              style={{ width: `${b.percentage}%` }}
              title={`${b.category}: ${b.percentage}%`}
              className={`${BUDGET_COLORS[idx % BUDGET_COLORS.length]} h-full`}
            />
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              <th className="py-2 pr-3 font-medium">Category</th>
              <th className="py-2 pr-3 font-medium">Amount</th>
              <th className="py-2 pr-3 font-medium">%</th>
              <th className="py-2 pr-3 font-medium">Per Guest</th>
              <th className="py-2 pr-3 font-medium">Priority</th>
              <th className="py-2 font-medium">Rationale</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
            {budgetSplit.map((b, idx) => (
              <tr key={b.category}>
                <td className="py-2.5 pr-3 font-semibold text-zinc-900 dark:text-zinc-100">
                  <span
                    className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${
                      BUDGET_COLORS[idx % BUDGET_COLORS.length]
                    }`}
                  />
                  {b.category}
                </td>
                <td className="py-2.5 pr-3 font-mono">
                  {b.amount.toLocaleString()} {currency}
                </td>
                <td className="py-2.5 pr-3 font-mono">{b.percentage}%</td>
                <td className="py-2.5 pr-3 font-mono">
                  {b.costPerGuest.toLocaleString()} {currency}
                </td>
                <td className="py-2.5 pr-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      b.priority === "must-have"
                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                    }`}
                  >
                    {b.priority}
                  </span>
                </td>
                <td className="py-2.5 text-zinc-600 dark:text-zinc-400">
                  {b.rationale}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}