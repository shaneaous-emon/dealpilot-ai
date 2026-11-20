import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, Calendar, CheckSquare, Plus, Sparkles } from "lucide-react";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { getMetricsOverview, getMyDayData } from "@/modules/analytics/service";
import { generateDailyBrief } from "@/modules/ai/service";
import { formatBDTCompact } from "@/lib/format/money";
import { formatDateTime } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/shared/status-chip";

export const metadata: Metadata = {
  title: "Dashboard · My Day",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const ctx = await requireOrgContext();
  const sp = await searchParams;
  const canTeam = hasPermission(ctx, "analytics.team");
  const scope = sp.view === "team" && canTeam ? "team" : "personal";

  const [overview, myDay] = await Promise.all([
    getMetricsOverview(ctx, { scope, period: "this_month" }),
    getMyDayData(ctx),
  ]);

  let brief: { headline: string; bullets: { priority: string; summary: string; link: string }[] } | null = null;
  if (ctx.organization.settings.aiEnabled && hasPermission(ctx, "ai.use")) {
    try {
      const b = await generateDailyBrief(ctx, {
        overdueTasks: overview.kpis.overdueTasks,
        dueTodayTasks: overview.kpis.dueTodayTasks,
        staleDeals: overview.kpis.staleDeals,
        openLeads: overview.kpis.openLeads,
        activeDeals: overview.kpis.activeDeals,
      });
      brief = b.data;
    } catch {
      brief = null;
    }
  }

  const cards = [
    { label: "Open Leads", value: String(overview.kpis.openLeads), href: "/leads" },
    { label: "Active Deals", value: String(overview.kpis.activeDeals), href: "/deals" },
    {
      label: "Pipeline Value",
      value: formatBDTCompact(overview.kpis.pipelineValue),
      href: "/pipeline",
    },
    {
      label: "Weighted Pipeline",
      value: formatBDTCompact(overview.kpis.weightedPipeline),
      href: "/pipeline",
    },
    {
      label: "Due Today",
      value: String(overview.kpis.dueTodayTasks),
      href: "/tasks?view=my",
    },
    {
      label: "Overdue Tasks",
      value: String(overview.kpis.overdueTasks),
      href: "/tasks?view=overdue",
      danger: overview.kpis.overdueTasks > 0,
    },
    {
      label: "Proposals Sent",
      value: String(overview.kpis.proposalsAwaitingResponse),
      href: "/proposals",
    },
    {
      label: "Won This Month",
      value: formatBDTCompact(overview.kpis.wonValue),
      href: "/analytics",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${ctx.user.name}`}
        description={`${ctx.organization.name} · ${ctx.organization.timezone} · ${
          scope === "team" ? "Team view" : "My Day"
        }`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canTeam ? (
              <Link href={scope === "team" ? "/dashboard?view=personal" : "/dashboard?view=team"}>
                <Button variant="outline" size="sm">
                  {scope === "team" ? "Switch to My Day" : "Switch to Team View"}
                </Button>
              </Link>
            ) : null}
            {hasPermission(ctx, "leads.write") ? (
              <Link href="/leads">
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Leads
                </Button>
              </Link>
            ) : null}
          </div>
        }
      />

      {/* AI Daily Brief */}
      {brief ? (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--primary)]" />
                <CardTitle>AI Daily Brief</CardTitle>
              </div>
              <StatusChip label="AI summary of live metrics" tone="neutral" />
            </div>
            <CardDescription>{brief.headline}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {brief.bullets.map((b, i) => (
              <Link
                key={i}
                href={b.link}
                className="flex items-center justify-between rounded-[8px] px-2 py-1 hover:bg-[var(--surface-subtle)]"
              >
                <span>• {b.summary}</span>
                <StatusChip
                  label={b.priority}
                  tone={b.priority === "high" ? "danger" : "neutral"}
                />
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href}>
            <Card className="p-4 transition-colors hover:border-[var(--border-strong)]">
              <p className="text-xs font-medium text-[var(--text-secondary)]">{c.label}</p>
              <p
                className={`mt-1 text-2xl font-semibold ${
                  c.danger ? "text-[var(--danger)]" : "text-[var(--text-primary)]"
                }`}
              >
                {c.value}
              </p>
            </Card>
          </Link>
        ))}
      </div>

      {/* My Day & Pipeline Snapshot */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckSquare className="h-4 w-4" />
                <CardTitle>My Day — Tasks &amp; Follow-ups</CardTitle>
              </div>
              <Link href="/tasks" className="text-xs font-medium hover:underline">
                View all →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {myDay.overdueTasks.length === 0 &&
            myDay.dueTodayTasks.length === 0 &&
            myDay.upcomingTasks.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No pending tasks. Schedule follow-ups from your leads or deals.
              </p>
            ) : (
              <>
                {myDay.overdueTasks.map((t) => (
                  <Link
                    key={t.id}
                    href="/tasks?view=overdue"
                    className="flex items-center justify-between rounded-[8px] border border-red-200 bg-[var(--danger-bg)] px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[var(--danger)]">{t.title}</span>
                    <span className="text-[var(--danger)]">
                      Overdue · {formatDateTime(t.dueAt, ctx.organization.timezone)}
                    </span>
                  </Link>
                ))}
                {myDay.dueTodayTasks.map((t) => (
                  <Link
                    key={t.id}
                    href="/tasks"
                    className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-2 text-xs hover:bg-[var(--surface-subtle)]"
                  >
                    <span className="font-medium">{t.title}</span>
                    <span className="text-[var(--text-secondary)]">
                      {formatDateTime(t.dueAt, ctx.organization.timezone)}
                    </span>
                  </Link>
                ))}
                {myDay.upcomingTasks.slice(0, 3).map((t) => (
                  <Link
                    key={t.id}
                    href="/tasks"
                    className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-2 text-xs hover:bg-[var(--surface-subtle)]"
                  >
                    <span>{t.title}</span>
                    <span className="text-[var(--text-secondary)]">
                      {formatDateTime(t.dueAt, ctx.organization.timezone)}
                    </span>
                  </Link>
                ))}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Pipeline Snapshot &amp; Target</CardTitle>
              <Link href="/pipeline" className="text-xs font-medium hover:underline">
                Open Board →
              </Link>
            </div>
            <CardDescription>
              Target Attainment: <strong>{overview.kpis.targetAttainment}%</strong> (Won{" "}
              {formatBDTCompact(overview.kpis.wonValue)} / Target{" "}
              {formatBDTCompact(overview.kpis.targetAmount)})
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {overview.pipelineByStage.map((st) => (
              <div key={st.stageName} className="space-y-1">
                <div className="flex justify-between">
                  <span className="font-medium">
                    {st.stageName} ({st.count})
                  </span>
                  <span>{formatBDTCompact(st.totalAmount)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-sunken)]">
                  <div
                    className="h-full bg-[var(--primary)]"
                    style={{
                      width: `${Math.min(
                        100,
                        Number(overview.kpis.pipelineValue) > 0
                          ? (st.totalAmount / Number(overview.kpis.pipelineValue)) * 100
                          : 0,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* No Next Action Alert */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[var(--warning)]" />
              <CardTitle>Leads Missing Next Action ({myDay.noActionLeads.length})</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {myDay.noActionLeads.length === 0 ? (
              <p className="text-[var(--text-secondary)]">Every active lead has a scheduled follow-up.</p>
            ) : (
              myDay.noActionLeads.map((l) => (
                <Link
                  key={l.id}
                  href={`/leads/${l.id}`}
                  className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-2 hover:bg-[var(--surface-subtle)]"
                >
                  <span className="font-medium">{l.company.name}</span>
                  <StatusChip label="Schedule follow-up" tone="warning" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Upcoming Meetings & Recent Activity */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <CardTitle>Upcoming Meetings &amp; Activity</CardTitle>
              </div>
              <Link href="/meetings" className="text-xs font-medium hover:underline">
                Meetings →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {myDay.meetings.slice(0, 3).map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-2"
              >
                <span className="font-medium">{m.title}</span>
                <span className="text-[var(--text-secondary)]">
                  {formatDateTime(m.startsAt, ctx.organization.timezone)}
                </span>
              </div>
            ))}
            {myDay.recentActivities.slice(0, 4).map((a) => (
              <div key={a.id} className="flex items-center justify-between border-b border-[var(--border)] py-1.5 last:border-0">
                <span className="truncate">{a.subject ?? a.activityType}</span>
                <span className="shrink-0 text-[var(--text-muted)]">
                  {a.actor?.name ?? "System"}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
