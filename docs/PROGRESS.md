# DealPilot AI — Progress

_Last updated: 20 Nov 2026_

## Current phase
**All MVP Phases (0 → 9): ✅ Complete & Verified (`v1.0.0`).**

## Phase Summary
| Phase | Name | Status | Tag |
|---|---|---|---|
| Phase 0 | Discovery & Setup | ✅ Complete & verified (XAMPP MariaDB 10.11) | `v0.0.0` |
| Phase 1 | Foundation (Auth, Workspace, RBAC, Shell) | ✅ Complete & verified | `v0.1.0` |
| Phase 2 | CRM (Companies, Contacts, Leads, Import/Export) | ✅ Complete & verified | `v0.2.0` |
| Phase 3 | Sales Pipeline & Deals (Kanban, Lead→Deal, Targets) | ✅ Complete & verified | `v1.0.0` |
| Phase 4 | Daily Operations & My Day (Tasks, Meetings, Timeline, Worker) | ✅ Complete & verified | `v1.0.0` |
| Phase 5 | AI Foundation (SSRF Guard, Provider Adapter, Quotas, Settings) | ✅ Complete & verified | `v1.0.0` |
| Phase 6 | AI Studio Modules (Communication, Research, Sales Coach, KB) | ✅ Complete & verified | `v1.0.0` |
| Phase 7 | Proposals & Bangla-Safe A4 PDF (Line Items, Approvals, Versions) | ✅ Complete & verified | `v1.0.0` |
| Phase 8 | Analytics, KPIs & Automations (`MetricsService`, Recharts, Rules) | ✅ Complete & verified | `v1.0.0` |
| Phase 9 | Hardening, PWA, PM2 & Production Deployment Docs | ✅ Complete & verified | `v1.0.0` |

## Notes
- Run `npm run dev` for the web app (`http://localhost:3000`) and `npm run worker` in a second terminal for background reminders/overdue/stale-deal scans.
- Set `GEMINI_API_KEY` (and model IDs `AI_MODEL_FAST`, `AI_MODEL_DEFAULT`, `AI_MODEL_REASONING`) in `.env` for live Gemini responses; without a key, safe deterministic template drafts are returned for evaluation.
- See `docs/DEPLOYMENT.md` for Ubuntu VPS deployment, PM2, HTTPS, and automated backup setup.
