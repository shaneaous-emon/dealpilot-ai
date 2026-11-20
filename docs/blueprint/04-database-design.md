# 04 · Database Design (MySQL 8 + Prisma)

## Global Database Rules
- Engine InnoDB, charset utf8mb4, collation utf8mb4_unicode_ci (বাংলা সমর্থন)।
- Primary key: UUID (CHAR(36), Prisma @default(uuid())); পরে প্রয়োজনে BINARY(16)।
- প্রতিটি tenant-owned table-এ organization_id (NOT NULL, indexed)।
- প্রতিটি table-এ created_at, updated_at; গুরুত্বপূর্ণ record-এ created_by, deleted_at (soft delete), version (optimistic concurrency)।
- Money: DECIMAL(14,2) + currency CHAR(3) (default BDT)। Probability: TINYINT 0–100।
- Timestamps UTC-তে; দেখানোর সময় workspace timezone।
- Foreign key-এ ইচ্ছাকৃত delete behavior: business record-এ RESTRICT/soft delete, child log-এ CASCADE।
- Prisma model নাম PascalCase, table নাম snake_case (@@map)।
- Schema-র source of truth: prisma/schema.prisma + migrations। হাতে phpMyAdmin-এ পরিবর্তন নিষেধ।
- Tenant isolation: Supabase RLS নেই, তাই (১) সব query service layer-এ ctx.organizationId দিয়ে, (২) প্রতিটি entity-র cross-tenant automated test।

## A. Identity, Tenancy & Access
- user (Better Auth): id, name, email (unique, normalized), email_verified, image, created_at, updated_at, status (active/disabled)
- session, account, verification (Better Auth-এর নিজস্ব table — CLI দিয়ে generate)
- organizations: id, name, slug (unique), timezone, default_currency, locale, industry, logo_key, settings_json, created_at
- organization_members: id, organization_id, user_id, role_id, status (invited/active/deactivated), joined_at · UNIQUE(organization_id, user_id)
- roles: id, organization_id (NULL = system preset), key, name, is_system
- permissions: id, key (e.g. leads.create, deals.update_stage, proposals.approve), description
- role_permissions: role_id, permission_id (composite PK)
- invitations: id, organization_id, email, role_id, token_hash, invited_by, expires_at, accepted_at, revoked_at
- user_preferences: user_id, organization_id, language (en/bn), table_settings_json, saved_filters_json

## B. CRM
- companies: id, organization_id, name, normalized_name, website, domain (normalized), industry_id, size_band, country, city, address, linkedin_url, facebook_url, phone, email, owner_id, status (active/archived), description, deleted_at · INDEX(organization_id, domain), INDEX(organization_id, normalized_name)
- contacts: id, organization_id, company_id (nullable), first_name, last_name, designation, email, phone, whatsapp, linkedin_url, preferred_channel (email/phone/whatsapp/linkedin), owner_id, consent_notes, deleted_at · INDEX(organization_id, email), INDEX(organization_id, phone)
- leads: id, organization_id, company_id, primary_contact_id, owner_id, source_id, status (new/contacted/discovery/qualified/nurture/disqualified/converted), health (hot/warm/cold/nurture), estimated_value DECIMAL, currency, service_interest_json, need_summary, budget_range, timeline, decision_process, fit_score (0–100, P1), next_follow_up_at, last_activity_at, converted_deal_id, disqualify_reason, notes, deleted_at · INDEX(organization_id, owner_id, status), INDEX(organization_id, next_follow_up_at)
- lead_sources: id, organization_id, name, source_type (Website Inquiry, LinkedIn, Facebook, Referral, Cold Calling, Email Outreach, Networking Event, Existing Client, Other)
- industries: id, organization_id (NULL = global default), name (Real Estate, Manufacturing, Financial Services, Healthcare, Education, Retail & E-commerce, FMCG, Technology, Telecommunications, Hospitality, Corporate/Conglomerate, Others)
- service_options: id, organization_id, name (Corporate Website, Real Estate Website, E-commerce, Mobile App, Custom Software, ERP, UI/UX, SEO, Digital Marketing, Portal...)
- tags, entity_tags (polymorphic: entity_type + entity_id, server-side validated)
- custom_field_definitions, custom_field_values (P1)

## C. Sales
- pipelines: id, organization_id, name, is_default, is_active
- pipeline_stages: id, organization_id, pipeline_id, name, sort_order, probability_default, is_won, is_lost, required_fields_json
- deals: id, organization_id, pipeline_id, stage_id, company_id, lead_id (nullable), primary_contact_id, owner_id, name, amount DECIMAL(14,2), currency, probability, expected_close_date, service_category_id, status (open/won/lost), closed_at, final_amount, loss_reason, next_action, next_action_at, last_activity_at, requirements_json (problem, scope, technical, budget, timeline, decision criteria), version, deleted_at · INDEX(organization_id, owner_id, stage_id), INDEX(organization_id, status, expected_close_date)
- deal_stage_history: id, organization_id, deal_id, from_stage_id, to_stage_id, changed_by, changed_at
- deal_contacts: id, organization_id, deal_id, contact_id, role_in_deal (decision maker, influencer, technical, finance)
- deal_commercials: id, organization_id, deal_id, approved_amount, discount, internal_cost, margin_note (restricted permission)
- sales_targets: id, organization_id, user_id (nullable = team), period_type (month/quarter), period_start, period_end, target_amount DECIMAL, currency, target_meetings, target_proposals

