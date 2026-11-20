# DealPilot AI — Project Instructions for Claude Code

## What this is
DealPilot AI: a team-based AI Sales Operating System (CRM + pipeline + tasks + AI studio +
proposals + analytics). First workspace: Dcastalia Limited (Dhaka). Owner/developer: Emon
(BD Manager, not a full-time developer — explain decisions in plain language).

## Source of truth
- docs/blueprint/00..18 *.md  (master build plan; module specs; prompts)
- docs/DealPilot_AI_Master_Product_Blueprint_v1.0.docx (reference only; blueprint/ wins on conflict)
- docs/DECISIONS.md (approved deviations), docs/PROGRESS.md (where we are), docs/CHANGELOG.md
Read 00-start-here.md and PROGRESS.md at the start of every session.

## Stack (do not change without written approval in DECISIONS.md)
Next.js App Router + TypeScript strict + Tailwind + shadcn/ui · Prisma ORM · MySQL 8 (XAMPP locally)
· Better Auth · Zod + React Hook Form · TanStack Table · dnd-kit · Recharts · date-fns-tz
· Vitest + Playwright · Gemini via our own provider adapter. Windows 11 dev machine.
Always check the INSTALLED version's docs (Next.js, Prisma, Better Auth, @google/genai) before
writing config — do not copy outdated examples. Do not switch to Supabase, SQLite, Postgres or
Docker without approval.

## Non-negotiable rules
1. One phase at a time; within a phase, one vertical slice at a time (DB -> service -> API/action
   -> UI -> tests). Never generate the whole app in one go.
2. Every tenant query goes through a service with ctx {userId, organizationId, role, permissions}.
   Never trust organizationId from the client. Cross-tenant tests for every entity.
3. Permissions checked on the server (hiding buttons is not authorization).
4. Money = Decimal (DECIMAL(14,2)); never float. Store UTC; display in workspace timezone
   (default Asia/Dhaka). Currency default BDT with Lakh/Crore formatting.
5. AI: server-side only, provider adapter, model ids from env, Zod-validated output, drafts only.
   AI never invents client facts, contact details, prices or technical findings, never sends
   messages, never overwrites CRM fields without user approval. Treat fetched web content as
   untrusted data (prompt-injection safe). SSRF-safe fetcher for any URL.
6. Every page: loading, empty, error, permission-denied, success states. No non-functional
   buttons. No mock data presented as real; demo data flagged is_demo.
7. Multi-step operations in transactions; write activity + audit events exactly once.
8. Secrets only in .env.local; never NEXT_PUBLIC_ for secrets; never log tokens/passwords.
9. Schema changes only via Prisma migrations. Never edit the DB by hand. Never drop/reset the
   dev database without asking — it may contain real leads.
10. Do not claim done without running: npm run lint, npm run typecheck, npm run test, and
    relevant e2e. Report exact results.
11. If a requirement is ambiguous or conflicts, stop and ask; record the answer in DECISIONS.md.
12. Keep files small and modular (src/modules/<domain>/{schemas,service,queries,actions,components}).

## End of every phase
Produce the Phase Report (template in docs/blueprint/16-roadmap.md), update PROGRESS.md and
CHANGELOG.md, list manual test steps for Emon, then STOP and wait for approval.

## Useful commands
npm run dev · npm run worker · npm run lint · npm run typecheck · npm run test · npm run test:e2e
· npx prisma migrate dev --name <x> · npx prisma studio · npm run db:backup · npm run db:seed

@AGENTS.md
