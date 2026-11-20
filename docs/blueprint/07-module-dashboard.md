# 07 · Module — Dashboard & My Day
Phase: 4 (basic My Day) → 8 (full dashboard + AI brief) · Priority: P0 · Depends on: CRM, Deals, Tasks

## Purpose
App খুললেই তিনটি প্রশ্নের উত্তর: (১) আজ আমার কী মনোযোগ দরকার? (২) আমার pipeline-এ কী হচ্ছে? (৩) এখন পরের কাজ কী? এটাই Central Command Center।

## Scope
- MVP: Summary cards, My Day list, Pipeline snapshot, Recent activity, Quick actions, Date/owner filter, Target progress, AI Daily Brief (Phase 6 এর পর যুক্ত হবে)।
- Later: Customizable widgets (P1), Team leaderboard (P1), Management dashboard export (P1), Push notification digest (P2)।

## Sections
- A. Summary Cards: Open Leads · Active Deals · Pipeline Value · Weighted Pipeline · Follow-ups Due Today · Overdue Tasks · Proposals Awaiting Response · Won This Month (value)।
- B. My Day: আজকের due task (time অনুযায়ী) · overdue (লাল) · আজকের meeting · next follow-up lead · "No next action" থাকা lead/deal (সতর্কতা)।
- C. Pipeline Snapshot: stage অনুযায়ী deal count ও value (horizontal bar), expected closing this month।
- D. Target Progress: মাসিক target vs won value, বাকি কত, আর কত deal দরকার (deterministic হিসাব, AI নয়)।
- E. Stale Deals: X দিন (default 10) কোনো activity নেই এমন open deal।
- F. Recent Activity: সর্বশেষ call, email, meeting, note, stage change।
- G. AI Daily Brief: সকালে generate হওয়া ৪–৬ লাইনের summary, প্রতিটি point-এ record link (Tab 11)।
- H. Quick Actions: + Lead · Log Activity · + Task · Start Research · Write Message।
- Role view: BD = নিজের data · Manager/Owner = Team toggle + member filter · Viewer = read-only team view।

## Data
- leads, deals, pipeline_stages, tasks, meetings, activities, proposals, sales_targets, ai_generations (daily_brief)।

## Business Rules
- সব metric Tab 13-এর KPI definition অনুযায়ী; একই definition analytics page-এও ব্যবহার হবে (একটাই metrics service)।
- Pipeline Value, Weighted Pipeline ও Won Revenue কখনো মেশানো হবে না।
- Overdue = status open/in_progress এবং due_at < এখন (workspace timezone)।
- Dashboard query দ্রুত হতে হবে: aggregate query + index; প্রয়োজনে ৬০ সেকেন্ড cache।
- প্রতিটি card click করলে filtered list-এ যাবে (যেমন Overdue → Tasks?filter=overdue)।

## API & Services
- MetricsService.getOverview(ctx, { period, ownerId? }) · getMyDay(ctx, date) · getPipelineSnapshot(ctx) · getTargetProgress(ctx, period) · getStaleDeals(ctx, days)
- /api/v1/analytics/overview · /api/v1/dashboard/my-day

## AI Touchpoints
- AI Daily Brief (task key daily_brief) — worker সকাল ৮:৩০ (Asia/Dhaka) চালাবে, অথবা user "Generate brief" চাপলে।
- Input: শুধু ওই user-এর authorized data-র summary (counts, overdue list, stale deals, today's meetings) — কাঁচা সব data নয়।
- Output: priority-sorted bullet + record link; সংখ্যা AI নিজে হিসাব করবে না, service থেকে দেওয়া সংখ্যা ব্যবহার করবে।

## Acceptance Criteria
- [ ] Dashboard-এর প্রতিটি সংখ্যা database query-র সঙ্গে মেলে (test সহ)।
- [ ] Overdue ও today task সঠিক timezone অনুযায়ী আসে।
- [ ] BD Executive শুধু নিজের data দেখে; Manager team toggle দেখে।
- [ ] প্রতিটি card click → সঠিক filtered list।
- [ ] Mobile-এ cards এক কলামে, My Day সবার আগে।
- [ ] Data না থাকলে helpful empty state।
- [ ] AI provider বন্ধ থাকলেও dashboard পুরো কাজ করে (brief অংশে শুধু message)।

## Claude Code Prompt — এই Module
```
Read CLAUDE.md, docs/blueprint/07-module-dashboard.md, 13-module-analytics.md (KPI definitions)
and 05-design-system-ux.md.

Implement the Dashboard / My Day module per 07-module-dashboard.md.
- Create a single MetricsService in src/modules/analytics used by both dashboard and analytics pages.
- Every KPI must follow the definitions in 13-module-analytics.md and be computed from real DB records.
- Sections: summary cards, My Day, pipeline snapshot, target progress, stale deals,
  recent activity, quick actions, role-based team toggle. Leave a clearly-labelled slot for the
  AI Daily Brief (wire it after the AI phase) — no fake content.
- Every card links to the correctly filtered list page.
- Timezone-correct "today" and "overdue" (workspace timezone, default Asia/Dhaka).
Tests: unit tests for each metric with fixture data (including timezone edge cases at midnight),
permission test (BD sees only own data), e2e smoke on desktop + mobile viewport.
Run lint/typecheck/tests, update PROGRESS.md, give the Phase report.
```
