# 18 · Decisions, Gaps Fixed & Open Questions

## A. ChatGPT-এর আলোচনার মধ্যে যে Conflict ছিল এবং সিদ্ধান্ত
- Database ও Backend: আলোচনায় Supabase (PostgreSQL + RLS + Auth + Storage) + Vercel; ফাইনাল docx-এ XAMPP MySQL + Prisma + VPS। → সিদ্ধান্ত: ফাইনাল docx অনুসরণ — MySQL 8 (XAMPP) + Prisma। কারণ: এটাই ফাইনাল ও তোমার অনুরোধ করা লোকাল পরিবেশ। ফলাফল: Sprint prompt-এ থাকা "Supabase RLS" নির্দেশনা বাতিল; তার বদলে service-layer tenant scoping + automated cross-tenant test।
- Auth: docx-এ "Auth.js বা vetted implementation"। → সিদ্ধান্ত: Better Auth। কারণ: Auth.js-এর maintainer টিম এখন নতুন প্রজেক্টের জন্য Better Auth রেকমেন্ড করে, এবং Auth.js v5 এখনো Next.js 16-এর নতুন proxy.ts নিয়মের সঙ্গে অসুবিধাজনক।
- Pipeline stages: আলোচনায় ৯টি stage (New Lead থেকে Lost), তোমার বাস্তব workflow-এ ৭টি, docx-এ configurable। → সিদ্ধান্ত: Lead Status (New, Contacted, Discovery, Qualified, Nurture, Disqualified) + Deal Stage (Requirement Analysis, Proposal Pending, Proposal Sent, Follow-up/Negotiation, Won, Lost)। পুরো funnel থাকে, কিন্তু একই stage দুই জায়গায় থাকে না। সবকিছু Settings থেকে পরিবর্তনযোগ্য।
- Hosting: আলোচনায় Vercel Hobby; docx-এ VPS। → সিদ্ধান্ত: Production-এ Node-capable VPS (worker, PDF headless browser, cron চালানোর জন্য)। Vercel + managed MySQL পরে বিকল্প হিসেবে বিবেচনা করা যাবে।
- PDF: আলোচনায় React PDF বা HTML-to-PDF। → সিদ্ধান্ত: HTML → PDF headless browser দিয়ে, কারণ বাংলা যুক্তাক্ষর ঠিকমতো দেখাতে হবে।
- Sprint সংখ্যা: আলোচনায় ৬ sprint × ১ সপ্তাহ; docx-এ ১০ phase। → সিদ্ধান্ত: ১০ phase (0–9) + বাস্তবসম্মত ৯–১২ সপ্তাহ।

## B. ChatGPT-এর Plan-এ যা বাদ পড়েছিল বা পুরনো ছিল — এখন যোগ/ঠিক করা হয়েছে
- CLAUDE.md: Claude Code প্রতিটি session-এ এটা নিজে পড়ে — প্রস্তুত করে দেওয়া হয়েছে (Tab 17)।
- Session continuity: PROGRESS.md + Session Resume prompt, যাতে Pro plan-এর limit বা /clear-এর পরও কাজ হারায় না।
- Real data migration: তোমার ৯০০+ lead-এর Google Sheet import wizard (mapping, validation, duplicate report) এখন P0, এবং আলাদা import prompt।
- Prisma 7 পরিবর্তন: prisma.config.ts ও MySQL/MariaDB driver adapter লাগে — পুরনো setup example কাজ করবে না; prompt-এ installed version-এর docs মানতে বলা হয়েছে।
- Next.js 16: middleware.ts → proxy.ts।
- Gemini free tier সতর্কতা: free tier-এ পাঠানো content Google product improvement-এ ব্যবহৃত হতে পারে এবং Google Search grounding free tier-এ নেই → Sensitive data guard + website-based research।
- Model নাম hardcode না করে env-এ (Google প্রায়ই model বদলায়)।
- Background worker: ব্রাউজার বন্ধ থাকলেও reminder চলার জন্য আলাদা worker process (Windows ও PM2 দুটোর নির্দেশনা)।
- Rate limiting ও AI quota: Redis ছাড়া কীভাবে (DB/in-memory)।
- Bangladesh formatting: ৳, Lakh/Crore, +880 phone normalize, Asia/Dhaka timezone।
- বাংলা font: UI (Noto Sans Bengali/Hind Siliguri) ও PDF-এ।
- Invitation email provider না থাকলে copyable invite link।
- CSV formula injection, XSS sanitize, file upload নিরাপত্তা।
- Optimistic concurrency (দুজন একসঙ্গে edit)।
- Proposal pricing: line-item ভিত্তিক (page/feature/module/service), VAT, discount, milestone ১০০% validation, DRAFT watermark — তোমার proposal workflow অনুযায়ী।
- Separate test database ও backup script।
- "Complete & create next follow-up" — follow-up habit তৈরির জন্য।
- Lead → Deal conversion rule স্পষ্ট (১ lead = সর্বোচ্চ ১ deal)।

