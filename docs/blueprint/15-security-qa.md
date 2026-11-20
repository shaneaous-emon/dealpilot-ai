# 15 · Security, Privacy & QA / Testing
> এখানে কোনো আপস নয়। Proposal, pricing ও client communication অত্যন্ত সংবেদনশীল তথ্য।

## Authentication & Sessions
- Better Auth: secure password hashing, HttpOnly + Secure + SameSite cookie, session revocation, password reset, (P1) email verification ও 2FA।
- Login/invite/reset endpoint-এ rate limit।
- Session secret বা provider token কখনো client-side code-এ নয়।

## Authorization & Tenant Isolation (Supabase RLS-এর বদলে)
- Active organization সবসময় server-এ membership থেকে; browser-এর organizationId বিশ্বাস নয়।
- সব read/write service layer-এ ctx দিয়ে, organization_id + role + record ownership check।
- Prisma query helper: scoped(ctx) — যা প্রতিটি tenant query-তে organizationId where clause বাধ্যতামূলক করে; raw SQL নিষিদ্ধ (প্রয়োজনে review সহ)।
- প্রতিটি entity-র জন্য automated cross-tenant test (read, update, delete, list, search, export)।
- Admin শুধু নিজের organization-এ সীমাবদ্ধ।
- Sensitive field (commercials, margin, internal notes, pricing approval) আলাদা permission।

## Input & Output Safety
- সব input Zod দিয়ে server-এ validate।
- XSS: user/AI content render-এর সময় sanitize; dangerouslySetInnerHTML নিষিদ্ধ (rich text হলে sanitizer)।
- File upload: type/size allowlist, storage public-এর বাইরে, authorized download route, filename sanitize।
- CSV export-এ formula injection প্রতিরোধ (=, +, -, @ দিয়ে শুরু হলে escape)।

## External Fetch / SSRF Protection
- শুধু http/https public URL।
- DNS resolve করে localhost, loopback, private (10/8, 172.16/12, 192.168/16), link-local (169.254/16, cloud metadata), IPv6 local block।
- প্রতিটি redirect-এর পর আবার IP check; সর্বোচ্চ ৩ redirect; response size (যেমন ২ MB) ও timeout (১০ সেকেন্ড) সীমা; শুধু text/html।
- Downloaded script কখনো execute নয়; untrusted HTML privileged origin-এ render নয়।

## AI Privacy & Prompt Injection
- Website, document, client message = untrusted data; system instruction থেকে আলাদা, delimiter-এ।
- Retrieved content কোনো tool/DB action trigger করতে পারবে না।
- Context তৈরির আগে user permission apply।
- Organization-level AI on/off ও sensitive data guard।
- Free tier provider-এ confidential pricing/personal data পাঠানো বন্ধ (default)।

## Secrets & Integrations
- .env.local কখনো commit নয়; .env.example placeholder সহ।
- OAuth token AES-256-GCM দিয়ে encrypted; log-এ token/password/পূর্ণ message body নয়।
- Webhook signature verify + replay/duplicate reject।

## Audit Log (append-only)
- Invitation, role change, member deactivate, lead assignment, deal stage/value change, proposal submit/approve, pricing change, export, integration connect/disconnect, sensitive setting change।

## Backup & Recovery
- লোকাল: npm run db:backup (mysqldump) সপ্তাহে অন্তত একবার + migration-এর আগে।
- Production: daily encrypted backup, ৩০ দিন retention, মাসে একবার restore test।

## Testing Strategy
- Unit (Vitest): business rules, KPI, totals/VAT, permission checks, phone/domain normalization, SSRF guard।
- Integration (Vitest + dealpilot_ai_test MySQL): services, transactions, authorization, cross-tenant।
- E2E (Playwright): login, invite, lead create, import, convert, drag stage, task complete, proposal flow, PDF — desktop ও mobile viewport।
- AI evaluation: golden fixtures — schema validity, no invented price/contact, Bangla quality, prompt injection।
- Migration: fresh install + upgrade from previous migration।
- Security review checklist প্রতি Phase শেষে।

## Minimum Critical Test Scenarios
- [ ] Org A-র user ID বদলে Org B-র record পড়তে/বদলাতে পারে না।
- [ ] BD Executive proposal/pricing approve করতে পারে না।
- [ ] Lead conversion atomic এবং history রাখে।
- [ ] Stage change history ও activity ঠিক একবার লেখে।
- [ ] Won/Lost required field ছাড়া হয় না।
- [ ] AI timeout হলে CRM অপরিবর্তিত ও বোঝার মতো error।
- [ ] AI output message পাঠাতে বা approved price overwrite করতে পারে না।
- [ ] Private IP / localhost URL research-এ block।
- [ ] Duplicate webhook duplicate lead তৈরি করে না (P2)।
- [ ] PDF-এ approved values ও সঠিক branding।
- [ ] Browser bundle-এ কোনো API key নেই (build output scan)।

## Definition of Done (প্রতিটি Feature)
- Acceptance criteria পূরণ ও real data দিয়ে workflow test।
- Migration যুক্ত ও tested।
- Server-side validation + authorization।
- Loading, empty, error, success state।
- Critical path-এ unit/integration/E2E test।
- Mobile responsive যাচাই।
- Log-এ secret নেই।
- Docs ও CHANGELOG আপডেট।
- npm run lint, typecheck, test, build — সব পাস।
> Screenshot বা static mockup acceptance-এর প্রমাণ নয়।

## Manual QA Checklist (Release Readiness)
- Authentication & Workspace: [ ] login/logout [ ] invitation [ ] organization isolation [ ] role permissions
- CRM & Sales: [ ] company/contact create/edit/archive [ ] lead create & assign [ ] import 900+ rows [ ] deal stage move [ ] value & expected close [ ] search/filter/export
- Daily Ops: [ ] task create/complete [ ] follow-up schedule [ ] timeline [ ] overdue notification
- AI: [ ] server-side Gemini [ ] communication draft [ ] sourced research [ ] validated output [ ] usage tracking
- Proposal & Reporting: [ ] proposal draft [ ] pricing approval [ ] PDF export [ ] personal & team metrics
- Quality: [ ] cross-tenant tests [ ] no exposed keys [ ] mobile responsive [ ] no broken buttons [ ] production build
