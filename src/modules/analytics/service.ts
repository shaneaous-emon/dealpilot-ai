import "server-only";
import { prisma } from "@/lib/db/client";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { hasPermission, requirePermission, type OrgContext } from "@/lib/permissions";
import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import { KPI_DEFINITIONS, type MetricsOverview } from "./constants";

export { KPI_DEFINITIONS, type MetricsOverview };

export function getPeriodBounds(
  period: "this_month" | "last_month" | "this_quarter" | "all",
  timeZone: string,
  now = new Date(),
): { start: Date; end: Date; label: string } {
  if (period === "all") {
    return {
      start: new Date("2020-01-01T00:00:00Z"),
      end: new Date("2099-12-31T23:59:59Z"),
      label: "All Time",
    };
  }
  const zoned = toZonedTime(now, timeZone);
  const year = zoned.getFullYear();
  const month = zoned.getMonth();

  if (period === "last_month") {
    const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59));
    return { start, end, label: "Last Month" };
  }
  if (period === "this_quarter") {
    const qStartMonth = Math.floor(month / 3) * 3;
    const start = new Date(Date.UTC(year, qStartMonth, 1, 0, 0, 0));
    const end = new Date(Date.UTC(year, qStartMonth + 3, 0, 23, 59, 59));
    return { start, end, label: "This Quarter" };
  }
  const start = new Date(Date.UTC(year, month, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59));
  return { start, end, label: "This Month" };
}

