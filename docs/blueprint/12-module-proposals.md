# 12 · Module — Proposals
Phase: 7 · Priority: P0 · Depends on: Deals, AI Engine

## Purpose
Deal-এর requirement থেকে দ্রুত, সঠিক ও branded Proposal তৈরি — Dcastalia-র বিদ্যমান proposal workflow অনুসরণ করে, AI শুধু লেখায় সাহায্য করবে, দাম কখনো নয়।

## Scope
- MVP: Proposal templates (admin), proposal create from deal, section editor (structured, rich-text light), AI narrative per section, line-item pricing (page/feature/module/service), discount + VAT + total (deterministic), payment milestones, internal approval workflow, versioning, PDF export (branded, Bangla-safe), status tracking, "Mark as Sent" → follow-up task।
- Later: Price catalog suggestions (P1), proposal analytics (P2), e-signature (P2), client view link tracking (P2), DOCX export (P1)।

## Proposal Workflow
- 1. Deal খুলে "Create proposal" → template বাছাই (Corporate Website, Real Estate Website, E-commerce, Mobile App, Custom Software, ERP, Digital Transformation, SEO/Digital Marketing)।
- 2. Deal requirements + company research + knowledge base context load।
- 3. AI প্রতিটি AI-enabled section-এর draft লেখে (Executive Summary, Project Understanding, Proposed Solution, Scope, Technical Approach, Deliverables, Timeline narrative)।
- 4. User section edit করে; sitemap/page inventory ও feature list যোগ করে।
- 5. Pricing: line items হাতে বা approved price catalog থেকে; AI কোনো সংখ্যা বসাবে না।
- 6. Submit for approval → Approver (Owner/Manager) approve/reject + comment।
- 7. Approved হলে PDF export; পরিবর্তন করলে নতুন version ও আবার approval।
- 8. বাস্তবে পাঠানোর পর "Mark as Sent" → Deal stage "Proposal Sent" (prompt) + follow-up task।
- 9. Client response: Accepted / Rejected / Expired → deal stage আপডেট প্রস্তাব।

## Proposal Sections (Default Template)
- Cover Page · Executive Overview · Project Understanding · Proposed Solution · Sitemap / Page Inventory · Functional Scope (pages/features/modules আলাদা) · Technical Approach · Deliverables · Project Timeline · Investment / Pricing · Payment Terms · Support & Warranty · Assumptions & Exclusions · Terms & Conditions · About Dcastalia · Acceptance / Closing।

## Pricing Rules
- Pricing হবে page-wise, feature-wise, module-wise বা service-wise line item — শুধু lump-sum নয়।
- Subtotal = Σ line amount; Discount (amount বা %); VAT (% workspace setting, প্রয়োজনে 0); Total — সব Decimal দিয়ে কোডে হিসাব।
- Payment milestones % মিলে ১০০ হতে হবে (validation)। Example default (পরিবর্তনযোগ্য): 30% Work Order · 30% UI/UX approval · 30% Development & CMS completion · 10% Testing & deployment।
- Approval ছাড়া "Final" PDF হবে না; draft PDF-এ "DRAFT" watermark।
- Pricing edit permission: pricing.manage; approve permission: proposals.approve।
- Historical package figure শুধু reference (price catalog-এ "reference" ট্যাগ), বর্তমান quote নয়।

## Screens
- /proposals — list: number, title, client, deal, version, owner, total, status, updated।
- /proposals/[id] — left: section outline · center: section editor · right: AI assist panel (Generate / Improve / Shorten / Translate) · top: status, version, Submit/Approve/Export actions · Pricing tab (line items, discount, VAT, milestones) · Versions tab · Approval trail।
- /proposals/templates — template builder: section list, default content, AI-enabled flag, required flag।
- /proposals/approvals — approver-এর pending list।

## PDF
- Server-side HTML → PDF (Playwright/Puppeteer), A4, consistent typography, page break control, header/footer (logo, proposal number, page x/y, confidentiality line)।
- Font: Inter/Graphik-equivalent + Noto Sans Bengali (বাংলা text সঠিক দেখানোর জন্য)।
- Branding workspace settings থেকে (logo, accent color, footer text) — Dcastalia hardcode নয়।
- PDF storage-এ save, proposals.pdf_storage_key, authorized download।

## Data
- proposal_templates · proposals · proposal_line_items · proposal_payment_milestones · proposal_approvals · price_catalog · files · activities।

## API & Services
- ProposalService: createFromDeal, updateSection, generateSectionDraft (AI), setLineItems, calculateTotals, submitForApproval, approve, reject, createNewVersion, exportPdf, markSent, recordOutcome
- TemplateService: CRUD
- /api/v1/proposals · /:id/submit · /:id/approve · /:id/reject · /:id/export · /:id/sent · /proposal-templates

## Acceptance Criteria
- [ ] Deal থেকে template দিয়ে proposal তৈরি হয়, deal data auto-fill।
- [ ] AI section draft তৈরি করে কিন্তু pricing table-এ কোনো সংখ্যা লেখে না (test)।
- [ ] Totals, discount, VAT, milestone সঠিক (unit test, Decimal)।
- [ ] Approval ছাড়া final PDF বন্ধ; BD approve করতে পারে না।
- [ ] Approved proposal edit করলে নতুন version তৈরি হয়।
- [ ] PDF-এ বাংলা ও ইংরেজি দুটোই সঠিক, page break ঠিক, branding workspace থেকে।
- [ ] Mark as Sent → follow-up task তৈরি।

## Claude Code Prompt — এই Module
```
Read CLAUDE.md, docs/blueprint/04-database-design.md (section F), 12-module-proposals.md,
11-module-ai-engine-studio.md (AI rules).

Implement the Proposals module per 12-module-proposals.md:
 1) Models + migrations (templates, proposals, line items, milestones, approvals, price_catalog)
 2) Template builder + seed one "Corporate Website" template with the default sections
 3) Create from deal, section editor, AI section drafting (task proposal_narrative) that NEVER
    outputs prices — strip/validate numbers in pricing context
 4) Pricing tab: line items, discount, VAT, totals computed in code with Decimal; milestones must
    sum to 100%
 5) Approval workflow + versioning + audit
 6) PDF export via headless browser (Playwright or Puppeteer), A4, header/footer, DRAFT watermark
    before approval, Noto Sans Bengali embedded, branding from workspace settings
 7) Mark as Sent -> deal stage prompt + follow-up task (default +3 days)
Tests: totals/VAT/discount math, milestone validation, permission (BD cannot approve),
new version on edit after approval, PDF renders Bangla text (snapshot/visual check), e2e full flow.
Run lint/typecheck/tests, update docs, give the Phase report.
```
