# Changelog

## [1.0.0] — 2026-11-20 — MVP Release (Phases 3–9)
### Added
- **Phase 3 (Sales Pipeline & Deals):** `Pipeline`, `PipelineStage`, `Deal`, `DealStageHistory`, `DealContact`, `DealCommercial`, `SalesTarget` models & migrations; atomic Lead→Deal conversion; `@dnd-kit/core` Kanban board (`/pipeline`) with optimistic stage moves, rollback on error, Decimal weighted pipeline totals, stale badges; `/deals`, `/deals/[id]` (requirements, restricted commercials gated by `deals.view_commercials`, stage history), `/settings/pipeline`, `/targets`, and `/api/v1/{deals,pipelines,targets}`.
- **Phase 4 (Daily Operations & My Day):** `Task`, `Activity`, `Meeting`, `Notification`, `Job` models; `TaskService` with 1-click Complete, "Complete & create next follow-up", quick +1d/+3d reschedule, and automatic `nextFollowUpAt` sync; reusable `<ActivityTimeline />` across Company, Lead, and Deal detail pages; `/tasks`, `/meetings`, Notification bell, upgraded My Day `/dashboard`, and idempotent background worker (`src/lib/jobs/worker-cycle.ts` + `src/worker/index.ts`).
- **Phases 5 & 6 (AI Engine & AI Studio):** SSRF-protected HTML fetcher (`src/lib/fetcher/ssrf-guard.ts`, `safe-fetch.ts`) blocking private/loopback/link-local/metadata IPs & redirects; `@google/genai` provider adapter + deterministic fallback; Sensitive Data Guard; `<UNTRUSTED_EXTERNAL_CONTENT>` prompt-injection delimiters; per-user daily quota & `ai_usage_logs`; `/ai` (Communication Studio, Company Research with cited sources, Sales Coach), `/settings/ai`, `/settings/knowledge`.
- **Phase 7 (Proposals & PDF):** Decimal line-item subtotal/discount/VAT/milestone math; version increment on post-approval edits; `proposals.approve` server guard; mark-sent +3d follow-up task; A4 HTML & Playwright headless PDF export (`/api/v1/proposals/[id]/pdf`) with `Noto Sans Bengali` and `DRAFT — NOT APPROVED` watermark prior to approval; `/proposals`, `/proposals/[id]`.
- **Phase 8 (Analytics & Automations):** Single `MetricsService` powering both `/dashboard` and `/analytics` (15 KPI definitions, Recharts charts, `"How calculated"` tooltips, CSV export, printable reports); configurable automation rules at `/settings/automations` + lead-created first-touch trigger.
- **Phase 9 (Hardening & PWA):** `src/app/manifest.ts`, online/offline indicator in `AppShell`, `ecosystem.config.cjs` for PM2, `docs/DEPLOYMENT.md`, comprehensive unit/integration/E2E tests.

## [0.2.0] — 2026-11-20 — Phase 2: CRM
### Added
- `Industry`, `LeadSource`, `ServiceOption`, `Tag`, `EntityTag`, `Company`, `Contact`, `Lead`, `ImportBatch` models & seed data.
- `/leads`, `/leads/[id]`, `/companies`, `/companies/[id]`, `/contacts`, `/contacts/[id]`, `/import`, `Ctrl+K` Global Search, Quick Create Lead with live duplicate detection, `+880` phone normalization, CSV formula-injection-safe export.

## [0.1.0] — 2026-11-20 — Phase 1: Foundation
### Added
- Better Auth 1.7, RBAC (5 preset roles, 31 permissions), single-use SHA-256 invitations, append-only audit log, responsive App Shell.

## [0.0.1] — 2026-11-20 — Phase 0: Setup
### Added
- Next.js 16.4, Prisma 7.10 + MySQL/MariaDB driver adapter, `/api/health`, Vitest + Playwright tooling.
