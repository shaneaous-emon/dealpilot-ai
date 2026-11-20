# 14 · Module — Automation, Notifications & Integrations
Phase: 4 (basic jobs) · 8 (automation rules) · Post-MVP (external integrations) · Priority: P0 automation / P1–P2 integrations

## Purpose
পুনরাবৃত্তিমূলক কাজ স্বয়ংক্রিয় করা এবং পরে Gmail, Calendar, WhatsApp ইত্যাদির সঙ্গে নিরাপদে যুক্ত হওয়া — কিন্তু integration না থাকলেও core CRM পুরো কাজ করবে।

## Part A — Automation Rules (MVP, Phase 8)
- Lead created → owner assign (rule: manual / round-robin / by industry) → "First touch" task (due ২৪ ঘণ্টা) → notify owner।
- Lead status = Contacted, কিন্তু next follow-up নেই → reminder notification।
- Deal stage → Proposal Sent → follow-up task (+3 দিন) → due দিনে contextual follow-up draft প্রস্তাব।
- Deal inactive N দিন → owner notify + follow-up recommendation।
- Task overdue > 24h → manager-কে optional notify।
- Proposal submitted → approver notify; approved → creator notify।
- Daily 08:30 → AI Daily Brief প্রতিটি BD-এর জন্য।
- Weekly (রবিবার সকাল) → Weekly report ready notification।
- Settings → Automations: প্রতিটি rule on/off ও দিন/সময় configurable (MVP-তে fixed rule set, visual builder P2)।
- সব automation worker-এ চলে — browser খোলা না থাকলেও।

## Part B — Notification Channels
- MVP: In-app (bell)।
- P1: Email notification (SMTP), Web push (PWA, permission নিয়ে)।
- P2: Slack/Teams bot।

## Part C — External Integrations (Post-MVP)
- Google Gemini — P0 — AI (Tab 11)।
- CSV/XLSX Import-Export — P0 — Tab 08।
- PageSpeed Insights API — P1 — Website analyzer।
- Gmail (OAuth) — P1 — email thread context, draft তৈরি, user confirm করলে send; restricted scope হলে Google verification লাগতে পারে → শুরুতে least scope।
- Google Calendar (OAuth) — P1 — meeting create/sync, timezone handling।
- WhatsApp Business Platform (Meta Cloud API বা অনুমোদিত BSP) — P2 — opt-in, approved template, service window নিয়ম; ব্যক্তিগত WhatsApp Web automation কখনো নয়। MVP-তে copy-ready draft + manual log।
- Meta Lead Ads (Facebook/Instagram) — P2 — webhook → signature verify → field map → dedupe → lead create → assign → notify (Meta app review লাগবে)।
- Fireflies / Meet / Zoom transcription — P2 — consent সহ।
- Google Drive — P2 — approved document import।
- Slack/Teams — P2 — internal notification।
- Apollo/Hunter enrichment — P2 — API key ও terms যাচাই করে।
- Payment provider — P2 — শুধু SaaS commercialization অনুমোদিত হলে।

## Integration Framework (P1-এ তৈরি, যাতে পরে সহজে যোগ করা যায়)
- প্রতিটি provider-এর adapter + capability flags।
- integration_connections: encrypted access/refresh token (APP_ENCRYPTION_KEY, AES-256-GCM), scopes, expiry, status, connected_by।
- Token refresh, revoke, reconnect; browser-এ কখনো token নয়।
- Webhook: signature verification + idempotency (webhook_events unique external_event_id)।
- Provider ID store → duplicate import নয়।
- integration_sync_logs: last sync, error, cursor।
- Settings → Integrations: catalog, connection status, last sync, error, reconnect, disconnect।
- Integration না থাকলে "Not connected" স্পষ্ট লেবেল — কখনো fake connected দেখানো নয়।

## Acceptance Criteria
- [ ] MVP automation rule-গুলো worker দিয়ে চলে, idempotent, configurable on/off।
- [ ] Proposal Sent → follow-up task ঠিক একবার তৈরি হয়।
- [ ] Integration page-এ কোনো fake connection নেই।
- [ ] (P1) OAuth token encrypted, refresh কাজ করে, disconnect করলে token মুছে যায়।
- [ ] (P2) Duplicate webhook event duplicate lead তৈরি করে না।

## Claude Code Prompt — Automation (Phase 8)
```
Read CLAUDE.md and docs/blueprint/14-module-automation-integrations.md (Part A, B).

Implement the MVP automation rules on top of the existing jobs/worker system:
- An automation_rules config (per organization) with on/off + parameters (days, times).
- Rules: lead created -> assignment + first-touch task; proposal sent -> follow-up task;
  inactive deal alert; overdue escalation (optional); proposal approval notifications;
  daily brief schedule; weekly report notification.
- Settings -> Automations page.
- Each rule idempotent (unique keys), logged, testable with a fake clock.
Tests: each rule with fake time, re-run safety, disabled rule does nothing.
Run lint/typecheck/tests, update docs, give the Phase report.
```

## Claude Code Prompt — Integration Framework + Gmail/Calendar (Post-MVP)
```
Read CLAUDE.md and docs/blueprint/14-module-automation-integrations.md (Part C + framework).
First propose a plan with the exact Google OAuth scopes you need and why, and wait for my approval.
Then build the generic integration framework (adapters, encrypted token storage, refresh,
revoke, sync logs, webhook idempotency) and the Google Calendar adapter first, then Gmail
(read thread context + create draft; sending only after explicit user confirmation).
Never fake a connection. Document setup steps for Google Cloud Console in docs/INTEGRATIONS.md.
```
