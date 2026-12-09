"use client";

import React from "react";
import type { ScheduleItem } from "@/lib/schemas";

interface ScheduleTabProps {
  schedule: ScheduleItem[];
}

/** Renders the chronological time-blocked event run-of-show. */
export function ScheduleTab({ schedule }: ScheduleTabProps) {
  return (
    <div className="space-y-3">
      {schedule.map((item, idx) => (
        <div
          key={`${item.startTime}-${item.title}-${idx}`}
          className="print-break-inside-avoid flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-950/40 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
                {item.startTime} &ndash; {item.endTime}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {item.durationMinutes}m (+{item.bufferMinutes}m buffer)
              </span>
            </div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {item.title}
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {item.notes}
            </p>
          </div>
          <div className="shrink-0 text-left text-xs text-zinc-600 dark:text-zinc-400 sm:text-right">
            <div className="font-medium text-zinc-800 dark:text-zinc-200">
              {item.ownerRole}
            </div>
            <div>{item.locationZone}</div>
          </div>
        </div>
      ))}
    </div>
  );
}