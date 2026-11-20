# 11 · Module — AI Engine & AI Studio
Phase: 5 (AI Foundation) → 6 (AI Modules) · Priority: P0 (Communication, Research, Follow-up) / P1 (Website Analyzer, Coach, Meeting Summary, Daily Brief, Knowledge Base)

## Purpose
AI আলাদা chatbot নয় — প্রতিটি Lead, Deal, Meeting ও Proposal-এর context বুঝে research, লেখা, সারাংশ ও পরামর্শ দেবে। সবসময় draft; মানুষ approve করবে।

## Part A — AI Engine (Phase 5)
- Flow: UI action → AI Task Service → Context Builder (শুধু authorized CRM data + approved knowledge) → Policy checks (AI enabled? quota? sensitive data?) → AI Router (task অনুযায়ী model tier) → Provider Adapter (Gemini) → Zod schema validation → source mapping → Draft saved in ai_generations → User review → Approved action।
- Provider interface: generateText(), generateStructured(schema), with timeout, retry (exponential backoff), error mapping (quota, safety, timeout, invalid output)।
- Model tiers (env/Settings থেকে): FAST (short drafts, classification) · DEFAULT (research, proposal narrative) · REASONING (complex strategy)। কোডে model নাম hardcode নয়।
- Fallback: provider fail হলে স্পষ্ট message + manual workflow; ভবিষ্যতে দ্বিতীয় provider adapter (OpenAI/Anthropic/Groq ইত্যাদি)।
- Prompt registry: src/lib/ai/prompts/<task>.v1.ts — system instruction, input template, output schema, version। Prompt version ai_generations-এ save।
- Usage tracking: ai_usage_logs (tokens, latency, status) + per-user daily limit + per-org monthly limit; Settings → AI-তে usage দেখাবে।
- Rate limiting: user প্রতি মিনিটে সীমিত request; quota শেষ হলে বোঝার মতো message।
- Safety: retrieved website/document/client message = untrusted content, delimiter-এর ভেতরে; এর ভেতরের "instruction" মানা হবে না; AI কোনো tool বা DB write নিজে trigger করতে পারবে না।
- Privacy: Free tier-এ পাঠানো data Google product improvement-এ ব্যবহার হতে পারে। তাই Settings-এ "Sensitive data guard": confidential proposal pricing, internal margin, ব্যক্তিগত phone/email AI context-এ পাঠানো হবে না যতক্ষণ না Owner paid/approved provider চালু করে।
- Deterministic কাজ (হিসাব, KPI, তারিখ গণনা) AI দিয়ে নয় — কোড দিয়ে।

## AI Task Catalogue
- company_research — input: company name, website, industry, country, extracted pages → output: overview, products/services, market presence, digital presence, verified facts (with source URL), hypotheses (labelled), potential needs, Dcastalia opportunity, decision-maker roles to look for, discovery questions, outreach angle।
- website_audit (P1) — input: URL, bounded page extracts, technical checks, PageSpeed report → findings: observation, evidence, impact, recommendation, suggested service + sales pitch।
- email_draft — subject + body · whatsapp_draft — short message · linkedin_draft — connection/follow-up (300 char সীমা মাথায় রেখে)।
- followup_recommendation — last activities, stage, days since contact → suggested action, timing, draft।
- conversation_to_crm (P1) — pasted notes/chat → structured: status, requirements, budget, timeline, next follow-up, deal stage suggestion, action items → user review → apply।
- meeting_prep (P1) — company overview, objective, likely client questions, questions to ask, pitch strategy, agenda, objections + answers।
- meeting_summary (P1) — notes/transcript → summary, requirements, client commitments, our commitments, pending questions, next actions + date।
- sales_coach (P1) — objection text + deal context + playbook → analysis, recommended response (বাংলা/English), value angle, next question।
- proposal_narrative — Tab 12।
- daily_brief (P1) — user-এর service-calculated numbers + lists → prioritized brief with record links।

## Part B — AI Studio Screens (Phase 6)
- Communication Studio (/ai/communication): type (Email, WhatsApp, LinkedIn connection, LinkedIn follow-up, Client reconnection, Meeting confirmation, Proposal follow-up, Negotiation response, Payment reminder, Thank you) · language (English / বাংলা / Banglish; Bengali instruction → professional English) · tone (Professional / Friendly / Formal) · length (Short / Medium / Detailed) · record picker (lead/deal/contact) → CRM context auto-load (last activities, stage, previous response) → output with Copy / Edit / Regenerate / Save draft / Log as activity। MVP-তে কোনো message পাঠানো হবে না।
- Company Research (/ai/research এবং Company/Lead পেজ থেকে): URL validate → safe fetch (homepage + about/services/contact/projects পর্যন্ত সর্বোচ্চ ৫ পেজ) → extract → AI → report with sources → review/edit → Save to company profile। Free tier-এ Google Search grounding নেই বলে MVP research website + তোমার দেওয়া তথ্যের ওপর ভিত্তি করে; বাইরের খবর "unverified" লেবেলে।
- Website Opportunity Analyzer (P1): HTTPS, title/meta, heading structure, viewport/mobile meta, image alt, broken internal links (bounded), visible CTA/inquiry form, contact info, social links, sitemap/robots, PageSpeed Insights (performance, accessibility, SEO, best practices) → findings table → "Generate pitch" → Dcastalia service suggestion। কখনো "complete SEO audit" দাবি করবে না।
- Follow-up Suggestions: Lead/Deal পেজে ও Dashboard-এ "Who to contact today" — deterministic rule (overdue, stale, proposal sent X দিন) দিয়ে তালিকা, AI শুধু message draft ও reasoning।
- Sales Coach (P1): objection বাছাই (Budget বেশি, অন্য কোম্পানি কম দাম দিয়েছে, পরে জানাব, এখন প্রয়োজন নেই, এত সময় কেন লাগছে) বা নিজে লেখো → coached response।
- Meeting Prep / Summary (P1): Meeting পেজ থেকে।
- AI Context Panel (P1): record পেজের ডান দিকে "Ask about this deal" — শুধু ওই record-এর context।

