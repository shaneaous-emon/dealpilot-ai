import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import type { PrismaClient } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { requirePermission, type OrgContext } from "@/lib/permissions";
import { syncNextFollowUp } from "@/modules/tasks/service";

export const createMeetingSchema = z.object({
  title: z.string().trim().min(2).max(255),
  startsAt: z.string(),
  endsAt: z.string(),
  locationOrLink: z.string().trim().max(255).optional().nullable(),
  relatedEntityType: z.enum(["company", "lead", "deal"]).optional().nullable(),
  relatedEntityId: z.string().uuid().optional().nullable(),
  companyId: z.string().uuid().optional().nullable(),
  agenda: z.string().trim().max(2000).optional().nullable(),
});

export const completeMeetingSchema = z.object({
  meetingId: z.string().uuid(),
  outcome: z.string().trim().min(1).max(4000),
  notes: z.string().trim().max(4000).optional().nullable(),
  actionItemTitle: z.string().trim().max(255).optional().nullable(),
  actionItemDueAt: z.string().optional().nullable(),
});

export async function listMeetings(ctx: OrgContext, db: PrismaClient = prisma) {
  return db.meeting.findMany({
    where: { organizationId: ctx.organizationId },
    include: { organizer: { select: { id: true, name: true } } },
    orderBy: { startsAt: "asc" },
    take: 100,
  });
}

export async function createMeeting(
  ctx: OrgContext,
  rawInput: z.infer<typeof createMeetingSchema>,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "tasks.write");
  const input = createMeetingSchema.parse(rawInput);

  return db.meeting.create({
    data: {
      organizationId: ctx.organizationId,
      title: input.title,
      startsAt: new Date(input.startsAt),
      endsAt: new Date(input.endsAt),
      timezone: ctx.organization.timezone,
      locationOrLink: input.locationOrLink || null,
      organizerId: ctx.userId,
      relatedEntityType: input.relatedEntityType || null,
      relatedEntityId: input.relatedEntityId || null,
      companyId: input.companyId || null,
      agenda: input.agenda || null,
    },
  });
}

export async function completeMeeting(
  ctx: OrgContext,
  rawInput: z.infer<typeof completeMeetingSchema>,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "tasks.write");
  const input = completeMeetingSchema.parse(rawInput);

  const meeting = await db.meeting.findFirst({
    where: { id: input.meetingId, organizationId: ctx.organizationId },
  });
  if (!meeting) throw new AppError("NOT_FOUND", "Meeting not found");

  return db.$transaction(async (tx) => {
    const updated = await tx.meeting.update({
      where: { id: meeting.id },
      data: {
        status: "completed",
        outcome: input.outcome,
        notes: input.notes || meeting.notes,
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        activityType: "meeting",
        relatedEntityType: meeting.relatedEntityType ?? "company",
        relatedEntityId: meeting.relatedEntityId ?? meeting.id,
        companyId: meeting.companyId,
        subject: `Meeting completed: ${meeting.title}`,
        body: input.outcome,
      },
    });

    let actionTask = null;
    if (input.actionItemTitle?.trim()) {
      const dueAt = input.actionItemDueAt
        ? new Date(input.actionItemDueAt)
        : new Date(Date.now() + 24 * 60 * 60 * 1000);
      actionTask = await tx.task.create({
        data: {
          organizationId: ctx.organizationId,
          title: input.actionItemTitle.trim(),
          type: "follow_up",
          assignedToId: ctx.userId,
          createdById: ctx.userId,
          dueAt,
          relatedEntityType: meeting.relatedEntityType,
          relatedEntityId: meeting.relatedEntityId,
          companyId: meeting.companyId,
          source: "manual",
        },
      });
      await syncNextFollowUp(
        tx,
        ctx.organizationId,
        meeting.relatedEntityType,
        meeting.relatedEntityId,
      );
    }

    return { meeting: updated, actionTask };
  });
}
