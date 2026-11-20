# 01 · Product Vision & Scope

## Product Vision
DealPilot AI হলো একটি Team-based AI Sales Operating System। একজন BD/Sales Professional যেন আলাদা ৮–১০টি টুলে (Google Sheet, Gmail, WhatsApp, Word, Calendar, Excel, ChatGPT) না গিয়ে Prospect খোঁজা থেকে Deal Closing পর্যন্ত পুরো কাজ এক জায়গা থেকে করতে পারে।
> Positioning: শুধু CRM বা শুধু AI Chatbot নয়। CRM Records + Tasks + Communication + Proposals + AI + Analytics একই Customer/Deal Context-এ যুক্ত থাকবে।

## Tagline
Your AI Sales Operating System — Research smarter. Follow up faster. Close better.

## Market Gap (কেন বানাচ্ছি)
- HubSpot / Zoho / Bitrix24: ভালো CRM, কিন্তু Bangladesh-focused research, Bangla communication বা Dcastalia-র Proposal workflow নেই।
- Apollo / Clay / Hunter: Lead research ও enrichment, কিন্তু Follow-up ও Proposal workflow নেই।
- Lavender / Gemini: শুধু Email writing, CRM context ছাড়া।
- Fireflies: Meeting notes, কিন্তু সরাসরি CRM update নয়।
- আমাদের Differentiation: (১) Bangladesh-focused B2B research, (২) Website-to-Sales Opportunity Analyzer, (৩) Conversation/Notes → CRM update, (৪) Context-aware communication (Email + WhatsApp + LinkedIn, বাংলা/English/Banglish), (৫) AI Daily Sales Copilot।

## Product Goals
- Company, Contact, Lead ও Deal তথ্য এক জায়গায়।
- প্রতিদিনের Task ও Follow-up-এর একটি নির্ভরযোগ্য rhythm।
- Configurable Sales Pipeline।
- AI দিয়ে research, writing, summarization ও recommendation।
- Team collaboration: assignment, approval, audit।
- Personal ও Team analytics।
- Local-first development, পরে সহজে production।
- ভবিষ্যৎ Native Mobile App-এর জন্য API-first backend।

## Non-Goals (প্রথম Release-এ যা করব না)
- ERP, Accounting বা Project Management suite বানানো।
- Bulk spam বা unsolicited messaging platform।
- Website/Social network-এর unrestricted scraping।
- User-এর অনুমতি ছাড়া external message পাঠানো বা commercial term approve করা।
- সব integration একসঙ্গে — আগে Core CRM ও Activity model stable হবে।
- Native Android/iOS app।

## Product Principles
- Workflow before AI — সব AI provider বন্ধ থাকলেও CRM ও Task কাজ করবে।
- Human approval — AI প্রস্তাব করে, মানুষ review/edit/approve করে।
- One customer context — Company, Contact, Lead, Deal, Activity, Proposal পরস্পর যুক্ত।
- Configurable, not hardcoded — Stage, Industry, Service, Template, Currency, Field সব Settings থেকে।
- Secure by default — Organization isolation, server-side authorization, audit log।
- Mobile-first practicality — দ্রুত Lead entry, Task complete, Search মোবাইলে সহজ।
- Transparent AI — Source, model/provider ও generated time দেখাবে।

## Users & Roles
- Workspace Owner (Super Admin): Workspace settings, member management, roles, AI/Integration configuration, company-wide analytics।
- Sales Manager: Team pipeline, lead assignment, team performance, proposal/pricing approval, targets।
- BD Executive: নিজের Lead/Deal, research, communication, follow-up, deal update, proposal request।
- Presales / Proposal Manager: Requirement review, proposal draft, technical scope, version management।
- Viewer / Management: Dashboard, pipeline ও report দেখা (read-only)।
> শুরুতে তুমি নিজে Owner + Manager + BD Executive — সব Role-ই তোমার। কিন্তু Architecture শুরু থেকেই Team-ready থাকবে।

## Permission Matrix (Default Presets)
- Workspace settings: Owner = Full · Manager = Limited · BD = No · Presales = No · Viewer = No
- Invite/manage members: Owner = Full · Manager = Optional · অন্যরা = No
- View all records: Owner/Manager = Yes · BD/Presales = Scoped (setting অনুযায়ী) · Viewer = Read-only
- Create/edit leads: Owner/Manager = Yes · BD = Own/assigned · Presales = Optional · Viewer = No
- Assign leads: শুধু Owner ও Manager
- Manage deal stages: Owner/Manager = Yes · BD = Own deals
- Team analytics: Owner/Manager = Yes · Viewer = Read-only · BD = No (শুধু নিজের)
- Create proposals: Owner/Manager/Presales = Yes · BD = Optional
- Approve pricing/proposals: Owner = Yes · Manager = Configured
- Connect integrations ও View audit logs: Owner (Manager configured)
> নিয়ম: UI-তে button লুকানো Authorization নয়। প্রতিটি permission server-এ check হবে। Role-গুলো preset; ভবিষ্যতে granular permission matrix হবে।

## Release Priorities — MVP vs Later
- P0 (MVP): Auth + Workspace + Roles · Companies/Contacts/Leads · CSV Import/Export · Deals + Pipeline (Kanban/List) · Tasks + Follow-ups + Reminders · Activity Timeline · Meetings (basic) · In-app Notifications · Dashboard / My Day · AI Communication Studio · AI Company Research (website-based) · AI Follow-up Suggestion · Proposal Templates + Draft + Pricing Approval + Versions + PDF · Core KPIs · AI Usage Logs · PWA foundation।
- P1: Website Opportunity Analyzer (PageSpeed সহ), AI Meeting Summary, AI Sales Coach, Smart Daily Brief, Knowledge Base (simple), Custom fields, Multiple pipelines, Recurring tasks, Gmail, Google Calendar, Lead Scoring।
- P2: WhatsApp Business API, Meta Lead Ads, Fireflies/Meet transcription, Slack, Advanced analytics/custom reports, Workflow builder, Multi-tenant SaaS billing, Native app।
> তোমার একার জন্য দ্রুত মূল্য পেতে Phase 1–4 (CRM + Pipeline + Tasks + Dashboard) আগে শেষ করে প্রতিদিন ব্যবহার শুরু করো। AI ও Proposal এর পরে।

## End-to-End BD Workflow (Product-এর মেরুদণ্ড)
- নতুন Company/Lead যোগ (manual বা CSV) → Duplicate check।
- Owner assign + প্রথম Next-action Task তৈরি।
- AI Company Research → তুমি review করে Company profile-এ save।
- AI দিয়ে Personalized Introduction Message (Email/WhatsApp/LinkedIn) → কপি করে পাঠাও → Activity log।
- Discovery/Qualification → Lead "Qualified" → Convert to Deal।
- Meeting → Notes → AI summary → review করে Tasks/Requirements save।
- Proposal draft (Template + AI narrative) → Approved pricing → Internal approval → PDF।
- Proposal Sent → স্বয়ংক্রিয় Follow-up Task → Context-aware follow-up message।
- Won/Lost (Reason সহ) → Analytics update।

## Industry Templates (Prompt/Research/Proposal ভিন্নতা)
- Real Estate BD: Developer research, website audit, project portfolio, competitor comparison, redesign pitch।
- Corporate & Enterprise: Company profile, digital transformation, ERP/software requirement, corporate website pitch।
- E-commerce & Digital: E-commerce audit, UX, conversion improvement, e-commerce proposal।
- অন্যান্য: Manufacturing, Healthcare, Education, Financial Services, FMCG, Technology, Telecom, Hospitality, Conglomerate।
