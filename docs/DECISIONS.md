# Architecture Decision Log

## D-001 — Database: MySQL 8 (XAMPP) + Prisma, not Supabase
Date: 20 Nov 2026
Decision: Use MySQL/MariaDB (XAMPP locally) with Prisma ORM as in the final Master Blueprint docx.
Reason: Final blueprint and requested local environment. Supabase RLS is therefore not available; tenant isolation is enforced in the service layer with automated cross-tenant tests.
Alternatives considered: Supabase + Vercel (earlier ChatGPT discussion).
Impact: All tenant queries must go through services with `ctx.organizationId`.
Approved by: Emon (via blueprint)

## D-002 — Auth: Better Auth
Date: 20 Nov 2026
Decision: Better Auth (email + password) with our own organizations/roles/permissions tables.
Reason: Auth.js maintainers now recommend Better Auth for new projects; fits Next.js 16.
Impact: Phase 1.
Approved by: Emon (via build plan)

## D-003 — Prisma 7 with MariaDB driver adapter
Date: 20 Nov 2026
Decision: Prisma 7.10 (`prisma-client` generator, output `src/generated/prisma`), `prisma.config.ts`, `@prisma/adapter-mariadb` at runtime.
Reason: Prisma 7 requires a driver adapter; the MariaDB adapter works with both MySQL 8 and XAMPP's MariaDB.
Impact: Generated client is gitignored and regenerated on `npm install` (postinstall).
Approved by: Claude (Phase 0) — confirm

## D-004 — Project location
Date: 20 Nov 2026
Decision: `C:\dev\dealpilot-ai` (same parent as other projects) instead of `C:\projects\dealpilot-ai` from the build plan.
Reason: `C:\dev` already exists on Emon's PC.
Approved by: Emon — confirm
