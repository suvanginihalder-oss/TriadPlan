# TriadPlan — AI Multi-Agent Event Planner

TriadPlan orchestrates three distinct AI agents (**Mastermind**, **Workhorse**, and **Devil's Advocate**) in a visible critique-and-revision loop streamed over Server-Sent Events (SSE) to produce a verified **Schedule**, **Budget Split**, and **Actionable Checklist**.

## Local Development

1. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` (or set `MOCK_MODE=true` to test deterministically without API quota):
   ```bash
   cp .env.example .env.local
   ```
2. Install dependencies and start the dev server:
   ```bash
   npm install
   npm run dev
   ```
3. Open [http://localhost:3000](http://localhost:3000).

## Verification

- `npm run lint` — ESLint check
- `npx tsc --noEmit` — TypeScript strict check
- `npm test` — Vitest unit tests for `validator.ts` and `orchestrator.ts`
- `npm run build` — Production build

## Deployment

### Vercel
1. Push to GitHub and import into Vercel.
2. Add `GEMINI_API_KEY` in Vercel Environment Variables.
3. Note: `/api/plan` sets `export const maxDuration = 120;` for SSE streaming.

### Google Cloud Run (Recommended for long-running SSE)
```bash
gcloud run deploy triadplan --source . --port 8080 --set-env-vars GEMINI_API_KEY=your_key
```
