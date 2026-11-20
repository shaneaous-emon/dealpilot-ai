import type { PrismaClient } from "@/generated/prisma/client";
import { parseWorkspaceSettings } from "@/lib/permissions";
import { createNotificationIdempotent } from "@/modules/notifications/service";

export interface WorkerCycleSummary {
  dueSoonNotified: number;
  overdueNotified: number;
  staleDealsNotified: number;
}

export async function runWorkerCycle(
  db: PrismaClient,
  now = new Date(),
): Promise<WorkerCycleSummary> {
  const dayKey = now.toISOString().slice(0, 10);
  const in30Min = new Date(now.getTime() + 30 * 60 * 1000);
  const staleCutoffByOrg = new Map<string, { cutoff: Date; staleEnabled: boolean; overdueEnabled: boolean }>();

  const orgs = await db.organization.findMany({
    select: { id: true, settingsJson: true },
  });
  for (const org of orgs) {
    const settings = parseWorkspaceSettings(org.settingsJson);
    staleCutoffByOrg.set(org.id, {
      cutoff: new Date(now.getTime() - settings.staleDealDays * 24 * 60 * 60 * 1000),
      staleEnabled: settings.automations.staleDealAlertEnabled,
      overdueEnabled: settings.automations.overdueTaskAlertEnabled,
    });
  }

  let dueSoonNotified = 0;
  let overdueNotified = 0;
  let staleDealsNotified = 0;

  // 1. Due-soon tasks (due within 30 min)
  const dueSoonTasks = await db.task.findMany({
    where: {
      status: { in: ["open", "in_progress"] },
      dueAt: { gte: now, lte: in30Min },
    },
    take: 200,
  });

  for (const t of dueSoonTasks) {
    const res = await createNotificationIdempotent(db, {
      organizationId: t.organizationId,
      userId: t.assignedToId,
      type: "task_due_soon",
      title: `Task due soon: ${t.title}`,
      body: "Due within 30 minutes.",
      actionUrl: "/tasks",
      dedupeKey: `task-due-soon:${t.id}:${dayKey}`,
    });
    if (res.created) dueSoonNotified++;
  }

  // 2. Overdue tasks
  const overdueTasks = await db.task.findMany({
    where: {
      status: { in: ["open", "in_progress"] },
      dueAt: { lt: now },
    },
    take: 200,
  });

  for (const t of overdueTasks) {
    const cfg = staleCutoffByOrg.get(t.organizationId);
    if (cfg && !cfg.overdueEnabled) continue;

    const res = await createNotificationIdempotent(db, {
      organizationId: t.organizationId,
      userId: t.assignedToId,
      type: "task_overdue",
      title: `Overdue task: ${t.title}`,
      body: "This follow-up task is past its due time.",
      actionUrl: "/tasks?view=overdue",
      dedupeKey: `task-overdue:${t.id}:${dayKey}`,
    });
    if (res.created) overdueNotified++;
  }

  // 3. Stale open deals
  const openDeals = await db.deal.findMany({
    where: { status: "open", deletedAt: null },
    select: {
      id: true,
      organizationId: true,
      ownerId: true,
      name: true,
      lastActivityAt: true,
      updatedAt: true,
    },
    take: 500,
  });

  for (const d of openDeals) {
    const cfg = staleCutoffByOrg.get(d.organizationId);
    if (!cfg || !cfg.staleEnabled) continue;
    const lastTouch = d.lastActivityAt ?? d.updatedAt;
    if (lastTouch.getTime() < cfg.cutoff.getTime()) {
      const res = await createNotificationIdempotent(db, {
        organizationId: d.organizationId,
        userId: d.ownerId,
        type: "stale_deal",
        title: `Stale deal needs follow-up: ${d.name}`,
        body: "No activity recorded within your workspace threshold.",
        actionUrl: `/deals/${d.id}`,
        dedupeKey: `stale-deal:${d.id}:${dayKey}`,
      });
      if (res.created) staleDealsNotified++;
    }
  }

  await db.job.create({
    data: {
      type: "worker_cycle",
      status: "done",
      runAt: now,
      attempts: 1,
      payloadJson: { dueSoonNotified, overdueNotified, staleDealsNotified },
    },
  });

  return { dueSoonNotified, overdueNotified, staleDealsNotified };
}
