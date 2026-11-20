import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { listLeads } from "@/modules/crm/service";
import { listDeals } from "@/modules/sales/service";
import { listTasks } from "@/modules/tasks/service";
import { formatDateTime, isPastDue } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { TasksClient } from "@/modules/tasks/components/tasks-client";

export const metadata: Metadata = {
  title: "Tasks & Follow-ups",
};

function defaultTomorrowLocal(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 16);
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const ctx = await requireOrgContext();
  const sp = await searchParams;
  const view = (["my", "team", "overdue", "completed"].includes(sp.view ?? "")
    ? sp.view
    : "my") as "my" | "team" | "overdue" | "completed";

  const [tasks, leads, deals] = await Promise.all([
    listTasks(ctx, view),
    hasPermission(ctx, "leads.read_own") || hasPermission(ctx, "leads.read_all")
      ? listLeads(ctx)
      : Promise.resolve([]),
    hasPermission(ctx, "deals.write") || hasPermission(ctx, "deals.read_all")
      ? listDeals(ctx, { status: "open" })
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks & Follow-ups"
        description="Stay on top of calls, WhatsApp check-ins and proposal follow-ups."
      />
      <TasksClient
        tasks={tasks.map((t) => ({
          id: t.id,
          title: t.title,
          type: t.type,
          priority: t.priority,
          status: t.status,
          dueAtIso: t.dueAt.toISOString(),
          dueAtLabel: formatDateTime(t.dueAt, ctx.organization.timezone),
          isOverdue: t.status !== "completed" && isPastDue(t.dueAt),
          assigneeName: t.assignedTo.name,
        }))}
        leads={leads.slice(0, 50).map((l) => ({ id: l.id, label: l.company.name }))}
        deals={deals.slice(0, 50).map((d) => ({ id: d.id, label: d.name }))}
        activeView={view}
        canWrite={hasPermission(ctx, "tasks.write")}
        canSeeTeam={hasPermission(ctx, "tasks.read_team")}
        defaultDueLocal={defaultTomorrowLocal()}
      />
    </div>
  );
}
