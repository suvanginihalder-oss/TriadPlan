"use client";

import React, { useState } from "react";
import { Calendar, DollarSign, Users, MapPin, Sparkles, Square } from "lucide-react";
import { EventInputSchema, type Currency, type EventInput } from "@/lib/schemas";

const PRESETS = [
  "Tech Hackathon",
  "Wedding",
  "Corporate Offsite",
  "Birthday",
  "Community Festival",
];

interface EventFormProps {
  onSubmit: (data: EventInput) => void;
  onStop: () => void;
  isRunning: boolean;
}

/** Captures and validates the user's event brief before launching the 3-agent loop. */
export function EventForm({ onSubmit, onStop, isRunning }: EventFormProps) {
  const [eventType, setEventType] = useState("Tech Hackathon");
  const [eventDate, setEventDate] = useState("2027-01-15");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("18:00");
  const [totalBudget, setTotalBudget] = useState("5000");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [guests, setGuests] = useState("120");
  const [venueContext, setVenueContext] = useState("");
  const [indoorOutdoor, setIndoorOutdoor] = useState<
    "indoor" | "outdoor" | "hybrid" | "unspecified"
  >("indoor");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = {
      eventType,
      eventDate,
      startTime: startTime || "",
      endTime: endTime || "",
      totalBudget: Number(totalBudget),
      currency,
      guests: Number(guests),
      venueContext,
      indoorOutdoor,
      notes,
    };

    const parsed = EventInputSchema.safeParse(raw);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      const flattened = parsed.error.flatten().fieldErrors;
      for (const [key, msgs] of Object.entries(flattened)) {
        if (msgs && msgs.length > 0) {
          fieldErrors[key] = msgs[0];
        }
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    onSubmit(parsed.data);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="no-print rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90 sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Event Parameters
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Configure constraints for Mastermind, Workhorse, and Devil&apos;s Advocate.
          </p>
        </div>
      </div>

      {/* Quick-fill presets */}
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Event type presets">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setEventType(preset)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-200 ${
              eventType === preset
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            }`}
          >
            {preset}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Event Type */}
        <div className="sm:col-span-2">
          <label
            htmlFor="eventType"
            className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Event Type *
          </label>
          <input
            id="eventType"
            type="text"
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            maxLength={200}
            aria-invalid={Boolean(errors.eventType)}
            aria-describedby={errors.eventType ? "eventType-error" : undefined}
            placeholder="e.g., AI Hackathon, Garden Wedding"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
          />
          {errors.eventType && (
            <p id="eventType-error" role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
              {errors.eventType}
            </p>
          )}
        </div>

        {/* Event Date */}
        <div>
          <label
            htmlFor="eventDate"
            className="mb-1 flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            <Calendar className="h-3.5 w-3.5" /> Event Date *
          </label>
          <input
            id="eventDate"
            type="date"
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            aria-invalid={Boolean(errors.eventDate)}
            aria-describedby={errors.eventDate ? "eventDate-error" : undefined}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
          />
          {errors.eventDate && (
            <p id="eventDate-error" role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
              {errors.eventDate}
            </p>
          )}
        </div>

        {/* Time Window */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="startTime"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Start
            </label>
            <input
              id="startTime"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
          <div>
            <label
              htmlFor="endTime"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              End
            </label>
            <input
              id="endTime"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
        </div>

        {/* Total Budget + Currency */}
        <div>
          <label
            htmlFor="totalBudget"
            className="mb-1 flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            <DollarSign className="h-3.5 w-3.5" /> Total Budget *
          </label>
          <div className="flex">
            <select
              aria-label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Currency)}
              className="rounded-l-lg border border-r-0 border-zinc-300 bg-zinc-50 px-2.5 py-2 text-sm font-medium text-zinc-800 outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
            >
              <option value="USD">USD</option>
              <option value="INR">INR</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
            </select>
            <input
              id="totalBudget"
              type="number"
              min="1"
              step="any"
              value={totalBudget}
              onChange={(e) => setTotalBudget(e.target.value)}
              aria-invalid={Boolean(errors.totalBudget)}
              aria-describedby={errors.totalBudget ? "totalBudget-error" : undefined}
              className="w-full rounded-r-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
          {errors.totalBudget && (
            <p id="totalBudget-error" role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
              {errors.totalBudget}
            </p>
          )}
        </div>

        {/* Guests */}
        <div>
          <label
            htmlFor="guests"
            className="mb-1 flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            <Users className="h-3.5 w-3.5" /> Guests *
          </label>
          <input
            id="guests"
            type="number"
            min="1"
            max="50000"
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            aria-invalid={Boolean(errors.guests)}
            aria-describedby={errors.guests ? "guests-error" : undefined}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          {errors.guests && (
            <p id="guests-error" role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
              {errors.guests}
            </p>
          )}
        </div>

        {/* Venue Context */}
        <div>
          <label
            htmlFor="venueContext"
            className="mb-1 flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            <MapPin className="h-3.5 w-3.5" /> Venue / City
          </label>
          <input
            id="venueContext"
            type="text"
            value={venueContext}
            onChange={(e) => setVenueContext(e.target.value)}
            maxLength={200}
            placeholder="e.g., Austin, TX / Warehouse"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        {/* Indoor/Outdoor */}
        <div>
          <label
            htmlFor="indoorOutdoor"
            className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Setting
          </label>
          <select
            id="indoorOutdoor"
            value={indoorOutdoor}
            onChange={(e) =>
              setIndoorOutdoor(
                e.target.value as "indoor" | "outdoor" | "hybrid" | "unspecified"
              )
            }
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            <option value="indoor">Indoor</option>
            <option value="outdoor">Outdoor</option>
            <option value="hybrid">Hybrid</option>
            <option value="unspecified">Unspecified</option>
          </select>
        </div>

        {/* Notes */}
        <div className="sm:col-span-2 lg:col-span-4">
          <label
            htmlFor="notes"
            className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Special Constraints (Dietary, Accessibility, AV, Theme)
          </label>
          <textarea
            id="notes"
            rows={2}
            maxLength={1000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Vegan & gluten-free options required, wheelchair accessible stage, livestreaming setup..."
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-end gap-3">
        {isRunning ? (
          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
          >
            <Square className="h-4 w-4 fill-current" />
            Stop Generation
          </button>
        ) : (
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Sparkles className="h-4 w-4" />
            Launch TriadPlan Agents
          </button>
        )}
      </div>
    </form>
  );
}