## D. Activities & Collaboration
- tasks: id, organization_id, title, description, type (follow_up, call, email, whatsapp, meeting, proposal_prep, proposal_submission, internal, requirement_collection, other), assigned_to, created_by, due_at, reminder_at, priority (high/medium/low), status (open/in_progress/completed/cancelled), related_entity_type, related_entity_id, completed_at, source (manual/automation/ai_suggestion) · INDEX(organization_id, assigned_to, status, due_at)
- activities: id, organization_id, actor_id, activity_type (call, email, whatsapp, linkedin, meeting, note, task_update, stage_change, proposal_event, ai_draft, research, integration_event), related_entity_type, related_entity_id, company_id (denormalized for timeline), subject, body, direction (inbound/outbound), occurred_at, metadata_json · INDEX(organization_id, company_id, occurred_at)
- meetings: id, organization_id, title, starts_at, ends_at, timezone, location_or_link, organizer_id, related_entity_type, related_entity_id, agenda, notes, outcome, status (scheduled/completed/cancelled), provider_event_id
- meeting_attendees: id, meeting_id, contact_id, user_id, email
- comments: id, organization_id, entity_type, entity_id, user_id, body (internal discussion)
- notifications: id, organization_id, user_id, type, title, body, action_url, read_at, created_at
- files: id, organization_id, uploaded_by, entity_type, entity_id, storage_key, filename, mime_type, size_bytes

## E. AI & Knowledge
- ai_generations: id, organization_id, user_id, task_key, context_type, context_id, input_summary, output_json, status (draft/approved/discarded/failed), prompt_version, provider, model, approved_by, approved_at
- ai_usage_logs: id, organization_id, user_id, task_key, provider, model, input_tokens, output_tokens, latency_ms, status, error_code, created_at · INDEX(organization_id, user_id, created_at)
- ai_conversations, ai_messages (P1 — contextual chat panel)
- research_reports: id, organization_id, company_id, created_by, website_url, report_json (verified_facts, hypotheses, opportunities, outreach_angle), status (draft/approved), researched_at
- research_sources: id, report_id, source_url, title, retrieved_at, excerpt_hash
- website_audits (P1): id, organization_id, company_id, url, checks_json, pagespeed_json, findings_json, created_at
- knowledge_documents: id, organization_id, title, category (company_profile, service, portfolio, case_study, pricing_guideline, proposal_clause, faq, playbook), version, status (draft/approved), content (text), storage_key, uploaded_by
- knowledge_chunks (P1): id, document_id, chunk_index, content, metadata_json (embedding পরে)
- prompt_templates (optional): id, organization_id, task_key, version, body, is_active — admin-editable prompt

## F. Proposals
- proposal_templates: id, organization_id, name, service_type, sections_json (section key, title, default content, AI-generatable flag), version, is_active
- proposals: id, organization_id, deal_id, template_id, title, proposal_number (e.g. DC-PRP-2026-001), version, status (draft/in_review/approved/sent/accepted/rejected/expired), content_json, subtotal, discount, vat_percent, vat_amount, total_amount DECIMAL, currency, valid_until, pdf_storage_key, created_by, sent_at
- proposal_line_items: id, proposal_id, item_type (page/feature/module/service), title, description, quantity, unit_price DECIMAL, amount DECIMAL, sort_order
- proposal_payment_milestones: id, proposal_id, label (e.g. Work Order), percent, amount, sort_order
- proposal_approvals: id, proposal_id, approver_id, status (pending/approved/rejected), comment, decided_at
- price_catalog (optional): id, organization_id, item_name, item_type, unit_price, notes, is_active — approved pricing reference

## G. Platform
- audit_logs: id, organization_id, actor_id, action, entity_type, entity_id, metadata_json, ip, created_at (append-only)
- jobs: id, organization_id, type, payload_json, status (queued/running/done/failed), run_at, attempts, last_error, correlation_id
- rate_limit_counters (optional): key, window_start, count
- import_batches: id, organization_id, entity_type, filename, total_rows, created_rows, skipped_rows, error_report_json, created_by
- integration_connections, integration_sync_logs, webhook_events (P1/P2 — Tab 14)

## Key Relationships
- Organization → many Members, Companies, Contacts, Leads, Deals, Tasks, Activities, Proposals।
- Company → many Contacts, Leads, Deals, Activities, Research Reports।
- Lead → one Company, one Primary Contact; MVP নিয়ম: একটি Lead convert হয়ে সর্বোচ্চ একটি Deal (converted_deal_id)। একই Company-র নতুন সুযোগ = Company থেকে সরাসরি নতুন Deal।
- Deal → Company (required), Lead (optional), Stage history, Contacts, Tasks, Meetings, Proposals।
- Proposal → Deal; versions + approvals + line items + milestones।
- Activity → polymorphic related entity + company_id যাতে Company timeline এক query-তে আসে।

## Seed Data (Phase 0/1)
- System roles + permissions catalogue।
- Default industries, lead sources, service options।
- Default pipeline "Sales Pipeline" with stages: Requirement Analysis (20%), Proposal Pending (35%), Proposal Sent (50%), Follow-up / Negotiation (70%), Won (100%, is_won), Lost (0%, is_lost)।
- First workspace "Dcastalia Limited" (timezone Asia/Dhaka, BDT) + Owner user (seed script, interactive password)।
- Optional demo data — সব demo record-এ is_demo flag, এক ক্লিকে মুছে ফেলা যাবে।
