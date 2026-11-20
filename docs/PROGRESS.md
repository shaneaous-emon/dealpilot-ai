# DealPilot AI — Progress

_Last updated: 20 Nov 2026_

## Current phase
**Phase 0 — Discovery & Setup: code done, needs verification on Emon's PC (XAMPP).**

## Phase 0 — status
| Item | Status |
|---|---|
| Next.js 16.4 (App Router, TypeScript strict, Tailwind 4, ESLint, `src/`) | ✅ Done |
| Prisma 7.10 + MariaDB/MySQL driver adapter + `prisma.config.ts` | ✅ Done |
| Init migration (`app_meta` table) | ✅ Written — apply on PC with `npm run db:migrate` |
| `/api/health` route + status home page | ✅ Done (tested against MariaDB 10.11) |
| Env validation (`src/lib/env.ts`), `.env.example` | ✅ Done |
| BDT (Lakh/Crore) + BD phone formatters with unit tests | ✅ Done |
| Vitest + Playwright config, sample unit + e2e tests | ✅ Done |
| Worker placeholder (`npm run worker`) | ✅ Done |
| `db:backup` (XAMPP mysqldump), `db:test:reset` scripts | ✅ Done |
| Folder structure, docs, CLAUDE.md | ✅ Done |
| shadcn/ui init | ⏳ Moved to Phase 1 (registry was unreachable from the build workspace) |

## Exit gate (check on your PC)
- [ ] `npm install` succeeds
- [ ] `npm run db:migrate` applies `20261120000000_init`
- [ ] `npm run dev` → http://localhost:3000 shows "Database (MySQL): Connected"
- [ ] http://localhost:3000/api/health returns `"ok": true`
- [ ] `npm run lint`, `npm run typecheck`, `npm run test` pass
- [ ] `npx playwright install chromium` then `npm run test:e2e` passes

## Known gaps / notes
- Prisma migration engine was blocked in the build workspace, so the init migration SQL was written to match Prisma's MySQL output and verified by applying it directly. If `prisma migrate dev` reports drift on a fresh DB, accept the reset (the DB is empty).

## Next
**Phase 1 — Foundation**: Better Auth, workspace, members, invitations, roles/permissions, org context, app shell, design tokens + shadcn/ui, audit log. Spec: `docs/blueprint/06-module-auth-workspace.md`.
Open questions to answer first: Q1 (BD visibility), Q2 (email verification) in `docs/blueprint/18-decisions-open-questions.md`.