export async function getMetricsOverview(
  ctx: OrgContext,
  opts?: {
    scope?: "personal" | "team";
    period?: "this_month" | "last_month" | "this_quarter" | "all";
  },
  db: PrismaClient = prisma,
  now = new Date(),
): Promise<MetricsOverview> {
  requirePermission(ctx, "analytics.personal");
  const requestedScope = opts?.scope ?? (hasPermission(ctx, "analytics.team") ? "team" : "personal");
  const scope: "personal" | "team" =
    requestedScope === "team" && hasPermission(ctx, "analytics.team") ? "team" : "personal";

  const ownerFilter = scope === "personal" ? { ownerId: ctx.userId } : {};
  const { start, end, label } = getPeriodBounds(
    opts?.period ?? "this_month",
    ctx.organization.timezone,
    now,
  );

  const staleCutoff = new Date(
    now.getTime() - ctx.organization.settings.staleDealDays * 24 * 60 * 60 * 1000,
  );

  const todayKey = formatInTimeZone(now, ctx.organization.timezone, "yyyy-MM-dd");

  const [leads, deals, stages, tasks, activities, proposals, targets] = await Promise.all([
    db.lead.findMany({
      where: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        isDemo: false,
        ...ownerFilter,
      },
      select: { id: true, status: true, createdAt: true },
    }),
    db.deal.findMany({
      where: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        isDemo: false,
        ...ownerFilter,
      },
      select: {
        id: true,
        stageId: true,
        status: true,
        amount: true,
        probability: true,
        finalAmount: true,
        lossReason: true,
        lastActivityAt: true,
        updatedAt: true,
        createdAt: true,
        closedAt: true,
      },
    }),
    db.pipelineStage.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { sortOrder: "asc" },
    }),
    db.task.findMany({
      where: {
        organizationId: ctx.organizationId,
        ...(scope === "personal" ? { assignedToId: ctx.userId } : {}),
      },
      select: { id: true, status: true, dueAt: true },
    }),
    db.activity.findMany({
      where: {
        organizationId: ctx.organizationId,
        occurredAt: { gte: start, lte: end },
        ...(scope === "personal" ? { actorId: ctx.userId } : {}),
      },
      select: { activityType: true },
    }),
    db.proposal.findMany({
      where: {
        organizationId: ctx.organizationId,
        ...(scope === "personal" ? { createdById: ctx.userId } : {}),
      },
      select: { id: true, dealId: true, status: true },
    }),
    db.salesTarget.findMany({
      where: {
        organizationId: ctx.organizationId,
        ...(scope === "personal"
          ? { OR: [{ userId: ctx.userId }, { userId: null }] }
          : { userId: null }),
      },
      orderBy: { periodStart: "desc" },
      take: 5,
    }),
  ]);

  const leadsInPeriod = leads.filter((l) => l.createdAt >= start && l.createdAt <= end);
  const newLeads = leadsInPeriod.length;
  const openLeads = leads.filter(
    (l) => !["converted", "disqualified"].includes(l.status),
  ).length;
  const convertedInPeriod = leadsInPeriod.filter((l) => l.status === "converted").length;
  const leadToDealConversion =
    newLeads > 0 ? Math.round((convertedInPeriod / newLeads) * 100) : 0;

  const openDeals = deals.filter((d) => d.status === "open");
  let pipelineVal = new Prisma.Decimal(0);
  let weightedVal = new Prisma.Decimal(0);
  let staleDeals = 0;

  for (const d of openDeals) {
    pipelineVal = pipelineVal.plus(d.amount);
    weightedVal = weightedVal.plus(d.amount.mul(d.probability).div(100));
    const touch = d.lastActivityAt ?? d.updatedAt;
    if (touch < staleCutoff) staleDeals++;
  }

  const closedInPeriod = deals.filter(
    (d) => d.closedAt && d.closedAt >= start && d.closedAt <= end && d.status !== "open",
  );
  const wonInPeriod = closedInPeriod.filter((d) => d.status === "won");
  const lostInPeriod = closedInPeriod.filter((d) => d.status === "lost");

  let wonVal = new Prisma.Decimal(0);
  let cycleDaysTotal = 0;
  for (const w of wonInPeriod) {
    wonVal = wonVal.plus(w.finalAmount ?? w.amount);
    if (w.closedAt) {
      cycleDaysTotal += Math.max(
        0,
        (w.closedAt.getTime() - w.createdAt.getTime()) / (24 * 60 * 60 * 1000),
      );
    }
  }

  const winRate =
    wonInPeriod.length + lostInPeriod.length > 0
      ? Math.round((wonInPeriod.length / (wonInPeriod.length + lostInPeriod.length)) * 100)
      : 0;
  const averageSalesCycleDays =
    wonInPeriod.length > 0 ? Math.round(cycleDaysTotal / wonInPeriod.length) : 0;

  const sentDealIds = new Set(
    proposals.filter((p) => ["sent", "accepted"].includes(p.status)).map((p) => p.dealId),
  );
  const wonDealIds = new Set(deals.filter((d) => d.status === "won").map((d) => d.id));
  const sentWon = Array.from(sentDealIds).filter((id) => wonDealIds.has(id)).length;
  const proposalConversion =
    sentDealIds.size > 0 ? Math.round((sentWon / sentDealIds.size) * 100) : 0;
  const proposalsAwaitingResponse = proposals.filter((p) => p.status === "sent").length;

  const overdueTasks = tasks.filter(
    (t) => ["open", "in_progress"].includes(t.status) && t.dueAt < now,
  ).length;
  const dueTodayTasks = tasks.filter(
    (t) =>
      ["open", "in_progress"].includes(t.status) &&
      formatInTimeZone(t.dueAt, ctx.organization.timezone, "yyyy-MM-dd") === todayKey,
  ).length;
  const dueInPeriod = tasks.filter((t) => t.dueAt >= start && t.dueAt <= end);
  const completedInPeriod = dueInPeriod.filter((t) => t.status === "completed").length;
  const followUpCompletionRate =
    dueInPeriod.length > 0 ? Math.round((completedInPeriod / dueInPeriod.length) * 100) : 0;

  const activeTarget = targets[0]?.targetAmount ?? new Prisma.Decimal(0);
  const targetAttainment = activeTarget.gt(0)
    ? Math.round(wonVal.div(activeTarget).mul(100).toNumber())
    : 0;

  const activitiesByType: Record<string, number> = {};
  for (const a of activities) {
    activitiesByType[a.activityType] = (activitiesByType[a.activityType] ?? 0) + 1;
  }

  const pipelineByStage = stages.map((st) => {
    const stDeals = openDeals.filter((d) => d.stageId === st.id);
    let total = 0;
    let weighted = 0;
    for (const d of stDeals) {
      const amt = Number(d.amount.toFixed(2));
      total += amt;
      weighted += (amt * d.probability) / 100;
    }
    return {
      stageName: st.name,
      count: stDeals.length,
      totalAmount: Math.round(total),
      weightedAmount: Math.round(weighted),
    };
  });

  const lossMap = new Map<string, number>();
  for (const l of deals.filter((d) => d.status === "lost")) {
    const reason = (l.lossReason ?? "Unspecified").split(":")[0]!.trim();
    lossMap.set(reason, (lossMap.get(reason) ?? 0) + 1);
  }
  const lossReasons = Array.from(lossMap.entries()).map(([reason, count]) => ({ reason, count }));

  return {
    scope,
    periodLabel: label,
    kpis: {
      newLeads,
      openLeads,
      activeDeals: openDeals.length,
      pipelineValue: pipelineVal.toFixed(2),
      weightedPipeline: weightedVal.toFixed(2),
      wonValue: wonVal.toFixed(2),
      winRate,
      leadToDealConversion,
      proposalConversion,
      overdueTasks,
      dueTodayTasks,
      followUpCompletionRate,
      averageSalesCycleDays,
      targetAmount: activeTarget.toFixed(2),
      targetAttainment,
      staleDeals,
      proposalsAwaitingResponse,
    },
    activitiesByType,
    pipelineByStage,
    lossReasons,
  };
}

