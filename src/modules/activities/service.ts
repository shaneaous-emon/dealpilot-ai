import "server-only";
import { prisma } from "@/lib/db/client";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { requirePermission, type OrgContext } from "@/lib/permissions";
import { z } from "zod";

export const logActivitySchema = z.object({
  activityType: z.enum([
    "call",
    "email",
    "whatsapp",
    "linkedin",
    "meeting",
    "note",
    "task_update",
    "stage_change",
    "proposal_event",
    "ai_draft",
    "research",
    "integration_event",
  ]),
  relatedEntityType: z.enum(["company", "contact", "lead", "deal", "proposal"]),
  relatedEntityId: z.string().uuid(),
  companyId: z.string().uuid().optional().nullable(),
  subject: z.string().trim().min(1).max(255).optional().nullable(),
  body: z.string().trim().max(4000).optional().nullable(),
  direction: z.enum(["inbound", "outbound"]).optional().nullable(),
  occurredAt: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type LogActivityInput = z.infer<typeof logActivitySchema>;

export async function logActivity(
  ctx: OrgContext,
  rawInput: LogActivityInput,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "tasks.write");
  const input = logActivitySchema.parse(rawInput);

  let resolvedCompanyId = input.companyId ?? null;
  if (!resolvedCompanyId) {
    if (input.relatedEntityType === "company") {
      resolvedCompanyId = input.relatedEntityId;
    } else if (input.relatedEntityType === "lead") {
      const lead = await db.lead.findFirst({
        where: { id: input.relatedEntityId, organizationId: ctx.organizationId },
        select: { companyId: true },
      });
      resolvedCompanyId = lead?.companyId ?? null;
    } else if (input.relatedEntityType === "deal") {
      const deal = await db.deal.findFirst({
        where: { id: input.relatedEntityId, organizationId: ctx.organizationId },
        select: { companyId: true },
      });
      resolvedCompanyId = deal?.companyId ?? null;
    } else if (input.relatedEntityType === "contact") {
      const contact = await db.contact.findFirst({
        where: { id: input.relatedEntityId, organizationId: ctx.organizationId },
        select: { companyId: true },
      });
      resolvedCompanyId = contact?.companyId ?? null;
    }
  }

  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();

  return db.$transaction(async (tx) => {
    const activity = await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        activityType: input.activityType,
        relatedEntityType: input.relatedEntityType,
        relatedEntityId: input.relatedEntityId,
        companyId: resolvedCompanyId,
        subject: input.subject || null,
        body: input.body || null,
        direction: input.direction || null,
        occurredAt,
        metadataJson: input.metadata
          ? (input.metadata as unknown as Prisma.InputJsonValue)
          : undefined,
      },
      include: {
        actor: { select: { id: true, name: true } },
      },
    });

    if (input.relatedEntityType === "lead") {
      await tx.lead.updateMany({
        where: { id: input.relatedEntityId, organizationId: ctx.organizationId },
        data: { lastActivityAt: occurredAt },
      });
    } else if (input.relatedEntityType === "deal") {
      await tx.deal.updateMany({
        where: { id: input.relatedEntityId, organizationId: ctx.organizationId },
        data: { lastActivityAt: occurredAt },
      });
    }

    return activity;
  });
}

export async function listTimeline(
  ctx: OrgContext,
  params: { entityType: "company" | "contact" | "lead" | "deal"; entityId: string; activityType?: string },
  db: PrismaClient = prisma,
) {
  const where: Prisma.ActivityWhereInput =
    params.entityType === "company"
      ? {
          organizationId: ctx.organizationId,
          OR: [
            { companyId: params.entityId },
            { relatedEntityType: "company", relatedEntityId: params.entityId },
          ],
          ...(params.activityType ? { activityType: params.activityType } : {}),
        }
      : {
          organizationId: ctx.organizationId,
          relatedEntityType: params.entityType,
          relatedEntityId: params.entityId,
          ...(params.activityType ? { activityType: params.activityType } : {}),
        };

  return db.activity.findMany({
    where,
    include: {
      actor: { select: { id: true, name: true } },
    },
    orderBy: { occurredAt: "desc" },
    take: 100,
  });
}
