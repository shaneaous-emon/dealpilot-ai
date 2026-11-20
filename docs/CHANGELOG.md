# Changelog

## [0.1.0] — 2026-11-20 — Phase 1: Foundation (Auth, Workspace, Roles & App Shell)
### Added
- Design tokens (`#171717` minimal corporate palette, semantic status colors), `Inter` + `Noto Sans Bengali` fonts, and reusable UI/shared components (`Button`, `Input`, `Label`, `Select`, `Card`, `Dialog`, `Table`, `Skeleton`, `PageHeader`, `EmptyState`, `StatusChip`, `PermissionDenied`, `ConfirmDialog`).
- Prisma schema & migration `20261120125236_phase1_auth_workspace_rbac`: Better Auth tables (`user`, `session`, `account`, `verification`) and tenancy/RBAC tables (`organizations`, `roles`, `permissions`, `role_permissions`, `organization_members`, `invitations`, `user_preferences`, `audit_logs`).
- Seed script (`prisma/seed.ts`) with 31 permissions, 5 preset roles (`owner`, `sales_manager`, `bd_executive`, `presales`, `viewer`), workspace `Dcastalia Limited`, and initial Owner user.
- Better Auth 1.7 server & client integration with invitation-only signup (`disableSignUp: true`), deactivated member session blocking, and rate limiting on login/reset/invite.
- Server-side `getOrgContext()`, `requireOrgContext()`, `requirePermission()`, `canAccessRecord()`, append-only `writeAuditLog()`, and Next.js 16 `src/proxy.ts`.
- Auth screens: `/login`, `/reset-password` (with dev-only copyable link), `/invite/[token]` (single-use SHA-256 hashed tokens, 7-day expiry).
- Responsive App Shell (collapsible desktop sidebar, top bar, mobile bottom navigation) and pages: `/dashboard`, `/setup`, `/settings/workspace`, `/settings/members`, `/settings/audit`.
- Mobile-ready REST endpoints: `/api/v1/me`, `/api/v1/workspace`, `/api/v1/members`, `/api/v1/members/[id]`, `/api/v1/invitations`, `/api/v1/invitations/[id]`.
- Tests: unit tests (`permissions.test.ts`, `auth-tokens.test.ts`), real-MySQL cross-tenant integration tests (`workspace-tenant-isolation.test.ts`), and desktop+mobile Playwright E2E tests (`auth-workspace.spec.ts`).

## [0.0.1] — 2026-11-20 — Phase 0: Setup
### Added
- Next.js 16.4 project (App Router, TypeScript strict, Tailwind 4, ESLint).
- Prisma 7.10 with MySQL/MariaDB driver adapter, `prisma.config.ts`, init migration (`app_meta`).
- `/api/health` endpoint and status home page showing database connectivity.
- Server env validation with Zod; `.env.example`.
- BDT Lakh/Crore and Bangladesh phone formatters with unit tests.
- Vitest + Playwright (desktop + mobile) setup with sample tests.
- Worker placeholder, `db:backup` and `db:test:reset` scripts.
- Docs: blueprint (00–18), CLAUDE.md, DECISIONS, PROGRESS.
