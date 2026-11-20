import "server-only";
import { prisma } from "@/lib/db/client";
import type { PrismaClient } from "@/generated/prisma/client";
import type { OrgContext } from "@/lib/permissions";

export async function createNotificationIdempotent(
  db: PrismaClient,
  input: {
    organizationId: string;
    userId: string;
    type: string;
    title: string;
    body?: string | null;
    actionUrl?: string | null;
    dedupeKey?: string | null;
  },
) {
  if (input.dedupeKey) {
    const existing = await db.notification.findFirst({
      where: {
        organizationId: input.organizationId,
        userId: input.userId,
        dedupeKey: input.dedupeKey,
      },
    });
    if (existing) return { created: false, notification: existing };
  }

  const notification = await db.notification.create({
    data: {
      organizationId: input.organizationId,
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      actionUrl: input.actionUrl ?? null,
      dedupeKey: input.dedupeKey ?? null,
    },
  });
  return { created: true, notification };
}

export async function listMyNotifications(
  ctx: OrgContext,
  db: PrismaClient = prisma,
) {
  const [items, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: { organizationId: ctx.organizationId, userId: ctx.userId },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    db.notification.count({
      where: { organizationId: ctx.organizationId, userId: ctx.userId, readAt: null },
    }),
  ]);
  return { items, unreadCount };
}

export async function markAllNotificationsRead(
  ctx: OrgContext,
  db: PrismaClient = prisma,
) {
  await db.notification.updateMany({
    where: { organizationId: ctx.organizationId, userId: ctx.userId, readAt: null },
    data: { readAt: new Date() },
  });
}
