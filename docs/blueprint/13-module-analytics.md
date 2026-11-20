# 13 · Module — Analytics & KPIs
Phase: 8 · Priority: P0 (core KPIs) / P1 (team comparison, forecast) · Depends on: সব core module

## Purpose
সুন্দর কিন্তু বিভ্রান্তিকর সংখ্যা নয় — পরিষ্কার definition সহ personal, team ও management performance।

## Scope
- MVP: Personal dashboard, Team dashboard (Manager/Owner), Management view (Viewer), period filter (this week, this month, last month, quarter, custom), owner/industry/pipeline/source filter, CSV export, Weekly & Monthly sales report (printable)।
- Later: Forecast by expected close month (P1), Sales cycle trends (P1), Custom report builder (P2), Scheduled email reports (P1)।

## KPI Definitions (একমাত্র উৎস — MetricsService)
- New Leads — নির্বাচিত সময়ে তৈরি lead সংখ্যা (deleted/demo বাদে)।
- Open Leads — converted, disqualified বা archived নয় এমন lead।
- Active Deals — Won/Lost নয় এমন deal।
- Pipeline Value — open deal-এর amount যোগফল।
- Weighted Pipeline — Σ(amount × probability/100), শুধু open deal; probability basis দেখাবে।
- Won Value — নির্বাচিত সময়ে closed_at থাকা won deal-এর final_amount যোগফল।
- Win Rate — Won ÷ (Won + Lost), নির্বাচিত সময়ে close হওয়া deal।
- Lead-to-Deal Conversion — converted lead ÷ ওই সময়ে তৈরি eligible lead (cohort method; label দেখাবে)।
- Proposal Conversion — Won deal ÷ proposal sent deal, একই cohort।
- Overdue Tasks — open task, due_at < এখন (workspace timezone)।
- Follow-up Completion Rate — সময়মতো completed follow-up ÷ due follow-up (সময়কালে)।
- Activities — type অনুযায়ী count (calls, meetings, emails, WhatsApp)।
- Average Sales Cycle — deal created থেকে closed_at পর্যন্ত গড় দিন (Won only; start date স্পষ্ট লেখা)।
- Target Attainment — Won value ÷ target amount (একই currency ও period)।
- Stale Deals — N দিন activity নেই এমন open deal।
> ভিন্ন currency-র amount কখনো যোগ হবে না। MVP-তে workspace default currency BDT।

## Dashboards
- Personal: My leads (new/open), my follow-ups (due/overdue/completion %), my meetings, my proposals, my pipeline + weighted, my won value vs target, activity trend chart।
- Team: Team pipeline by stage, leads by executive, deals by stage, won vs lost (with loss reasons), proposal conversion, activity comparison table, target attainment per member।
- Management: Monthly & quarterly won value vs target, pipeline forecast (expected close month), sales cycle, industry-wise opportunity, source-wise lead quality।

## Reports
- Weekly Sales Report: new leads, meetings, proposals sent, won/lost, pipeline change, next week priorities (AI summary optional, numbers deterministic)।
- Monthly Sales Report: একই সঙ্গে target vs achievement, top deals, loss reasons।
- Export: CSV + printable page (PDF পরে)।

## Charts (Recharts)
- Bar: pipeline by stage · Line: weekly activity/won trend · Donut শুধু যেখানে অংশ বোঝানো জরুরি (loss reasons) · Table: team comparison।
- প্রতিটি chart-এর নিচে ছোট "How calculated" টুলটিপ।

## Acceptance Criteria
- [ ] প্রতিটি KPI-র unit test fixture data দিয়ে (সীমার ক্ষেত্রসহ)।
- [ ] Dashboard ও Analytics-এর একই KPI একই সংখ্যা দেখায়।
- [ ] BD শুধু personal; Manager team; Viewer read-only।
- [ ] Filter পরিবর্তনে সংখ্যা সঠিক।
- [ ] Weekly/Monthly report printable ও CSV export হয়।
- [ ] বড় data-তে (১০,০০০ lead fixture) analytics ২ সেকেন্ডের মধ্যে।

## Claude Code Prompt — এই Module
```
Read CLAUDE.md, docs/blueprint/13-module-analytics.md and 07-module-dashboard.md.

Implement Analytics per 13-module-analytics.md using the existing MetricsService
(extend it; do not duplicate KPI logic anywhere).
- Every KPI exactly as defined; add a "How calculated" tooltip with the definition text.
- Personal, Team (permission analytics.team) and Management views; period/owner/industry/
  pipeline/source filters; CSV export; printable Weekly and Monthly report pages.
- Recharts charts with accessible labels; mobile layout stacks charts.
- Add DB indexes needed for these queries and verify with EXPLAIN on a 10k-lead fixture.
Tests: one unit test per KPI (including empty, timezone, multi-owner cases), parity test
dashboard vs analytics, permission tests, performance check script.
Run lint/typecheck/tests, update docs, give the Phase report.
```
