# DealPilot AI — Progress

_Last updated: 20 Nov 2026_

## Current phase
**Phase 0 — Discovery & Setup: ✅ Complete & Verified on PC (XAMPP MariaDB 10.11). Ready for Phase 1.**

## Phase 0 — status
| Item | Status |
|---|---|
| Next.js 16.4 (App Router, TypeScript strict, Tailwind 4, ESLint, `src/`) | ✅ Done |
| Prisma 7.10 + MariaDB/MySQL driver adapter + `prisma.config.ts` | ✅ Done |
| Init migration (`app_meta` table) | ✅ Applied on `dealpilot_ai` & `dealpilot_ai_test` |
| `/api/health` route + status home page | ✅ Verified (200 OK, MariaDB 10.11) |
| Env validation (`src/lib/env.ts`), `.env.example`, local `.env` | ✅ Done |
| BDT (Lakh/Crore) + BD phone formatters with unit tests | ✅ Done (7/7 passing) |
| Vitest + Playwright config, sample unit + e2e tests | ✅ Verified (desktop + mobile 4/4 passing) |
| Worker placeholder (`npm run worker`) | ✅ Done |
| `db:backup` (XAMPP mysqldump), `db:test:reset` scripts | ✅ `db:backup` verified |
| Folder structure, docs, CLAUDE.md | ✅ Done |
| shadcn/ui init | ⏳ Scheduled as first slice of Phase 1 |

## Exit gate (verified on PC)
- [x] `npm install` succeeds (Prisma Client 7.10.1 generated)
- [x] `npx prisma migrate deploy` applies `20261120000000_init` to `dealpilot_ai` & `dealpilot_ai_test`
- [x] `npm run db:seed` succeeds
- [x] `npm run db:backup` writes timestamped `.sql` to `backups/`
- [x] `npm run build` succeeds
- [x] `/` shows "Database (MySQL): Connected" and `/api/health` returns `"ok": true`
- [x] `npm run lint`, `npm run typecheck`, `npm run test` (7/7) pass
- [x] `PW_CHANNEL=chrome npm run test:e2e` (4/4 desktop + mobile) passes

## Known gaps / notes
- `shadcn/ui` will be initialized at the start of Phase 1 along with design tokens from `05-design-system-ux.md`.
- `npm run db:test:reset` runs `prisma migrate reset --force`, which is intended for human terminal runs; automated integration tests will use `prisma migrate deploy` + targeted table cleanup on `dealpilot_ai_test`.

## Next
**Phase 1 — Foundation**: Better Auth, workspace, members, invitations, roles/permissions, org context, app shell, design tokens + shadcn/ui, audit log. Spec: `docs/blueprint/06-module-auth-workspace.md` & `docs/blueprint/05-design-system-ux.md`.
Open questions Q1 & Q2 answered and recorded in `docs/DECISIONS.md` (D-005).
