# 08 · Module — CRM (Companies, Contacts, Leads)
Phase: 2 · Priority: P0 · Depends on: Phase 1 (Auth & Workspace)

## Purpose
সব Prospect ও Client-এর তথ্য এক জায়গায়, duplicate ছাড়া, পরিষ্কার owner ও next action সহ। তোমার বর্তমান Google Sheet (900+ company lead) এখানে import হবে।

## Scope
- MVP: Companies, Contacts, Leads — list, detail, create, edit, archive; Lead status + health; owner assignment ও bulk assign; duplicate warning; global search; filters + saved filters; CSV/XLSX import (column mapping সহ) ও CSV export; notes; tags; Lead → Deal conversion।
- Later: Custom fields (P1), Duplicate merge (P1), Lead scoring 0–100 (P1), Enrichment (Apollo/Hunter API, P2), Meta Lead Ads auto-capture (P2)।

## Entities — কেন আলাদা
- Company: প্রতিষ্ঠান (একটি company-তে একাধিক contact, lead, deal থাকতে পারে)।
- Contact: মানুষ (designation, phone, email, WhatsApp, LinkedIn)।
- Lead: একটি সম্ভাব্য সুযোগ যা এখনো qualify হয়নি। Qualify হলে Deal-এ convert হয়।
> Lead Status (কোথায় আছে) আর Lead Health (কতটা গরম) আলাদা। যেমন Discovery-তে থাকা lead-ও Cold হতে পারে।

## Lead Fields
- Required: Company name, Owner (default = creator), Status (default New), Industry।
- Optional: Primary contact (name, designation, phone, email, WhatsApp), Website, LinkedIn, Source, Service interest (multi), Estimated value (BDT), Health (Hot/Warm/Cold/Nurture), Next follow-up date, Need summary, Budget range, Timeline, Decision process, Notes, Tags।
- Lead Status: New → Contacted → Discovery → Qualified → (Convert to Deal) · অথবা Nurture / Disqualified (reason সহ)।

## Screens
- /leads — table: Company, Contact, Source, Owner, Status, Health, Est. value, Last activity, Next follow-up, Created। Filters: status, owner, source, industry, health, date, overdue follow-up, tag, "no next action"। Bulk: assign, tag, status, archive, export। Board view (status অনুযায়ী Kanban) optional।
- /leads/[id] — Header (company, status, health, owner, actions: Log activity, + Task, Convert, AI Research, Write message) · Tabs: Overview, Contacts, Activity, Tasks, Research, Files · ডান পাশে Next Action card।
- /companies, /companies/[id] — overview, website, industry, size, location, social links; related contacts, leads, deals, activities, research reports, files; research profile (facts, sources, last researched)।
- /contacts, /contacts/[id] — details, preferred channel, communication history, linked deals।
- Quick Create Lead (modal, যেকোনো পেজ থেকে) — Company (search existing বা নতুন), Contact name, Phone/Email, Source, Next follow-up — ৪৫ সেকেন্ডের মধ্যে।
- /import — ধাপ: file upload (CSV/XLSX) → column mapping (auto-detect: Company, Contact, Designation, Phone, Email, Website, Industry, Source, Status, Notes) → preview + validation + duplicate report → import → result summary (created/skipped/errors downloadable)।

## Business Rules
- Duplicate detection (warning, auto-merge নয়): normalized domain, normalized company name, email, phone (+880 normalize)। নতুন lead তৈরির সময় "এই company আগে থেকেই আছে — link করবেন?"
- Company domain organization-এর মধ্যে unique (যেখানে domain আছে)।
- Owner ছাড়া কোনো active lead থাকবে না; next follow-up না থাকলে "No next action" flag।
- BD Executive visibility: workspace setting অনুযায়ী (all বা own/assigned)।
- Archive = soft delete; hard delete শুধু Owner, confirmation সহ।
- Lead conversion (transaction): Lead status = converted, Deal তৈরি (company, contact, owner, estimated value → amount, প্রথম stage), converted_deal_id set, activity + audit; Lead-এর history Deal timeline-এ দেখা যাবে।
- Lead disqualify হলে reason বাধ্যতামূলক।
- AI কখনো contact-এর phone/email অনুমান বা তৈরি করবে না।
- Import: প্রতিটি row validate; ভুল row skip হয়ে error report-এ যাবে; একবারে ৫,০০০ row পর্যন্ত; import_batches-এ log; import করা lead-এর source = "Import: filename"।
- Export permission-controlled এবং audit log-এ লেখা হবে।

## API & Services
- CompanyService: create, update, archive, findDuplicates, getWithRelations
- ContactService: create, update, archive, listByCompany
- LeadService: create, update, assign, bulkAssign, changeStatus, convertToDeal, disqualify, list(filters), search
- ImportService: parseFile, suggestMapping, validateRows, commit · ExportService: toCSV
- SearchService.global(ctx, q) — companies, contacts, leads, deals, proposals (permission-aware)
- /api/v1/companies · /contacts · /leads · /leads/:id/convert · /import · /export · /search

## AI Touchpoints
- Lead detail: "Research company" (Tab 11), "Write message", "Suggest next step", "Summarize this lead"।
- Import-এর সময় AI নয় — mapping deterministic।

## Acceptance Criteria
- [ ] Company/Contact/Lead create, view, edit, archive কাজ করে real DB-তে।
- [ ] একই domain/phone/email দিলে duplicate warning দেখায়।
- [ ] Quick create দিয়ে ৪৫ সেকেন্ডে lead তৈরি সম্ভব।
- [ ] Bulk assign কাজ করে এবং audit log হয়।
- [ ] তোমার Google Sheet-এর CSV import হয়, mapping preview দেখায়, error report দেয়।
- [ ] Lead convert করলে Deal তৈরি হয় এবং history রয়ে যায় (atomic, test সহ)।
- [ ] Global search ৩০০ms-এর মধ্যে ফল দেয় (local data-তে)।
- [ ] BD "own only" setting-এ অন্যের lead দেখে না (API-তেও)।
- [ ] Cross-tenant test পাস।
- [ ] Mobile-এ list card আকারে, quick create full-screen।

## Claude Code Prompt — এই Module
```
Read CLAUDE.md, docs/blueprint/04-database-design.md (section B), 05-design-system-ux.md
and 08-module-crm.md.

Implement the CRM module (Companies, Contacts, Leads) per 08-module-crm.md.
Work in this order, committing after each vertical slice works and is tested:
 1) Prisma models + migration + seed options (industries, sources, services)
 2) Companies (list/detail/create/edit/archive, duplicate detection by normalized domain/name)
 3) Contacts (linked to companies, phone normalization to +880)
 4) Leads (status + health, owner, next follow-up, filters, saved filters, bulk assign, quick create)
 5) Lead -> Deal conversion service (transaction) — create the minimal Deal model if Phase 3 is
    not done yet, or tell me and stop if it conflicts.
 6) Global search (permission-aware)
 7) CSV/XLSX import wizard with column mapping, preview, validation, duplicate report,
    import_batches log; CSV export (permission + audit)
Rules: all queries through services with ctx; organization scope enforced; no AI-invented contact
data; reusable DataTable/EntityHeader/QuickCreate components; loading/empty/error states.
Tests: duplicate logic, phone normalization, conversion atomicity, import validation,
visibility rule (own vs all), cross-tenant denial for each entity, e2e: create lead in <=5 steps,
import a 20-row sample CSV with 2 bad rows.
Run lint/typecheck/tests, update docs, give the Phase report.
```
