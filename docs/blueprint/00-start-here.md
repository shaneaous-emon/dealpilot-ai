# DealPilot AI — MVP Master Build Plan
Version 1.0 · 20 November 2026 · Owner: Emon (BD Manager, Dcastalia Limited)
> এই Google Doc-টাই DealPilot AI তৈরির Single Source of Truth। প্রতিটি Tab একটি Module বা একটি Architecture বিষয়। Claude Code-কে কাজ দেওয়ার সময় সংশ্লিষ্ট Tab-এর Markdown কপি (docs/blueprint/ ফোল্ডারে) পড়তে বলবে।

## এই ডকুমেন্ট কীভাবে তৈরি হয়েছে
ChatGPT-এর সঙ্গে তোমার পুরো আলোচনার ৪টি উৎস একসঙ্গে বিশ্লেষণ করা হয়েছে:
- Source 1: Market analysis + ১২টি Feature + DealPilot concept (প্রথম পেস্ট)।
- Source 2: Complete Product Architecture & PRD — Supabase/Vercel ভিত্তিক, Mermaid diagram, database tables, AI architecture, UI/UX (দ্বিতীয় পেস্ট)।
- Source 3: Claude Code Roadmap, Sprint prompts, Integrations, Security, Acceptance criteria (তৃতীয় পেস্ট)।
- Source 4: DealPilot_AI_Master_Product_Blueprint_v1.0.docx — ফাইনাল ডকুমেন্ট, XAMPP MySQL + Prisma ভিত্তিক।
উৎসগুলোর মধ্যে যেখানে মিল আছে সেটা রাখা হয়েছে, যেখানে সংঘর্ষ (conflict) আছে সেখানে একটি সিদ্ধান্ত নেওয়া হয়েছে এবং Tab 18-এ কারণসহ লেখা আছে। ChatGPT-এর ডিজাইনে যা বাদ পড়েছিল বা ভুল/পুরনো ছিল, সেগুলো যোগ ও ঠিক করা হয়েছে।

## Tab Map — কোন Tab-এ কী আছে
- 00 · Start Here — এই পেজ: overview, কীভাবে ব্যবহার করবে, মূল সিদ্ধান্ত।
- 01 · Product Vision & Scope — Vision, goals, non-goals, users/roles, MVP vs Later।
- 02 · Tech Stack & Architecture — Technology, system architecture, folder structure, coding rules।
- 03 · Local Setup & Deployment — XAMPP + Node.js setup ধাপে ধাপে, env, production deploy।
- 04 · Database Design — সব table, field, relationship, index, rule।
- 05 · Design System & UI/UX — color, typography, layout, mobile, component rules।
- 06 · Module: Auth, Workspace & Roles
- 07 · Module: Dashboard & My Day
- 08 · Module: CRM — Companies, Contacts, Leads
- 09 · Module: Sales Pipeline & Deals
- 10 · Module: Tasks, Follow-ups, Meetings & Timeline
- 11 · Module: AI Engine & AI Studio — Research, Website Analyzer, Communication, Coach, Daily Brief
- 12 · Module: Proposals
- 13 · Module: Analytics & KPIs
- 14 · Module: Automation, Notifications & Integrations
- 15 · Security, Privacy & QA/Testing
- 16 · Roadmap — Phases, Sprints, Exit Gates, Timeline
- 17 · Claude Code — CLAUDE.md, Master Prompt, Phase Prompts, Utility Prompts
- 18 · Decisions, Gaps Fixed & Open Questions

## প্রতিটি Module Tab-এর গঠন
সব Module Tab একই কাঠামো অনুসরণ করে, যাতে Claude Code সহজে পড়তে পারে:
- Purpose — Module কেন দরকার।
- Scope — MVP (P0) এবং Later (P1/P2)।
- Screens — কোন কোন পেজ/স্ক্রিন।
- Data — কোন table ব্যবহার হবে (বিস্তারিত Tab 04-এ)।
- Business Rules — যে নিয়ম ভাঙা যাবে না।
- API & Services — endpoint ও service function।
- AI Touchpoints — কোথায় AI যুক্ত।
- Acceptance Criteria — কখন Module "Done" বলা যাবে।
- Claude Code Prompt — এই Module বানানোর নির্দিষ্ট প্রম্পট।

## মূল সিদ্ধান্তগুলো (সংক্ষেপে)
- Platform: Responsive Web App + PWA। Native mobile app পরে।
- Stack: Next.js (App Router) + TypeScript + Tailwind + shadcn/ui + Prisma + MySQL 8 (লোকালে XAMPP)। ফাইনাল docx অনুযায়ী Supabase নয়।
- Auth: Better Auth (Auth.js টিম এখন নতুন প্রজেক্টের জন্য Better Auth রেকমেন্ড করে)। Workspace/Role table আমাদের নিজস্ব।
- Security: Supabase RLS নেই, তাই প্রতিটি query server-side service layer-এ organization scope দিয়ে চলবে + automated cross-tenant test বাধ্যতামূলক।
- AI: Provider-independent adapter, শুরুতে Gemini। Model নাম .env/Settings থেকে আসবে, কোডে hardcode নয়।
- Human-in-the-loop: AI শুধু draft/suggest করবে। Message পাঠানো, price বসানো, CRM-এর গুরুত্বপূর্ণ field পরিবর্তন — সবকিছুতে user approval লাগবে।
- Architecture: Modular Monolith, প্রথমে একটি Workspace (Dcastalia), কিন্তু Multi-tenant-ready।
- Build approach: Phase-by-phase (Tab 16), প্রতি Phase শেষে test + review + git commit।

## তোমার কাজের ধারা (Workflow) — সংক্ষেপে
- Step 1: Tab 03 অনুযায়ী কম্পিউটারে Node.js, Git, XAMPP, Claude Code সেটআপ করো।
- Step 2: প্রজেক্ট ফোল্ডারে docs/blueprint/ ফোল্ডারে এই ডকের Markdown কপি রাখো (আলাদা ZIP হিসেবে দেওয়া হয়েছে)।
- Step 3: Tab 17 থেকে CLAUDE.md ফাইল প্রজেক্ট রুটে রাখো।
- Step 4: Claude Code চালু করে Plan Mode-এ Master Prompt দাও। সে Architecture Summary ও Plan দেবে — তুমি Approve করবে।
- Step 5: Tab 17 থেকে Phase 0 → Phase 9 পর্যন্ত Prompt একে একে দাও। প্রতি Phase শেষে Review Prompt দিয়ে যাচাই করো, তারপর পরের Phase।
- Step 6: প্রতিদিন নিজে ব্যবহার করো, Feedback দিয়ে Change Request Prompt ব্যবহার করো।

## সফলতা কীভাবে মাপবে
DealPilot-এর সাফল্য AI কত সুন্দর মেসেজ লেখে তা দিয়ে নয়, বরং:
- কোনো Follow-up মিস হচ্ছে না।
- Lead থেকে Proposal পর্যন্ত সময় কমেছে।
- প্রতিটি Active Lead-এর Owner, Stage ও Next Action আছে।
- Pipeline Value ও Target অবস্থা যেকোনো সময় এক নজরে দেখা যায়।
- দৈনিক BD কাজের অন্তত ৫০–৬০% সময় বাঁচছে।
