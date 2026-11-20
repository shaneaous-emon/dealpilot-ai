import "server-only";
import { prisma } from "@/lib/db/client";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import {
  parseWorkspaceSettings,
  requirePermission,
  type AutomationConfig,
  type OrgContext,
} from "@/lib/permissions";
import { writeAuditLog } from "@/lib/audit";
import { createNotificationIdempotent } from "@/modules/notifications/service";

export async function updateAutomationConfig(
  ctx: OrgContext,
  input: AutomationConfig,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "settings.manage");
  const org = await db.organization.findUnique({ where: { id: ctx.organizationId } });
  if (!org) throw new AppError("NOT_FOUND", "Workspace not found");

  const current = parseWorkspaceSettings(org.settingsJson);
  const next = {
    ...current,
    automations: {
      leadFirstTouchEnabled: Boolean(input.leadFirstTouchEnabled),
      leadFirstTouchHours: Math.max(1, Math.min(168, Number(input.leadFirstTouchHours) || 24)),
      proposalSentFollowUpEnabled: Boolean(input.proposalSentFollowUpEnabled),
      proposalSentFollowUpDays: Math.max(
        1,
        Math.min(30, Number(input.proposalSentFollowUpDays) || 3),
      ),
      staleDealAlertEnabled: Boolean(input.staleDealAlertEnabled),
      overdueTaskAlertEnabled: Boolean(input.overdueTaskAlertEnabled),
      dailyBriefEnabled: Boolean(input.dailyBriefEnabled),
    },
  };

  return db.$transaction(async (tx) => {
    await tx.organization.update({
      where: { id: org.id },
      data: { settingsJson: next as unknown as Prisma.InputJsonValue },
    });
    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "automations.updated",
      entityType: "organization",
      entityId: org.id,
      metadata: next.automations,
      ip,
    });
    return next.automations;
  });
}

/**
 * Idempotent lead-created first-touch automation rule.
 */
export async function applyLeadCreatedAutomation(
  ctx: OrgContext,
  leadId: string,
  now = new Date(),
  db: PrismaClient = prisma,
) {
  const cfg = ctx.organization.settings.automations;
  if (!cfg.leadFirstTouchEnabled) return { created: false };

  const lead = await db.lead.findFirst({
    where: { id: leadId, organizationId: ctx.organizationId, deletedAt: null },
    include: { company: { select: { name: true } } },
  });
  if (!lead) return { created: false };

  const existing = await db.task.findFirst({
    where: {
      organizationId: ctx.organizationId,
      relatedEntityType: "lead",
      relatedEntityId: lead.id,
      source: "automation",
      title: { startsWith: "First touch:" },
    },
  });
  if (existing) return { created: false };

  const dueAt = new Date(now.getTime() + cfg.leadFirstTouchHours * 60 * 60 * 1000);
  await db.task.create({
    data: {
      organizationId: ctx.organizationId,
      title: `First touch: ${lead.company.name}`,
      type: "follow_up",
      assignedToId: lead.ownerId,
      createdById: ctx.userId,
      dueAt,
      priority: "high",
      relatedEntityType: "lead",
      relatedEntityId: lead.id,
      companyId: lead.companyId,
      source: "automation",
    },
  });

  await createNotificationIdempotent(db, {
    organizationId: ctx.organizationId,
    userId: lead.ownerId,
    type: "lead_first_touch",
    title: `New lead assigned: ${lead.company.name}`,
    body: `First-touch follow-up scheduled in ${cfg.leadFirstTouchHours}h.`,
    actionUrl: `/leads/${lead.id}`,
    dedupeKey: `lead-first-touch:${lead.id}`,
  });

  return { created: true };
}
