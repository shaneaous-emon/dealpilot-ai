import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { listMembers } from "@/modules/workspace/service";
import { listSalesTargets } from "@/modules/sales/service";
import { formatDate } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { TargetsClient } from "@/modules/sales/components/targets-client";

export const metadata: Metadata = {
  title: "Sales Targets",
};

function currentMonthIsoBounds() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const start = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
  return { start, end };
}

export default async function TargetsPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "analytics.personal")) {
    return <PermissionDenied description="You do not have permission to view sales targets." />;
  }

  const canManage = hasPermission(ctx, "analytics.team");
  const [targets, members] = await Promise.all([
    listSalesTargets(ctx),
    canManage ? listMembers(ctx) : Promise.resolve([]),
  ]);
  const { start, end } = currentMonthIsoBounds();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Targets"
        description="Monthly revenue, meeting and proposal goals for individuals and the team."
      />
      <TargetsClient
        targets={targets.map((t) => ({
          id: t.id,
          userName: t.user?.name ?? "Entire Team",
          periodType: t.periodType,
          periodLabel: `${formatDate(t.periodStart, ctx.organization.timezone)} – ${formatDate(
            t.periodEnd,
            ctx.organization.timezone,
          )}`,
          targetAmount: t.targetAmount.toFixed(2),
          targetMeetings: t.targetMeetings,
          targetProposals: t.targetProposals,
        }))}
        members={members.map((m) => ({ id: m.user.id, name: m.user.name }))}
        canManage={canManage}
        defaultStart={start}
        defaultEnd={end}
      />
    </div>
  );
}
