# Changelog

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
