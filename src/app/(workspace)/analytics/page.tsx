import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { getMetricsOverview } from "@/modules/analytics/service";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { AnalyticsClient } from "@/modules/analytics/components/analytics-client";

export const metadata: Metadata = {
  title: "Analytics & Reports",
};

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string; period?: string }>;
}) {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "analytics.personal")) {
    return <PermissionDenied description="You do not have permission to view analytics." />;
  }

  const sp = await searchParams;
  const canTeam = hasPermission(ctx, "analytics.team");
  const scope = sp.scope === "personal" ? "personal" : canTeam ? "team" : "personal";
  const period = (["this_month", "last_month", "this_quarter", "all"].includes(sp.period ?? "")
    ? sp.period
    : "this_month") as "this_month" | "last_month" | "this_quarter" | "all";

  const overview = await getMetricsOverview(ctx, { scope, period });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Reports"
        description={`Real-time KPI metrics computed via MetricsService (${overview.periodLabel}).`}
      />
      <AnalyticsClient overview={overview} canTeam={canTeam} activePeriod={period} />
    </div>
  );
}
