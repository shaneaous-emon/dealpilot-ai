# 02 · Tech Stack & Architecture

## Final Technology Stack
- Framework: Next.js (App Router, latest stable) + React + TypeScript (strict mode)
- Styling/UI: Tailwind CSS + shadcn/ui + lucide-react icons
- Forms & Validation: React Hook Form + Zod (client ও server একই schema)
- Database: MySQL 8.x — লোকালে XAMPP, production-এ managed MySQL বা VPS MySQL
- ORM: Prisma ORM (installed version-এর docs অনুযায়ী; Prisma 7-এ prisma.config.ts ও driver adapter @prisma/adapter-mariadb লাগে)
- Authentication: Better Auth (email + password, secure session cookies) + Prisma adapter
- Authorization: নিজস্ব RBAC (roles, permissions tables) + server-side service-layer checks
- Data fetching: Server Components + Server Actions / Route Handlers; client-side cache-এর জন্য TanStack Query (প্রয়োজন হলে)
- Tables: TanStack Table (shadcn data-table pattern)
- Kanban drag & drop: dnd-kit
- Charts: Recharts
- Dates/Time: date-fns + date-fns-tz (default timezone Asia/Dhaka, storage UTC)
- AI: নিজস্ব Provider Adapter; প্রথম provider Google Gemini (@google/genai SDK)
- HTML parsing (research): cheerio — সব fetch SSRF-safe fetcher দিয়ে
- PDF: Playwright/Puppeteer দিয়ে HTML → PDF (Bangla font Noto Sans Bengali embed করা যাবে; @react-pdf বাংলা যুক্তাক্ষর ঠিকমতো দেখায় না)
- File storage: লোকালে /storage ফোল্ডার (public-এর বাইরে), production-এ S3-compatible storage
- Background jobs: Database-backed jobs table + আলাদা worker process (node-cron); পরে প্রয়োজনে BullMQ/Redis
- Email (invite/reset): Development-এ console/UI-তে copyable link; production-এ SMTP (Google Workspace SMTP বা Resend)
- Testing: Vitest (unit/integration) + Playwright (E2E, mobile viewport)
- Code quality: ESLint + Prettier + TypeScript check; Husky pre-commit (optional)
- PWA: Web App Manifest + Service Worker (Serwist বা Next.js-compatible উপায়)
- Hosting (production): Node-compatible VPS (PM2 + Nginx/Caddy) বা managed Node hosting + managed MySQL
> Next.js 16 থেকে middleware.ts-এর নাম proxy.ts। Claude Code-কে বলা আছে installed version-এর docs দেখে কাজ করতে, পুরনো example কপি না করতে।