export async function getMyDayData(
  ctx: OrgContext,
  db: PrismaClient = prisma,
  now = new Date(),
) {
  const canTeam = hasPermission(ctx, "analytics.team");
  const todayKey = formatInTimeZone(now, ctx.organization.timezone, "yyyy-MM-dd");

  const [tasks, meetings, noActionLeads, recentActivities] = await Promise.all([
    db.task.findMany({
      where: {
        organizationId: ctx.organizationId,
        assignedToId: ctx.userId,
        status: { in: ["open", "in_progress"] },
      },
      orderBy: { dueAt: "asc" },
      take: 25,
    }),
    db.meeting.findMany({
      where: {
        organizationId: ctx.organizationId,
        status: "scheduled",
        startsAt: { gte: new Date(now.getTime() - 2 * 60 * 60 * 1000) },
      },
      orderBy: { startsAt: "asc" },
      take: 10,
    }),
    db.lead.findMany({
      where: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        status: { notIn: ["converted", "disqualified"] },
        nextFollowUpAt: null,
        ...(canTeam ? {} : { ownerId: ctx.userId }),
      },
      include: { company: { select: { name: true } } },
      take: 8,
    }),
    db.activity.findMany({
      where: { organizationId: ctx.organizationId },
      include: { actor: { select: { name: true } } },
      orderBy: { occurredAt: "desc" },
      take: 8,
    }),
  ]);

  const overdueTasks = tasks.filter((t) => t.dueAt < now);
  const dueTodayTasks = tasks.filter(
    (t) =>
      t.dueAt >= now &&
      formatInTimeZone(t.dueAt, ctx.organization.timezone, "yyyy-MM-dd") === todayKey,
  );
  const upcomingTasks = tasks.filter(
    (t) =>
      t.dueAt >= now &&
      formatInTimeZone(t.dueAt, ctx.organization.timezone, "yyyy-MM-dd") !== todayKey,
  );

  return {
    overdueTasks,
    dueTodayTasks,
    upcomingTasks: upcomingTasks.slice(0, 6),
    meetings,
    noActionLeads,
    recentActivities,
  };
}
