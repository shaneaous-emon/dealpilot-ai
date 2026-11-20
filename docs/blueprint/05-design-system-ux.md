# 05 · Design System & UI/UX

## Visual Direction
Premium, minimal, corporate SaaS: Charcoal/near-black text, সাদা ও হালকা ধূসর surface, সূক্ষ্ম border, পরিষ্কার hierarchy, compact কিন্তু readable data density। অপ্রয়োজনীয় gradient, ভারী shadow, decorative card ও বড় খালি জায়গা থাকবে না। Dcastalia-র minimal corporate পছন্দের সঙ্গে মিল রেখে।
> Brand accent একটাই এবং configurable (Workspace settings থেকে)। Default accent: Charcoal #171717 (primary button)। Status color শুধু semantic অর্থে।

## Design Tokens (CSS variables → Tailwind theme)
- Text primary: #171717 · Text secondary: #666666 · Text muted: #8A8A8A
- Surface: #FFFFFF · Surface subtle: #F6F6F6 · Surface sunken: #EFEFEF
- Border: #E6E6E6 · Border strong: #D4D4D4
- Primary action: #171717 (hover #000000), text white
- Success: #15803D · Warning: #B45309 · Danger: #B91C1C · Info: #1D4ED8 (সব AA contrast)
- Lead Health chips: Hot (danger tint), Warm (warning tint), Cold (info tint), Nurture (neutral)
- Typography: Inter (Latin) + Noto Sans Bengali / Hind Siliguri (বাংলা) — next/font দিয়ে লোড
- Type scale: 12 / 13 / 14 (body) / 16 / 20 / 24 / 30
- Radius: 8px (inputs/buttons), 12px (cards/dialogs)
- Spacing: 4px base scale
- Motion: 150–200ms, purposeful, prefers-reduced-motion মানবে
- Dark mode: P1 (token-ভিত্তিক হওয়ায় পরে সহজ)

## App Shell
- Desktop: বাম দিকে collapsible Sidebar · উপরে compact Top bar (Global search Ctrl+K, Quick Create +, Notifications bell, Profile) · মাঝে Content · ডান দিকে প্রয়োজনে AI Context Panel।
- Mobile: compact header + Bottom Navigation (Home, Leads, Tasks, Pipeline, More) · ফ্লোটিং AI বাটন · full-screen form · filter drawer · টেবিলের বদলে card list।
- Breadcrumbs nested detail page-এ।
- Workspace switcher শুধু একাধিক organization থাকলে।

## Navigation
- Home: Dashboard, My Day, Daily Brief
- CRM: Leads, Companies, Contacts
- Sales: Pipeline, Deals, Targets
- Work: Tasks, Meetings, Activity Timeline
- AI Studio: Company Research, Website Analyzer, Communication Studio, Meeting Summary, Sales Coach
- Proposals: All Proposals, Templates, Approvals
- Insights: My Performance, Team Performance, Reports
- Settings: Workspace, Members & Roles, Pipeline, Fields & Options, Templates, Knowledge Base, AI, Integrations, Audit Log

## Key Screen Patterns
- Data table: column show/hide, sort, filter chips, saved filters, sticky header, row actions menu, bulk select, pagination; মোবাইলে card list।
- Record detail page: Header (নাম, status chip, owner, মূল actions) → Tabs (Overview, Activity, Tasks, Deals, Research, Files) → ডান দিকে Next Action card + AI actions।
- Kanban: stage column-এ count ও total value; card-এ company, deal name, value, owner avatar, expected close, next action; drag করলে server-এ save + optimistic UI + error হলে revert।
- Quick Create modal: Lead ৩০–৪৫ সেকেন্ডের মধ্যে তৈরি করা যাবে (Company name + Contact + Phone/Email + Source + Next follow-up যথেষ্ট)।
- AI Output panel: সবসময় Copy · Edit · Regenerate · Save · (Log as Activity) বাটন; উপরে "AI draft — review before use" লেবেল; source/model/time ছোট করে দেখানো।
- Empty state: ছোট ব্যাখ্যা + একটি primary action (যেমন "Add your first lead" / "Import CSV")।
- Confirmation dialog: destructive action-এ impact ব্যাখ্যাসহ।

## Formatting Standards (Bangladesh)
- Currency: ৳ symbol + Lakh/Crore grouping (৳ 3,50,000)। Dashboard compact: ৳32L, ৳1.2Cr।
- Date: 20 Nov 2026 · Time: 5:23 PM · Default timezone Asia/Dhaka।
- Phone: +880 format normalize (01XXXXXXXXX → +8801XXXXXXXXX)।
- UI language: English (default) + বাংলা toggle (P1, next-intl বা সমমান)। AI output language আলাদাভাবে বাছাই করা যায় (English / বাংলা / Banglish)।

## UX Requirements (মাপা যায় এমন)
- Lead তৈরি ≤ 45 সেকেন্ড।
- Follow-up complete বা reschedule ≤ ২–৩ click/tap।
- Global search একসাথে Company, Contact, Lead, Deal, Proposal খুঁজবে (permission-aware)।
- প্রতিটি Company/Lead/Deal-এ একটি Unified Activity Timeline।
- কোনো form error হলে input হারাবে না।
- Keyboard navigation, visible focus, 44px touch target, accessible label।
- Toast = non-blocking success/error; inline error = field validation।

## Component Rules for Claude Code
- shadcn/ui component ব্যবহার; একই জিনিস দুইবার বানানো নয় — components/shared-এ reusable: DataTable, PageHeader, EntityHeader, StatusChip, MoneyText, DateText, EmptyState, ConfirmDialog, AIOutputPanel, ActivityTimeline, QuickCreate, FilterBar, KanbanBoard।
- প্রতিটি page: loading skeleton, empty state, error boundary, permission-denied view।
- Design প্রথমে Phase 1-এ token + shell + একটি sample page দিয়ে Approve করিয়ে নেবে, তারপর বাকি module।