## কেন এই Stack
- Next.js: একই প্রজেক্টে UI + API, responsive, PWA, ভবিষ্যতে mobile app-এর জন্য API reuse।
- MySQL + XAMPP: তোমার পরিচিত লোকাল পরিবেশ, phpMyAdmin দিয়ে data দেখা সহজ, production hosting সর্বত্র পাওয়া যায়।
- Prisma: typed query, migration version control, Claude Code-এর জন্য পরিষ্কার schema।
- Better Auth: self-hosted, নিজের database-এ user থাকে, কোনো মাসিক খরচ নেই।
- Gemini: free tier দিয়ে শুরু; adapter থাকায় পরে অন্য provider-এ যাওয়া সহজ।
> XAMPP-এর Apache Next.js চালায় না। XAMPP শুধু MySQL + phpMyAdmin দেবে; Next.js চলবে Node.js দিয়ে (npm run dev → http://localhost:3000)।

## High-Level System Architecture
```
Browser / Mobile PWA
      |  HTTPS
      v
Next.js App  (UI + Server Actions + Route Handlers /api/v1)
      |
      +-- Auth (Better Auth) + RBAC + Org Context resolver
      +-- Domain Services: CRM | Sales | Tasks | Meetings | Proposals | Analytics
      +-- AI Layer: Task Service -> Context Builder -> Policy checks -> AI Router -> Provider Adapter -> Zod validation
      +-- Safe Fetcher (SSRF-protected) -> Website research / PageSpeed API
      +-- Notification Service + Jobs (DB queue)
      |
      +---> MySQL 8 (Prisma)
      +---> File Storage (local /storage -> S3 later)
      +---> AI Providers (Gemini first, others later)
      +---> External APIs (Gmail, Calendar, WhatsApp, Meta — later)

Worker process (npm run worker): reminders, overdue checks, daily brief, AI research jobs, PDF jobs
```

## Architecture Style: Modular Monolith
- একটাই Next.js app, কিন্তু ভেতরে domain module আলাদা: auth, workspace, crm, sales, tasks, meetings, activities, ai, proposals, analytics, notifications, integrations, settings।
- প্রতিটি module-এর নিজস্ব: schemas (Zod), service (business logic), repository/queries (Prisma), components, tests।
- Microservice নয় — scale বা team বড় হলে তখন module আলাদা করা যাবে।

## Request Flow (প্রতিটি Mutation এভাবে চলবে)
- 1. UI form → Server Action বা Route Handler।
- 2. Session যাচাই (Better Auth) → active organization ও membership server-এ resolve (browser থেকে আসা organizationId বিশ্বাস করা হবে না)।
- 3. Zod দিয়ে input validate।
- 4. Permission check (role + record ownership)।
- 5. Service function call → Prisma transaction (দরকার হলে)।
- 6. Activity event + Audit log লেখা।
- 7. Consistent response: { ok: true, data } অথবা { ok: false, error: { code, message, details } }।

## Project Folder Structure
```
dealpilot-ai/
├── CLAUDE.md                  # Claude Code-এর স্থায়ী নির্দেশনা (Tab 17)
├── docs/
│   ├── blueprint/             # এই Google Doc-এর Markdown কপি (00..18)
│   ├── DealPilot_Master_Blueprint_v1.0.docx (reference)
│   ├── DECISIONS.md           # Architecture decision log
│   ├── CHANGELOG.md
│   └── PROGRESS.md            # কোন phase কতদূর, known gaps
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── prisma.config.ts
├── src/
│   ├── app/
│   │   ├── (auth)/login, invite/[token], reset-password
│   │   ├── (workspace)/dashboard, leads, companies, contacts, deals, pipeline,
│   │   │   tasks, meetings, ai/(research|website|communication|coach),
│   │   │   proposals, analytics, settings/(workspace|members|pipeline|fields|templates|ai|audit)
│   │   ├── api/v1/...         # REST route handlers (mobile-ready)
│   │   ├── manifest.ts
│   │   └── layout.tsx
│   ├── components/ ui/ (shadcn) · layout/ · shared/
│   ├── modules/
│   │   ├── auth/ workspace/ crm/ (companies, contacts, leads) sales/ (deals, pipeline, targets)
│   │   ├── tasks/ meetings/ activities/ notifications/ proposals/ analytics/
│   │   └── ai/ integrations/ settings/
│   │       (each: schemas.ts, service.ts, queries.ts, actions.ts, components/, __tests__/)
│   ├── lib/
│   │   ├── db/ (prisma client) · auth/ · permissions/ · org-context/
│   │   ├── ai/ (providers/, router.ts, tasks/, prompts/, schemas/, context-builder.ts)
│   │   ├── fetcher/ (safe-fetch.ts, ssrf-guard.ts) · jobs/ · storage/ · pdf/ · format/ (BDT, dates)
│   │   └── errors.ts · logger.ts · rate-limit.ts
│   ├── worker/index.ts        # background job runner
│   └── types/
├── tests/ e2e/ · integration/ · fixtures/
├── storage/                   # gitignored uploads/PDFs
├── .env.example
└── README.md
```

## Coding Rules (Claude Code অবশ্যই মানবে)
- UI component-এ সরাসরি Prisma বা AI provider call নয় — সব service layer দিয়ে।
- প্রতিটি service function-এর প্রথম argument হবে ctx: { userId, organizationId, role, permissions }। ctx ছাড়া কোনো tenant data query হবে না।
- একটি file বা component বিশাল হবে না; প্রতিটি module ছোট ছোট reusable অংশে ভাগ।
- Multi-step কাজ (lead conversion, stage change, proposal approval) Prisma transaction-এ।
- Money সবসময় Decimal (Prisma Decimal / MySQL DECIMAL(14,2)), কখনো float নয়।
- সব সময় UTC-তে store, Asia/Dhaka (বা workspace timezone)-এ দেখাবে।
- প্রতিটি পেজে Loading, Empty, Error, Permission-denied ও Success state।
- কোনো non-functional button বা fake data production-এ থাকবে না; demo data হলে স্পষ্ট "Demo" label।
- Secret কখনো NEXT_PUBLIC_ prefix-এ নয়; API key শুধু server-এ।
- Shared error format ও structured logging (pino বা সমমানের)।

## API Design (Mobile-ready)
- Versioned REST: /api/v1/...; Web UI মূলত Server Actions ব্যবহার করবে, কিন্তু একই service function দিয়ে, যাতে পরে mobile app একই API পায়।
- List endpoint-এ pagination (cursor বা page/limit), stable sort, filter।
- Endpoint groups: /me, /workspace, /members, /invitations, /companies, /contacts, /leads (+ /convert), /deals (+ /stage), /pipelines, /tasks (+ /complete), /activities, /meetings, /ai/(research|website-audit|draft|summary|coach|daily-brief), /proposals (+ /submit, /approve, /export), /analytics/(overview|pipeline|activity), /notifications, /settings/*, /import, /export।