## C. Open Questions — Phase শুরুর আগে তোমার সিদ্ধান্ত দরকার
- Q1 (Phase 1-এর আগে): BD Executive কি team-এর সব lead দেখবে, নাকি শুধু নিজের/assigned? (Default: own/assigned; Manager/Owner সব)
- Q2 (Phase 1): Email verification শুরুতে বাধ্যতামূলক? (Default: না, invitation-only যথেষ্ট; production-এ চালু)
- Q3 (Phase 2): তোমার Google Sheet-এর column নামগুলো কী? (Import mapping-এর জন্য — sheet-এর header row Claude Code-কে দেখাবে)
- Q4 (Phase 2): কোন কোন Service Interest তালিকা রাখবে? (Default: Corporate Website, Real Estate Website, E-commerce, Mobile App, Custom Software, ERP, UI/UX, SEO, Digital Marketing, Portal)
- Q5 (Phase 3): Default deal stage ও probability কি ঠিক আছে? Discovery/Qualification কি Deal pipeline-এও চাও?
- Q6 (Phase 3): Monthly sales target কত এবং কোন metric-এ (won value / proposals / meetings)?
- Q7 (Phase 5): কোন Gemini account/project ব্যবহার হবে (ব্যক্তিগত নাকি Dcastalia-র Google Workspace)? Free tier না paid? Client-এর সংবেদনশীল তথ্য AI-তে পাঠানো Management অনুমোদন করে কি না?
- Q8 (Phase 7): Proposal template ও approval hierarchy — কে approve করবে (তুমি নিজে, নাকি MD/অন্য কেউ)? VAT % কত দেখাবে?
- Q9 (Phase 7): Proposal number format (Default: DC-PRP-2026-001)।
- Q10 (Phase 9): Production hosting কোথায় (Dcastalia-র VPS? নতুন VPS?), domain/subdomain, এবং অন্য টিম মেম্বার কবে যুক্ত হবে?
- Q11 (Later): ভবিষ্যতে SaaS হিসেবে অন্য কোম্পানিকে বিক্রির পরিকল্পনা থাকলে Dcastalia Management-এর অনুমোদন ও IP ownership পরিষ্কার করা।
- Q12 (Later): Product নাম "DealPilot" — trademark/নাম সংঘর্ষ যাচাই (বাজারে একই নামের পণ্য থাকতে পারে)।

## D. Risks & Mitigation
- Free AI quota কমে যাওয়া বা paid হওয়া → provider abstraction, usage limit, manual fallback, ছোট model tier।
- Scope বড় হয়ে যাওয়া → phase gate; Phase 4-এর পর থেকেই দৈনিক ব্যবহার।
- Data quality (duplicate, অসম্পূর্ণ lead) → normalization, duplicate warning, import validation।
- AI hallucination → sources, schema validation, human review, approved knowledge base।
- WhatsApp/Meta approval সময়সাপেক্ষ → MVP-তে draft + manual log।
- Shared hosting সীমাবদ্ধতা → VPS।
- একজন ডেভেলপারের ওপর নির্ভরতা → docs, PROGRESS.md, tests, git history।
- Company data নিরাপত্তা → tenant isolation tests, backup, audit log, sensitive data guard।

## E. Decision Log Template (docs/DECISIONS.md-এ ব্যবহার করবে)
```
## D-00X — <title>
Date:
Decision:
Reason:
Alternatives considered:
Impact (DB / security / modules):
Approved by:
```
