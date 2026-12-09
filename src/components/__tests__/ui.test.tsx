// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EventForm } from "@/components/EventForm";
import { AgentWarRoom } from "@/components/AgentWarRoom";
import { PlanWorkspace } from "@/components/PlanWorkspace";
import type { FinalEventPlan } from "@/lib/schemas";

afterEach(() => {
    cleanup();
    localStorage.clear();
});

const samplePlan: FinalEventPlan = {
    id: "plan-1",
    input: {
        eventType: "Tech Hackathon",
        eventDate: "2027-06-15",
        startTime: "09:00",
        endTime: "18:00",
        totalBudget: 2000,
        currency: "USD",
        guests: 50,
        venueContext: "Austin",
        indoorOutdoor: "indoor",
        notes: "",
    },
    mastermind: {
        feasibilitySummary: "Feasible",
        scaleTier: "medium",
        rapidSprintMode: false,
        feasibilityAlert: null,
        scheduleBrief: "9-6",
        budgetAllocationStrategy: "Balanced",
        checklistPhasesBrief: "Phased",
        keyConstraints: ["Budget cap"],
        assignedTasks: [
            {
                id: "task-1",
                title: "Build schedule",
                section: "schedule",
                assignedTo: "Workhorse",
                acceptanceCriteria: "No overlaps",
            },
        ],
    },
    draft: {
        schedule: [
            {
                startTime: "09:00",
                endTime: "10:00",
                durationMinutes: 60,
                title: "Opening Keynote",
                ownerRole: "Host",
                locationZone: "Main Stage",
                bufferMinutes: 15,
                notes: "Doors open at 08:45",
            },
        ],
        budgetSplit: [
            {
                category: "Venue",
                amount: 1800,
                percentage: 90,
                costPerGuest: 36,
                priority: "must-have",
                rationale: "Hall rental",
            },
            {
                category: "Contingency Reserve",
                amount: 200,
                percentage: 10,
                costPerGuest: 4,
                priority: "must-have",
                rationale: "Buffer",
            },
        ],
        checklist: [
            {
                id: "chk-1",
                task: "Confirm stage microphones",
                phase: "Day-Of",
                owner: "AV Lead",
                effort: "30m",
                priority: "high",
                dependencyNotes: "Before keynote",
            },
        ],
        completedTaskIds: ["task-1"],
    },
    roundsUsed: 2,
    approved: true,
    unresolvedWarnings: [],
    revisionHistory: [
        {
            round: 1,
            auditErrors: ["Budget summed to 95%"],
            critique: {
                approved: false,
                summary: "Rejected on Round 1",
                issues: [
                    {
                        targetAgent: "workhorse",
                        section: "budget",
                        severity: "critical",
                        problem: "Missing 5% contingency",
                        exactFixRequired: "Increase Contingency Reserve to 10%",
                        failedTaskIds: ["task-2"],
                    },
                ],
            },
        },
    ],
    generatedAt: "2026-12-09T00:00:00.000Z",
};

describe("EventForm", () => {
    it("blocks past dates and invalid guests, and submits valid data", () => {
        const onSubmit = vi.fn();
        render(<EventForm onSubmit={onSubmit} onStop={vi.fn()} isRunning={false} />);

        fireEvent.change(screen.getByLabelText(/Event Date/i), {
            target: { value: "2020-01-01" },
        });
        fireEvent.change(screen.getByLabelText(/Guests/i), {
            target: { value: "0" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Launch TriadPlan Agents/i }));

        expect(onSubmit).not.toHaveBeenCalled();
        expect(screen.getByText(/cannot be in the past/i)).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText(/Event Date/i), {
            target: { value: "2027-06-15" },
        });
        fireEvent.change(screen.getByLabelText(/Guests/i), {
            target: { value: "100" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Launch TriadPlan Agents/i }));

        expect(onSubmit).toHaveBeenCalledTimes(1);
    });
});

describe("AgentWarRoom", () => {
    it("shows assigned task breakdown and Devil's Advocate rejection diff log", () => {
        render(
            <AgentWarRoom
                round={2}
                maxRounds={3}
                isRunning={false}
                agents={{
                    mastermind: { status: "done", message: "Planned" },
                    workhorse: { status: "done", message: "Drafted" },
                    devil: { status: "done", message: "Approved" },
                }}
                logs={[{ timestamp: "2026-12-09T00:00:00.000Z", agent: "devil", message: "Approved" }]}
                revisions={samplePlan.revisionHistory}
                assignedTasks={samplePlan.mastermind.assignedTasks}
                completedTaskIds={["task-1"]}
                failedTaskIds={[]}
            />
        );

        expect(screen.getByText(/Mastermind Assigned Task Breakdown/i)).toBeInTheDocument();
        expect(screen.getByText("Build schedule")).toBeInTheDocument();
        expect(screen.getByText(/Missing 5% contingency/i)).toBeInTheDocument();
    });
});

describe("PlanWorkspace", () => {
    it("supports keyboard tab navigation and checklist persistence", () => {
        render(<PlanWorkspace plan={samplePlan} />);

        const scheduleTab = screen.getByRole("tab", { name: /Schedule/i });
        const budgetTab = screen.getByRole("tab", { name: /Budget Split/i });
        const checklistTab = screen.getByRole("tab", { name: /Checklist/i });

        expect(scheduleTab).toHaveAttribute("aria-selected", "true");
        expect(screen.getByText("Opening Keynote")).toBeInTheDocument();

        fireEvent.keyDown(scheduleTab, { key: "ArrowRight" });
        expect(budgetTab).toHaveAttribute("aria-selected", "true");
        expect(screen.getByText("Venue")).toBeInTheDocument();

        fireEvent.keyDown(budgetTab, { key: "ArrowRight" });
        expect(checklistTab).toHaveAttribute("aria-selected", "true");

        const checkbox = screen.getByRole("checkbox");
        expect(checkbox).toHaveAttribute("aria-checked", "false");
        fireEvent.click(checkbox);
        expect(checkbox).toHaveAttribute("aria-checked", "true");
    });
});