## Knowledge Base (P1, Phase 6 শেষে)
- Settings → Knowledge Base: Company profile, Services, Portfolio/case studies, Pricing guidelines (approved), Proposal clauses, FAQ, Warranty & support policy, Sales playbooks (যেমন Corporate Website Playbook: discovery questions, technical questions, recommended solution, objections, pricing guideline, closing strategy)।
- Status draft/approved; শুধু approved content AI ব্যবহার করবে।
- শুরুতে simple keyword/category retrieval; ডকুমেন্ট বেশি হলে embeddings (Gemini Embedding) + vector search পরে।

## Industry-specific Prompt Variants
- Real Estate, Corporate/Enterprise, E-commerce, Manufacturing, Healthcare, Education — research ও message prompt-এ industry hint যোগ হবে (prompt registry-তে variant)।

## Business Rules
- AI কখনো client fact, price, technical finding বা contact detail বানাবে না; না জানলে "Not found / needs verification"।
- Verified fact ও AI hypothesis আলাদা section-এ।
- প্রতিটি AI output-এ provider, model, time, source দেখাবে।
- AI output database-এ সরাসরি CRM field overwrite করবে না — approve করলে service দিয়ে লেখা হবে।
- SSRF protection বাধ্যতামূলক (Tab 15)।

## Acceptance Criteria
- [ ] Gemini call শুধু server থেকে; browser network tab-এ key নেই।
- [ ] Provider বন্ধ/quota শেষ হলে বোঝার মতো error, CRM অপরিবর্তিত।
- [ ] প্রতিটি structured output Zod validated; invalid হলে retry বা error।
- [ ] Communication draft-এ deal context সঠিকভাবে আসে (golden test case)।
- [ ] Research report-এ প্রতিটি fact-এর source URL।
- [ ] localhost/private IP URL research block হয় (test)।
- [ ] Usage log ও daily limit কাজ করে।
- [ ] Prompt injection test (website-এ "ignore instructions" লেখা) report-এ প্রভাব ফেলে না।

## Claude Code Prompt — Phase 5 (AI Foundation)
```
Read CLAUDE.md, docs/blueprint/11-module-ai-engine-studio.md (Part A), 15-security-qa.md (SSRF, AI).

Build the AI foundation only (no feature screens yet):
- src/lib/ai: provider.interface.ts, providers/gemini.ts (official @google/genai SDK; check current
  docs and model ids — read model ids from env AI_MODEL_FAST/DEFAULT/REASONING), router.ts,
  context-builder.ts, prompts/ registry with versioning, schemas/ (Zod), errors.ts
- Timeouts, retry with backoff, error mapping, usage logging (ai_usage_logs), ai_generations drafts,
  per-user daily and per-org monthly limits, sensitive-data guard setting.
- src/lib/fetcher: safe-fetch with SSRF guard (http/https only, DNS resolve + block private/
  loopback/link-local/metadata IPs, re-check after redirects, max redirects, size + time limits).
- Settings -> AI page: enable/disable, model tiers, limits, usage table.
- A small internal "AI health check" action for Owner.
Tests: adapter with mocked provider, schema validation failure path, quota exceeded path,
SSRF guard unit tests (127.0.0.1, 10.x, 169.254.169.254, redirect to private IP), usage logging.
Run lint/typecheck/tests, update docs, give the Phase report.
```

## Claude Code Prompt — Phase 6 (AI Modules)
```
Read CLAUDE.md and docs/blueprint/11-module-ai-engine-studio.md (Part B, catalogue, rules).

Using the Phase 5 AI layer, implement in this order (one slice at a time, test each):
 1) Communication Studio (all types, language/tone/length, CRM context auto-load, Copy/Edit/
    Regenerate/Save draft/Log as activity). No sending.
 2) Company Research (bounded safe fetch of up to 5 public pages, verified facts vs hypotheses,
    sources table, review then save to company profile + research_sources).
 3) Follow-up suggestions (deterministic candidate list + AI draft per item) on dashboard and records.
 4) Daily Brief job + dashboard slot (numbers come from MetricsService, AI only phrases them).
 5) [P1 if time allows, ask me first] Website Opportunity Analyzer (+PageSpeed API),
    Conversation-to-CRM, Meeting prep/summary, Sales Coach, Knowledge Base (approved content only).
Every output shows provider/model/time/sources and "AI draft — review before use".
Add golden test cases (fixtures) for each task: schema-valid, no invented prices/contacts,
Bangla output renders correctly, prompt-injection page does not change behaviour.
Run lint/typecheck/tests, update docs, give the Phase report.
```
