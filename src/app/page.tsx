import { TriadPlanClient } from "@/components/TriadPlanClient";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="no-print mb-8 border-b border-zinc-200 pb-6 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-block rounded-full bg-zinc-900 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white dark:bg-zinc-100 dark:text-zinc-900">
                Multi-Agent Command Center
              </span>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-4xl">
                TriadPlan
              </h1>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Mastermind, Workhorse, and Devil&apos;s Advocate collaborate in a live critique-and-revision loop.
              </p>
            </div>
          </div>
        </header>

        <TriadPlanClient />
      </div>
    </main>
  );
}
