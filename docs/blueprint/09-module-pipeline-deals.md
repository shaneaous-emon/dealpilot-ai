# 09 · Module — Sales Pipeline & Deals
Phase: 3 · Priority: P0 · Depends on: CRM (Phase 2)

## Purpose
Qualified সুযোগগুলো stage অনুযায়ী ট্র্যাক করা, value ও probability দিয়ে forecast বোঝা, এবং Won/Lost কারণসহ শেষ করা।

## Scope
- MVP: Deal CRUD, Kanban + List view, drag-and-drop stage change, stage history, Won/Lost close-out (reason/final value), weighted pipeline, deal contacts (stakeholders), requirements section, restricted commercials, next action, sales targets (user/team, monthly)।
- Later: Multiple pipelines UI (P1 — data model এখনই ready), forecasting by month (P1), stage required-field rules UI (P1), revenue intelligence (P2)।

## Default Pipeline Stages (Settings থেকে পরিবর্তনযোগ্য)
- Requirement Analysis — 20% — client-এর প্রয়োজন বিস্তারিত বোঝা
- Proposal Pending — 35% — proposal তৈরি বা internal approval চলছে
- Proposal Sent — 50% — client-কে পাঠানো হয়েছে
- Follow-up / Negotiation — 70% — commercial আলোচনা ও feedback
- Won — 100% — is_won (close date + final value বাধ্যতামূলক)
- Lost — 0% — is_lost (loss reason বাধ্যতামূলক)
> New Lead, Contacted, Discovery, Qualification অংশটুকু Lead Status-এ (Tab 08)। Qualified হলে Deal তৈরি। এতে ChatGPT-এর ৯টি stage-এর পুরো funnel থাকে, কিন্তু Lead আর Deal-এ একই stage দুবার থাকে না। চাইলে Settings থেকে Discovery/Qualification stage Deal pipeline-এও যোগ করা যাবে।

## Deal Fields
- Name, Company (required), Primary contact, Linked lead, Owner, Pipeline, Stage, Amount (BDT, Decimal), Currency, Probability % (stage default, override সম্ভব), Expected close date, Service category, Next action + date, Last activity, Status (open/won/lost), Closed at, Final amount, Loss reason (Price, Timeline, Chose competitor, No budget, No response, Requirement changed, Other + note), Notes।
- Requirements: business problem, scope, technical requirements, budget, timeline, decision criteria।
- Stakeholders: contacts + role (Decision Maker, Influencer, Technical, Finance)।
- Commercials (restricted: deals.view_commercials): approved amount, discount, internal cost/margin note।

## Screens
- /pipeline — Kanban: column-এ count + total + weighted total; card: company, deal, amount, owner, expected close, next action, "stale" badge। Filters: owner, stage, date, value range, industry, service। Drag → server save → activity।
- /deals — dense List view (mobile-friendly), sort/filter/export।
- /deals/[id] — Overview, Requirements, Stakeholders, Commercials (restricted), Activity, Tasks, Meetings, Proposals, Files, Stage history; actions: Change stage, Mark Won, Mark Lost, + Task, Write message, Create proposal।
- /settings/pipeline — stage নাম, ক্রম, default probability, won/lost flag।
- /targets — monthly target per user ও team; Owner/Manager সেট করবে।

## Business Rules
- Stage change = transaction: deals.stage_id update + deal_stage_history + activity (stage_change) + audit; ঠিক একবার (idempotent)।
- Won-এ যেতে: final_amount, closed_at বাধ্যতামূলক। Lost-এ: loss_reason বাধ্যতামূলক। Reopen শুধু Manager/Owner।
- Weighted Pipeline = Σ(amount × probability/100) শুধু open deal-এ। Tooltip-এ ব্যাখ্যা।
- Deal amount ≠ Won revenue; Proposal Sent মানেই revenue নয়।
- Stage "Proposal Sent"-এ গেলে automation: follow-up task (default ৩ দিন পরে) — Tab 14।
- Stale deal: last_activity_at > N দিন (default 10, setting)।
- Optimistic concurrency: দুজন একসঙ্গে edit করলে version conflict message।
- একাধিক currency থাকলে total-এ মেশানো হবে না (MVP-তে BDT default)।

## API & Services
- DealService: create, update, updateStage, markWon, markLost, reopen, addContact, setCommercials, list, getBoard
- PipelineService: getStages, updateStages · TargetService: set, getProgress
- /api/v1/deals · /deals/:id/stage · /deals/:id/won · /deals/:id/lost · /pipelines · /targets

## AI Touchpoints
- Deal detail: "Suggest next best action", "Draft follow-up", "Summarize deal", "Handle objection" (Sales Coach, Tab 11)।
- Probability AI ঠিক করবে না — stage default বা user input।

## Acceptance Criteria
- [ ] Kanban drag করে stage বদলালে refresh-এর পরও থাকে এবং history + activity একবারই লেখা হয়।
- [ ] Won/Lost নিয়ম enforce হয় (UI ও API দুটোতেই)।
- [ ] Stage total ও weighted total সঠিক (unit test)।
- [ ] Commercials শুধু অনুমতিপ্রাপ্তরা দেখে।
- [ ] Target set করা যায় এবং progress dashboard-এ সঠিক আসে।
- [ ] Mobile-এ list view ও stage change dropdown কাজ করে।
- [ ] Cross-tenant ও ownership test পাস।

## Claude Code Prompt — এই Module
```
Read CLAUDE.md, docs/blueprint/04-database-design.md (section C), 09-module-pipeline-deals.md
and 05-design-system-ux.md.

Implement Sales Pipeline & Deals per 09-module-pipeline-deals.md.
- Models: pipelines, pipeline_stages (seed default 6 stages with probabilities), deals,
  deal_stage_history, deal_contacts, deal_commercials, sales_targets.
- DealService with transactional updateStage/markWon/markLost/reopen; history + activity + audit
  written exactly once; won/lost required fields enforced server-side.
- /pipeline Kanban using dnd-kit with optimistic update and rollback on error; stage totals and
  weighted totals with tooltip explaining the formula; stale badge.
- /deals list view, /deals/[id] detail with tabs, /settings/pipeline, /targets.
- Commercials gated by permission deals.view_commercials.
- Wire Lead -> Deal conversion from Phase 2 to the real Deal model.
Tests: weighted pipeline math (Decimal), stage change idempotency, won/lost validation,
permission on commercials, concurrency conflict, cross-tenant denial, e2e drag-and-drop.
Run lint/typecheck/tests, update docs, give the Phase report.
```
