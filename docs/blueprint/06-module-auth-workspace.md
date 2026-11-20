# 06 · Module — Auth, Workspace & Roles
Phase: 1 (Foundation) · Priority: P0 · Depends on: Phase 0 setup

## Purpose
নিরাপদ login, team invitation, workspace (organization) ও role-based permission — বাকি সব module এর ওপর দাঁড়িয়ে থাকবে। এখানে ভুল হলে পরে সব data ঝুঁকিতে।

## Scope
- MVP: Email + password login (Better Auth), logout, forgot/reset password, invitation-only signup (public self-registration বন্ধ), workspace setup, member list, invite/resend/revoke, role change, deactivate, preset roles + permission catalogue, active organization resolver, audit log for access events, App shell (sidebar/topbar/bottom nav)।
- Later: Google OAuth sign-in (P1), granular custom roles UI (P1), 2FA (P1), SSO/SAML (P2), multiple workspace switcher UI (যখন দরকার)।

## Screens
- /login — email, password, show/hide, loading state, error message, "Forgot password"।
- /reset-password — request + token দিয়ে নতুন password।
- /invite/[token] — token, expiry ও email মিলিয়ে দেখা; account তৈরি বা existing account যুক্ত; expired/revoked হলে recovery message।
- /setup (প্রথমবার) — workspace name, timezone (Asia/Dhaka), currency (BDT), industry, logo (optional), starter pipeline।
- /settings/workspace — profile, logo, timezone, currency, locale, AI on/off, BD visibility rule (all records বা own records)।
- /settings/members — list (name, email, role, status, last active), Invite dialog, role change, deactivate, resend invite, copy invite link।
- /settings/audit — audit log (Owner only)।

## Data
- user, session, account, verification (Better Auth) · organizations · organization_members · roles · permissions · role_permissions · invitations · audit_logs · user_preferences।

## Business Rules
- প্রথম Owner তৈরি হবে seed/setup script দিয়ে; এরপর শুধু invitation দিয়ে নতুন member।
- Invitation token raw অবস্থায় database-এ থাকবে না — শুধু hash; মেয়াদ ৭ দিন; একবার ব্যবহারযোগ্য।
- Development-এ email পাঠানোর provider না থাকলে invite link UI-তে copy করার অপশন (তুমি WhatsApp/Email-এ পাঠাবে)।
- Active organization সবসময় server-এ session + membership থেকে resolve; request-এ আসা organizationId উপেক্ষা।
- Deactivated member login করতে পারবে না, কিন্তু তার তৈরি record মুছবে না; তার lead/task reassign করার অপশন।
- শেষ Owner-কে demote বা deactivate করা যাবে না।
- Login, invite, reset endpoint-এ rate limit (যেমন ৫ বার/১৫ মিনিট/IP+email)।
- Session cookie: HttpOnly, Secure (production), SameSite=Lax; state-changing request-এ CSRF সুরক্ষা (Server Actions + origin check)।
- Audit: invitation, role change, deactivate, settings change, login failure spike।

## Permission Keys (catalogue)
- workspace.manage · members.invite · members.manage · roles.manage
- companies.read · companies.write · contacts.read · contacts.write
- leads.read_all · leads.read_own · leads.write · leads.assign · leads.import · leads.export
- deals.read_all · deals.write · deals.update_stage · deals.view_commercials
- tasks.read_team · tasks.write
- ai.use · ai.settings
- proposals.read · proposals.write · proposals.approve · pricing.manage
- analytics.personal · analytics.team
- integrations.manage · audit.read · settings.manage

## API & Services
- AuthService (Better Auth handler at /api/auth/[...all])
- getOrgContext(request) → { userId, organizationId, role, permissions } — সব জায়গায় একমাত্র উৎস।
- requirePermission(ctx, key) · canAccessRecord(ctx, record)
- WorkspaceService.setup / update · MemberService.invite / acceptInvite / changeRole / deactivate / resendInvite / revokeInvite
- /api/v1/me · /api/v1/workspace · /api/v1/members · /api/v1/invitations

## AI Touchpoints
- নেই (এই module-এ AI নয়)। শুধু Settings → AI on/off flag এখানে থাকবে।

## Acceptance Criteria
- [ ] Owner seed দিয়ে তৈরি হয় এবং login করতে পারে।
- [ ] Owner invite পাঠায় → invited user link দিয়ে account বানিয়ে workspace-এ ঢোকে।
- [ ] Expired/revoked invite কাজ করে না এবং পরিষ্কার message দেখায়।
- [ ] Role অনুযায়ী menu ও action দেখায়, এবং URL/API সরাসরি hit করলেও server 403 দেয়।
- [ ] Organization A-র user Organization B-র কোনো record ID দিয়ে পড়তে/লিখতে পারে না (automated test)।
- [ ] Deactivated user login করতে পারে না।
- [ ] Login rate limit কাজ করে।
- [ ] App shell desktop ও mobile (bottom nav) দুটোতেই কাজ করে।
- [ ] Audit log-এ invite/role change দেখা যায়।

## Claude Code Prompt — এই Module
```
Read CLAUDE.md, docs/blueprint/02-tech-stack-architecture.md, 04-database-design.md (section A),
05-design-system-ux.md and 06-module-auth-workspace.md.

Implement the "Auth, Workspace & Roles" module exactly as specified in 06-module-auth-workspace.md.
- Use Better Auth (email+password) with the Prisma adapter, per the installed version's docs.
- Our own tenancy tables: organizations, organization_members, roles, permissions,
  role_permissions, invitations, audit_logs, user_preferences.
- Build getOrgContext(), requirePermission(), canAccessRecord() in src/lib and use them everywhere.
- Invitation-only signup; first Owner via an interactive seed/setup script.
- Build the app shell (sidebar, top bar, mobile bottom nav) with the design tokens from 05.
- Screens: /login, /reset-password, /invite/[token], /setup, /settings/workspace,
  /settings/members, /settings/audit — with loading/empty/error/permission states.
- Rate-limit login/invite/reset. Audit invitations, role changes, deactivations, settings changes.
Tests (must pass before you report done):
- unit: permission checks, token hashing/expiry
- integration: cross-tenant read/write denied for organizations/members/invitations
- e2e (Playwright): owner login -> invite -> accept -> member sees correct menu; deactivated user blocked
Then run lint, typecheck, tests; update docs/PROGRESS.md and CHANGELOG.md; give me the Phase report.
Do NOT start CRM modules.
```
