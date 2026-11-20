import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { listMeetings } from "@/modules/meetings/service";
import { formatDateTime } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { MeetingsClient } from "@/modules/meetings/components/meetings-client";

export const metadata: Metadata = {
  title: "Meetings",
};

function defaultMeetingBounds() {
  const s = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const e = new Date(s.getTime() + 60 * 60 * 1000);
  return { start: s.toISOString().slice(0, 16), end: e.toISOString().slice(0, 16) };
}

export default async function MeetingsPage() {
  const ctx = await requireOrgContext();
  const meetings = await listMeetings(ctx);
  const { start, end } = defaultMeetingBounds();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meetings"
        description="Schedule discovery calls, demos and capture action items."
      />
      <MeetingsClient
        meetings={meetings.map((m) => ({
          id: m.id,
          title: m.title,
          startsAtLabel: formatDateTime(m.startsAt, ctx.organization.timezone),
          locationOrLink: m.locationOrLink,
          status: m.status,
          agenda: m.agenda,
          outcome: m.outcome,
          organizerName: m.organizer.name,
        }))}
        canWrite={hasPermission(ctx, "tasks.write")}
        defaultStartLocal={start}
        defaultEndLocal={end}
      />
    </div>
  );
}
