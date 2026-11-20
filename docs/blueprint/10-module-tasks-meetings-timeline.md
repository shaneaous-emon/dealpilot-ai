# 10 · Module — Tasks, Follow-ups, Meetings & Activity Timeline
Phase: 4 (Daily Operations) · Priority: P0 · Depends on: CRM, Deals

## Purpose
এটাই DealPilot-এর হৃদয়: কোনো follow-up যেন মিস না হয়, এবং প্রতিটি client-এর সঙ্গে কী হয়েছে তা এক timeline-এ দেখা যায়।

## Scope
- MVP: Tasks (one-off) + reminders, My Tasks / Team Tasks / Overdue / Calendar view, quick complete & reschedule, activity logging (call, email, WhatsApp, LinkedIn, meeting, note), unified timeline, meetings (create, agenda, notes, outcome, next steps), in-app notifications, worker jobs (due soon, overdue)।
- Later: Recurring tasks (P1), bulk task actions (P1), Google Calendar sync (P1), meeting audio upload + transcription (P2), email/push notifications (P1/P2)।

## Task
- Fields: Title, Type (Client Follow-up, Phone Call, Email Follow-up, WhatsApp, Meeting, Proposal Preparation, Proposal Submission, Internal Discussion, Requirement Collection, Other), Related record (company/contact/lead/deal), Assigned to, Due date/time, Reminder, Priority (High/Medium/Low), Status (Open, In Progress, Completed, Cancelled), Description/Notes, Source (manual/automation/AI suggestion)।
- Quick actions: ✓ Complete (optional outcome note → activity), Reschedule (+1 day, +3 days, next week, custom), Snooze।
- "Complete & create next follow-up" — এক ধাপে পরের follow-up তৈরি (BD habit তৈরি করবে)।

## Activity Logging
- Log types: Call (outcome: connected/no answer/busy/call back), Email (subject + summary), WhatsApp (summary), LinkedIn, Meeting, Note।
- Fields: type, direction (inbound/outbound), date/time (default now), related record, summary, outcome, next step (optional → task)।
- Integration ছাড়াও manual logging সবসময় থাকবে (WhatsApp/ফোন কথোপকথন মূলত manual)।
- Conversation-to-CRM (P1, Tab 11): কথোপকথনের নোট paste → AI structured করে (status, requirement, budget, next follow-up) → user review → save।

## Activity Timeline
- Company, Contact, Lead, Deal প্রতিটি পেজে একই component।
- Company timeline-এ তার সব contact, lead, deal-এর activity একসঙ্গে (activities.company_id দিয়ে)।
- Types: call, email, whatsapp, linkedin, meeting, note, task completed/rescheduled, stage change, proposal event, AI draft saved, research saved, integration event।
- Filter: type, user, date। পুরনো দিকে infinite scroll।

## Meetings
- Create: title, date/time, duration, timezone, location/Meet link, attendees (contacts + users), related lead/deal, agenda।
- Before: "Prepare meeting" AI brief (P1, Tab 11)।
- After: notes, decisions, client requirements, objections, our commitments, client commitments, next steps → action items হিসেবে task তৈরি।
- Status: scheduled / completed / cancelled / no-show।
- Calendar view (week/day) Tasks + Meetings একসঙ্গে।
- Recording/transcription শুধু consent ও approved provider সহ (P2)।

## Notifications (in-app)
- Task due in 30 min · Task overdue (assignee; ২৪ ঘণ্টা পর manager optional) · Lead assigned to you · Deal stage changed (owner) · Proposal submitted/approved/rejected · Daily brief ready · Import completed।
- Bell icon + unread count + "Mark all read"; প্রতিটি notification-এ action link।

## Worker Jobs (npm run worker)
- every 5 min: due-soon reminders · every 15 min: overdue detection · daily 08:30 Asia/Dhaka: daily brief (Phase 6 পরে) · daily: stale deal scan।
- Jobs idempotent (একই notification দুবার নয়), retry with backoff, jobs table-এ status।

## Business Rules
- প্রতিটি task-এর একজন assignee ও due date।
- Task complete/reschedule → activity event।
- Lead/Deal-এর next_follow_up_at = সবচেয়ে কাছের open follow-up task (service স্বয়ংক্রিয় sync করবে)।
- Overdue হিসাব workspace timezone অনুযায়ী।
- Meeting summary থেকে CRM update করার আগে user review বাধ্যতামূলক।

## API & Services
- TaskService: create, update, complete, reschedule, cancel, list(views), syncNextFollowUp
- ActivityService: log, listTimeline(entity), listByCompany
- MeetingService: create, update, complete(outcome, actionItems), list(calendar)
- NotificationService: notify, markRead, list · JobRunner (worker)
- /api/v1/tasks · /tasks/:id/complete · /activities · /meetings · /notifications

## Acceptance Criteria
- [ ] Task তৈরি, complete, reschedule ২–৩ click-এ।
- [ ] "Complete & next follow-up" কাজ করে।
- [ ] Overdue task dashboard ও notification-এ সঠিক আসে (timezone test)।
- [ ] Lead/Deal-এর next follow-up স্বয়ংক্রিয় update হয়।
- [ ] Company timeline সব related activity দেখায়।
- [ ] Meeting outcome থেকে action item task তৈরি হয়।
- [ ] Worker বন্ধ করে আবার চালালে duplicate notification হয় না।
- [ ] Mobile-এ My Tasks ও quick complete সহজ।

## Claude Code Prompt — এই Module
```
Read CLAUDE.md, docs/blueprint/04-database-design.md (section D), 10-module-tasks-meetings-timeline.md,
05-design-system-ux.md.

Implement Daily Operations per 10-module-tasks-meetings-timeline.md:
 1) tasks + TaskService (complete, reschedule presets, "complete & create next follow-up",
    syncNextFollowUp on leads/deals)
 2) activities + reusable <ActivityTimeline/> on company/contact/lead/deal pages, manual log dialog
 3) meetings (create, attendees, agenda, outcome -> action-item tasks), calendar week/day view
 4) notifications (bell, unread count, mark read, action links)
 5) worker process (src/worker, npm run worker): jobs table, due-soon, overdue, stale-deal scan;
    idempotent with retry/backoff; document how to run it on Windows and with PM2
 6) My Day section on the dashboard (from 07) using these services
Tests: timezone edge cases for due/overdue, next-follow-up sync, idempotent jobs (run twice),
timeline aggregation by company, e2e: create task -> complete -> next follow-up on mobile viewport.
Run lint/typecheck/tests, update docs, give the Phase report.
```
