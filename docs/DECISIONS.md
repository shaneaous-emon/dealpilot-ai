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
Decision: `C:\projects\dealpilot-ai` (matches blueprint Tab 03).
Reason: Workspace created at `C:\projects\dealpilot-ai`.
Approved by: Emon

## D-005 — Early-Phase Product Defaults (Q1, Q2, Phase 2–7)
Date: 20 Nov 2026
Decision:
- Q1 (BD Visibility): BD Executives see only own/assigned leads by default; Owner/Manager see all. Configurable per organization in Workspace Settings.
- Q2 (Email Verification): Not required in MVP since signup is invitation-only; can be enabled in production.
- Phase 2–7 Defaults: Keep blueprint defaults (10 service options, 6 deal pipeline stages, Won Value + Meetings + Proposals targets, `DC-PRP-2026-001` proposal numbering, 0% default VAT configurable in Settings).
- Local env file: Use `.env` (gitignored) so both Next.js and Prisma 7 (`prisma.config.ts`) load the same file seamlessly.
Reason: Confirmed by Emon during Master Prompt approval before Phase 0 verification.
Approved by: Emon
