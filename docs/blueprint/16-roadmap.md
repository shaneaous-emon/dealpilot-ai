# 16 · Roadmap — Phases, Sprints & Exit Gates
> নিয়ম: একবারে পুরো অ্যাপ নয়। এক Phase → test → review → git commit → তারপর পরের Phase। Exit gate পাস না করলে পরের Phase শুরু হবে না।

## Phase Overview
- Phase 0 — Discovery & Setup: repo, CLAUDE.md, docs, Next.js + Prisma + MySQL connection, lint/test tooling, CI script। Exit: app লোকালে চলে, DB connected, test pipeline চলে।
- Phase 1 — Foundation: Better Auth, workspace, members, invitations, roles/permissions, org context, app shell, design tokens, audit log। Exit: login + invite + cross-tenant test পাস; design approved।
- Phase 2 — CRM: companies, contacts, leads, duplicate check, search, saved filters, import/export, lead conversion service। Exit: তোমার Google Sheet import সফল; CRUD + duplicate + isolation test পাস।
- Phase 3 — Sales: pipelines, stages, deals, Kanban/List, stage history, won/lost, commercials, targets। Exit: deal lifecycle + weighted math test পাস।
- Phase 4 — Daily Operations: tasks, follow-ups, activities, timeline, meetings, notifications, worker, My Day dashboard। Exit: পুরো দিনের BD workflow কাজ করে।
- ★ Milestone: এখান থেকে তুমি প্রতিদিন DealPilot ব্যবহার শুরু করবে (Google Sheet-এর বদলে)।
- Phase 5 — AI Foundation: provider adapter, router, prompt registry, schemas, usage/limits, SSRF-safe fetcher, AI settings। Exit: safe, testable AI draft flow।
- Phase 6 — AI Modules: Communication Studio, Company Research, Follow-up suggestions, Daily Brief (+P1: Website Analyzer, Conversation-to-CRM, Meeting prep/summary, Sales Coach, Knowledge Base)। Exit: sources + approval flow পাস, golden tests পাস।
- Phase 7 — Proposals: templates, editor, AI narrative, pricing, approval, versions, PDF। Exit: approved commercial PDF verified।
- Phase 8 — Analytics & Automation: full dashboards, KPIs, reports, automation rules। Exit: KPI definitions ও job reliability test পাস।
- Phase 9 — Hardening & Release: security review, responsive QA, performance, PWA (manifest, install, offline notice), backups, production deploy। Exit: Release checklist (Tab 15) সম্পূর্ণ।
- Phase 10+ — Post-MVP: Gmail, Calendar, WhatsApp Business API, Meta Lead Ads, transcription, lead scoring, multi-pipeline UI, SaaS billing।

## Realistic Timeline (একা, অফিসের কাজের পাশাপাশি)
- ChatGPT বলেছিল ৬ সপ্তাহ (প্রতি sprint ১ সপ্তাহ) — এটা আশাবাদী। Claude Pro plan-এর usage limit ও তোমার দৈনিক BD কাজ বিবেচনায় বাস্তবসম্মত অনুমান:
- Phase 0–1: ১–১.৫ সপ্তাহ
- Phase 2: ১–১.৫ সপ্তাহ
- Phase 3: ১ সপ্তাহ
- Phase 4: ১–১.৫ সপ্তাহ → এখানে (~৫ সপ্তাহে) usable personal CRM
- Phase 5–6: ২ সপ্তাহ
- Phase 7: ১–১.৫ সপ্তাহ
- Phase 8: ১ সপ্তাহ
- Phase 9: ১ সপ্তাহ
- মোট: প্রায় ৯–১২ সপ্তাহ MVP release পর্যন্ত। এটা planning estimate; integration ও testing অনুযায়ী বাড়তে পারে।

## প্রতিটি Phase-এর ভেতরে কাজের ধারা (Sprint Loop)
- 1. নতুন Claude Code session (/clear) → Phase prompt দাও (Tab 17)।
- 2. Claude Code প্রথমে Plan দেবে (Plan Mode) → তুমি পড়ে approve বা পরিবর্তন বলবে।
- 3. Claude Code ছোট ছোট vertical slice বানাবে (DB → service → API → UI → test)।
- 4. প্রতিটি slice শেষে git commit।
- 5. Phase শেষে Phase Report (template নিচে) + তুমি browser-এ নিজে manual test।
- 6. Review Prompt দিয়ে self-audit করাও; bug থাকলে Fix Prompt।
- 7. Exit gate পাস → git tag (v0.1-phase1 ইত্যাদি) → PROGRESS.md আপডেট → পরের Phase।

## Phase Report Template (Claude Code প্রতিবার দেবে)
```
Phase/Sprint:
Implemented (features):
Database migrations:
Pages/components:
API routes/services:
Permissions checked:
Tests run (command + result counts):
Lint / typecheck / build result:
Manual test steps for Emon:
Known limitations / gaps:
Security review notes:
Docs updated:
Decisions needing approval:
Next phase:
```

## Change Control
- Framework, database, auth, hosting, pipeline rule বা integration behavior বদলালে docs/DECISIONS.md-এ লিখতে হবে: তারিখ, সিদ্ধান্ত, কারণ, বিকল্প, migration impact, security impact, approval।
- Claude Code কোনো বড় architecture পরিবর্তন নিঃশব্দে করবে না — আগে জিজ্ঞেস করবে।
