import "server-only";
import { prisma } from "@/lib/db/client";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import {
  canAccessRecord,
  hasPermission,
  requirePermission,
  type OrgContext,
} from "@/lib/permissions";
import { writeAuditLog } from "@/lib/audit";
import {
  convertLeadToDealSchema,
  createDealSchema,
  updateDealSchema,
  updateDealStageSchema,
  updateStageSchema,
  upsertCommercialsSchema,
  upsertTargetSchema,
  type ConvertLeadToDealInput,
  type CreateDealInput,
  type UpdateDealInput,
  type UpdateDealStageInput,
  type UpsertCommercialsInput,
  type UpsertTargetInput,
} from "./schemas";

const DEFAULT_STAGE_DEFS = [
  { name: "Requirement Analysis", sortOrder: 1, probabilityDefault: 20, isWon: false, isLost: false },
  { name: "Proposal Pending", sortOrder: 2, probabilityDefault: 35, isWon: false, isLost: false },
  { name: "Proposal Sent", sortOrder: 3, probabilityDefault: 50, isWon: false, isLost: false },
  { name: "Follow-up / Negotiation", sortOrder: 4, probabilityDefault: 70, isWon: false, isLost: false },
  { name: "Won", sortOrder: 5, probabilityDefault: 100, isWon: true, isLost: false },
  { name: "Lost", sortOrder: 6, probabilityDefault: 0, isWon: false, isLost: true },
];

export async function ensureDefaultPipeline(
  ctx: OrgContext,
  db: PrismaClient = prisma,
) {
  let pipeline = await db.pipeline.findFirst({
    where: { organizationId: ctx.organizationId, isDefault: true, isActive: true },
    include: { stages: { orderBy: { sortOrder: "asc" } } },
  });

  if (!pipeline) {
    pipeline = await db.pipeline.create({
      data: {
        organizationId: ctx.organizationId,
        name: "Sales Pipeline",
        isDefault: true,
        isActive: true,
        stages: {
          create: DEFAULT_STAGE_DEFS.map((s) => ({
            organizationId: ctx.organizationId,
            ...s,
          })),
        },
      },
      include: { stages: { orderBy: { sortOrder: "asc" } } },
    });
  }

  return pipeline;
}

export async function updatePipelineStages(
  ctx: OrgContext,
  stages: { id: string; name: string; probabilityDefault: number; sortOrder: number }[],
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "settings.manage");
  const parsed = stages.map((s) => updateStageSchema.parse(s));

  return db.$transaction(async (tx) => {
    for (const st of parsed) {
      const existing = await tx.pipelineStage.findFirst({
        where: { id: st.id, organizationId: ctx.organizationId },
      });
      if (!existing) throw new AppError("NOT_FOUND", "Pipeline stage not found");

      await tx.pipelineStage.update({
        where: { id: st.id },
        data: {
          name: st.name,
          probabilityDefault: existing.isWon ? 100 : existing.isLost ? 0 : st.probabilityDefault,
          sortOrder: st.sortOrder,
        },
      });
    }

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "pipeline.stages_updated",
      entityType: "pipeline",
      metadata: { stageCount: parsed.length },
      ip,
    });
  });
}

function buildDealVisibilityWhere(ctx: OrgContext): Prisma.DealWhereInput {
  const canReadAll =
    hasPermission(ctx, "deals.read_all") || ctx.organization.settings.bdVisibility === "all";
  return {
    organizationId: ctx.organizationId,
    deletedAt: null,
    ...(canReadAll ? {} : { ownerId: ctx.userId }),
  };
}

export interface DealListFilters {
  q?: string;
  status?: string;
  stageId?: string;
  ownerId?: string;
}

export async function listDeals(
  ctx: OrgContext,
  filters?: DealListFilters,
  db: PrismaClient = prisma,
) {
  if (!hasPermission(ctx, "deals.read_all") && !hasPermission(ctx, "deals.write")) {
    throw new AppError("FORBIDDEN", "Missing permission to view deals");
  }

  const q = filters?.q?.trim();
  const where: Prisma.DealWhereInput = {
    ...buildDealVisibilityWhere(ctx),
    ...(filters?.status ? { status: filters.status } : {}),
    ...(filters?.stageId ? { stageId: filters.stageId } : {}),
    ...(filters?.ownerId && hasPermission(ctx, "deals.read_all")
      ? { ownerId: filters.ownerId }
      : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q } },
            { company: { name: { contains: q } } },
          ],
        }
      : {}),
  };

  return db.deal.findMany({
    where,
    include: {
      company: { select: { id: true, name: true, website: true } },
      primaryContact: { select: { id: true, firstName: true, lastName: true, phone: true } },
      owner: { select: { id: true, name: true } },
      stage: true,
      serviceCategory: { select: { id: true, name: true } },
    },
    orderBy: [{ updatedAt: "desc" }],
    take: 250,
  });
}

export async function getPipelineBoard(
  ctx: OrgContext,
  filters?: { ownerId?: string; q?: string },
  db: PrismaClient = prisma,
) {
  const [pipeline, deals] = await Promise.all([
    ensureDefaultPipeline(ctx, db),
    listDeals(ctx, filters, db),
  ]);

  const staleMs = ctx.organization.settings.staleDealDays * 24 * 60 * 60 * 1000;
  const now = Date.now();

  const columns = pipeline.stages.map((stage) => {
    const stageDeals = deals.filter((d) => d.stageId === stage.id);
    let totalAmount = new Prisma.Decimal(0);
    let weightedAmount = new Prisma.Decimal(0);

    const cards = stageDeals.map((d) => {
      totalAmount = totalAmount.plus(d.amount);
      if (d.status === "open") {
        weightedAmount = weightedAmount.plus(d.amount.mul(d.probability).div(100));
      }
      const lastTouch = (d.lastActivityAt ?? d.updatedAt).getTime();
      const isStale = d.status === "open" && now - lastTouch > staleMs;

      return {
        id: d.id,
        name: d.name,
        companyId: d.company.id,
        companyName: d.company.name,
        ownerId: d.owner.id,
        ownerName: d.owner.name,
        stageId: d.stageId,
        amount: d.amount.toFixed(2),
        currency: d.currency,
        probability: d.probability,
        status: d.status,
        expectedCloseDate: d.expectedCloseDate ? d.expectedCloseDate.toISOString() : null,
        nextAction: d.nextAction,
        nextActionAt: d.nextActionAt ? d.nextActionAt.toISOString() : null,
        isStale,
      };
    });

    return {
      id: stage.id,
      name: stage.name,
      sortOrder: stage.sortOrder,
      probabilityDefault: stage.probabilityDefault,
      isWon: stage.isWon,
      isLost: stage.isLost,
      count: cards.length,
      totalAmount: totalAmount.toFixed(2),
      weightedAmount: weightedAmount.toFixed(2),
      deals: cards,
    };
  });

  return { pipeline, columns };
}

export async function getDealById(
  ctx: OrgContext,
  id: string,
  db: PrismaClient = prisma,
) {
  if (!hasPermission(ctx, "deals.read_all") && !hasPermission(ctx, "deals.write")) {
    throw new AppError("FORBIDDEN", "Missing permission to view deal");
  }

  const deal = await db.deal.findFirst({
    where: { id, organizationId: ctx.organizationId, deletedAt: null },
    include: {
      company: {
        include: {
          industry: true,
          contacts: { where: { deletedAt: null }, orderBy: { createdAt: "asc" } },
        },
      },
      primaryContact: true,
      owner: { select: { id: true, name: true, email: true } },
      pipeline: { include: { stages: { orderBy: { sortOrder: "asc" } } } },
      stage: true,
      serviceCategory: true,
      stageHistory: {
        include: {
          fromStage: { select: { name: true } },
          toStage: { select: { name: true } },
          changedBy: { select: { name: true } },
        },
        orderBy: { changedAt: "desc" },
      },
      contacts: {
        include: {
          contact: true,
        },
      },
      proposals: {
        orderBy: [{ createdAt: "desc" }, { version: "desc" }],
        select: {
          id: true,
          proposalNumber: true,
          title: true,
          version: true,
          status: true,
          totalAmount: true,
          currency: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!deal) throw new AppError("NOT_FOUND", "Deal not found");
  if (!canAccessRecord(ctx, { organizationId: deal.organizationId, ownerId: deal.ownerId }, "deals.read_all")) {
    throw new AppError("FORBIDDEN", "You do not have access to this deal");
  }

  return deal;
}

export async function createDeal(
  ctx: OrgContext,
  rawInput: CreateDealInput,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "deals.write");
  const input = createDealSchema.parse(rawInput);

  const [pipeline, company] = await Promise.all([
    ensureDefaultPipeline(ctx, db),
    db.company.findFirst({
      where: { id: input.companyId, organizationId: ctx.organizationId, deletedAt: null },
    }),
  ]);
  if (!company) throw new AppError("NOT_FOUND", "Company not found");

  const stage = input.stageId
    ? pipeline.stages.find((s) => s.id === input.stageId)
    : pipeline.stages[0];
  if (!stage) throw new AppError("NOT_FOUND", "Pipeline stage not found");

  const ownerId =
    input.ownerId && hasPermission(ctx, "leads.assign") ? input.ownerId : ctx.userId;

  return db.$transaction(async (tx) => {
    const deal = await tx.deal.create({
      data: {
        organizationId: ctx.organizationId,
        pipelineId: pipeline.id,
        stageId: stage.id,
        companyId: company.id,
        primaryContactId: input.primaryContactId || null,
        ownerId,
        name: input.name,
        amount: new Prisma.Decimal(input.amount.toFixed(2)),
        currency: ctx.organization.defaultCurrency,
        probability: input.probability ?? stage.probabilityDefault,
        expectedCloseDate: input.expectedCloseDate ? new Date(input.expectedCloseDate) : null,
        serviceCategoryId: input.serviceCategoryId || null,
        nextAction: input.nextAction || null,
        nextActionAt: input.nextActionAt ? new Date(input.nextActionAt) : null,
        lastActivityAt: new Date(),
        requirementsJson: input.requirements
          ? (input.requirements as unknown as Prisma.InputJsonValue)
          : undefined,
      },
    });

    await tx.dealStageHistory.create({
      data: {
        organizationId: ctx.organizationId,
        dealId: deal.id,
        fromStageId: null,
        toStageId: stage.id,
        changedById: ctx.userId,
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        activityType: "stage_change",
        relatedEntityType: "deal",
        relatedEntityId: deal.id,
        companyId: company.id,
        subject: `Deal created in ${stage.name}`,
      },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "deal.created",
      entityType: "deal",
      entityId: deal.id,
      metadata: { name: deal.name, amount: deal.amount.toFixed(2), stage: stage.name },
      ip,
    });

    return deal;
  });
}

export async function convertLeadToDeal(
  ctx: OrgContext,
  rawInput: ConvertLeadToDealInput,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "deals.write");
  const input = convertLeadToDealSchema.parse(rawInput);

  const lead = await db.lead.findFirst({
    where: { id: input.leadId, organizationId: ctx.organizationId, deletedAt: null },
    include: { company: true },
  });
  if (!lead) throw new AppError("NOT_FOUND", "Lead not found");
  if (!canAccessRecord(ctx, { organizationId: lead.organizationId, ownerId: lead.ownerId }, "leads.read_all")) {
    throw new AppError("FORBIDDEN", "You do not have permission to convert this lead");
  }
  if (lead.status === "converted" || lead.convertedDealId) {
    throw new AppError("CONFLICT", "This lead has already been converted to a deal.");
  }

  const pipeline = await ensureDefaultPipeline(ctx, db);
  const firstStage = pipeline.stages[0];
  if (!firstStage) throw new AppError("INTERNAL_ERROR", "Pipeline has no stages");

  const dealAmount =
    input.amount !== undefined
      ? new Prisma.Decimal(input.amount.toFixed(2))
      : lead.estimatedValue ?? new Prisma.Decimal(0);

  return db.$transaction(async (tx) => {
    const deal = await tx.deal.create({
      data: {
        organizationId: ctx.organizationId,
        pipelineId: pipeline.id,
        stageId: firstStage.id,
        companyId: lead.companyId,
        leadId: lead.id,
        primaryContactId: lead.primaryContactId,
        ownerId: lead.ownerId,
        name: input.dealName || `${lead.company.name} — Opportunity`,
        amount: dealAmount,
        currency: lead.currency,
        probability: firstStage.probabilityDefault,
        expectedCloseDate: input.expectedCloseDate ? new Date(input.expectedCloseDate) : null,
        nextAction: "Schedule discovery & collect requirements",
        nextActionAt: lead.nextFollowUpAt,
        lastActivityAt: new Date(),
        requirementsJson: lead.needSummary
          ? ({ problem: lead.needSummary } as Prisma.InputJsonValue)
          : undefined,
      },
    });

    await tx.lead.update({
      where: { id: lead.id },
      data: { status: "converted", convertedDealId: deal.id },
    });

    await tx.dealStageHistory.create({
      data: {
        organizationId: ctx.organizationId,
        dealId: deal.id,
        fromStageId: null,
        toStageId: firstStage.id,
        changedById: ctx.userId,
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        activityType: "stage_change",
        relatedEntityType: "deal",
        relatedEntityId: deal.id,
        companyId: lead.companyId,
        subject: `Lead converted to Deal (${firstStage.name})`,
        body: lead.needSummary,
      },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "lead.converted_to_deal",
      entityType: "deal",
      entityId: deal.id,
      metadata: { leadId: lead.id, companyId: lead.companyId },
      ip,
    });

    return deal;
  });
}

export async function updateDeal(
  ctx: OrgContext,
  id: string,
  rawInput: UpdateDealInput,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "deals.write");
  const input = updateDealSchema.parse(rawInput);

  const existing = await db.deal.findFirst({
    where: { id, organizationId: ctx.organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Deal not found");
  if (!canAccessRecord(ctx, { organizationId: existing.organizationId, ownerId: existing.ownerId }, "deals.read_all")) {
    throw new AppError("FORBIDDEN", "You do not have permission to edit this deal");
  }

  if (input.expectedVersion !== undefined && input.expectedVersion !== existing.version) {
    throw new AppError(
      "CONFLICT",
      "This deal was updated by another teammate. Please reload to see the latest changes.",
    );
  }

  return db.deal.update({
    where: { id: existing.id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.amount !== undefined
        ? { amount: new Prisma.Decimal(input.amount.toFixed(2)) }
        : {}),
      ...(input.probability !== undefined ? { probability: input.probability } : {}),
      ...(input.expectedCloseDate !== undefined
        ? { expectedCloseDate: input.expectedCloseDate ? new Date(input.expectedCloseDate) : null }
        : {}),
      ...(input.serviceCategoryId !== undefined
        ? { serviceCategoryId: input.serviceCategoryId || null }
        : {}),
      ...(input.nextAction !== undefined ? { nextAction: input.nextAction || null } : {}),
      ...(input.nextActionAt !== undefined
        ? { nextActionAt: input.nextActionAt ? new Date(input.nextActionAt) : null }
        : {}),
      ...(input.requirements !== undefined
        ? { requirementsJson: input.requirements as unknown as Prisma.InputJsonValue }
        : {}),
      version: { increment: 1 },
    },
  });
}

export async function updateDealStage(
  ctx: OrgContext,
  rawInput: UpdateDealStageInput,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "deals.update_stage");
  const input = updateDealStageSchema.parse(rawInput);

  const [deal, toStage] = await Promise.all([
    db.deal.findFirst({
      where: { id: input.dealId, organizationId: ctx.organizationId, deletedAt: null },
      include: { stage: true },
    }),
    db.pipelineStage.findFirst({
      where: { id: input.toStageId, organizationId: ctx.organizationId },
    }),
  ]);

  if (!deal) throw new AppError("NOT_FOUND", "Deal not found");
  if (!toStage) throw new AppError("NOT_FOUND", "Target stage not found");
  if (!canAccessRecord(ctx, { organizationId: deal.organizationId, ownerId: deal.ownerId }, "deals.read_all")) {
    throw new AppError("FORBIDDEN", "You do not have permission to move this deal");
  }

  // Idempotent: moving to the exact same stage does nothing and writes no duplicate logs
  if (deal.stageId === toStage.id) {
    return deal;
  }

  // Reopening a closed deal requires Owner or Sales Manager
  if (deal.status !== "open" && !toStage.isWon && !toStage.isLost) {
    if (ctx.roleKey !== "owner" && ctx.roleKey !== "sales_manager") {
      throw new AppError("FORBIDDEN", "Only Workspace Owners or Sales Managers can reopen closed deals.");
    }
  }

  if (toStage.isWon) {
    if (input.finalAmount === undefined || input.finalAmount === null) {
      throw new AppError("VALIDATION_ERROR", "Final won amount is required when marking a deal Won.");
    }
  }

  if (toStage.isLost) {
    if (!input.lossReason?.trim()) {
      throw new AppError("VALIDATION_ERROR", "Loss reason is required when marking a deal Lost.");
    }
  }

  const nextStatus = toStage.isWon ? "won" : toStage.isLost ? "lost" : "open";
  const now = new Date();

  return db.$transaction(async (tx) => {
    const updated = await tx.deal.update({
      where: { id: deal.id },
      data: {
        stageId: toStage.id,
        probability: toStage.probabilityDefault,
        status: nextStatus,
        closedAt:
          toStage.isWon || toStage.isLost
            ? input.closedAt
              ? new Date(input.closedAt)
              : now
            : null,
        finalAmount: toStage.isWon
          ? new Prisma.Decimal(Number(input.finalAmount).toFixed(2))
          : null,
        lossReason: toStage.isLost ? input.lossReason!.trim() : null,
        lastActivityAt: now,
        version: { increment: 1 },
      },
    });

    await tx.dealStageHistory.create({
      data: {
        organizationId: ctx.organizationId,
        dealId: deal.id,
        fromStageId: deal.stageId,
        toStageId: toStage.id,
        changedById: ctx.userId,
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        activityType: "stage_change",
        relatedEntityType: "deal",
        relatedEntityId: deal.id,
        companyId: deal.companyId,
        subject: `Stage moved: ${deal.stage.name} → ${toStage.name}`,
        body: toStage.isLost ? `Loss reason: ${input.lossReason}` : undefined,
      },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "deal.stage_changed",
      entityType: "deal",
      entityId: deal.id,
      metadata: { fromStage: deal.stage.name, toStage: toStage.name, status: nextStatus },
      ip,
    });

    // Proposal Sent automation (+3 days follow-up task, idempotent)
    const autoCfg = ctx.organization.settings.automations;
    if (
      toStage.name.toLowerCase().includes("proposal sent") &&
      autoCfg.proposalSentFollowUpEnabled
    ) {
      const existingFollowUp = await tx.task.findFirst({
        where: {
          organizationId: ctx.organizationId,
          relatedEntityType: "deal",
          relatedEntityId: deal.id,
          status: { in: ["open", "in_progress"] },
          source: "automation",
          title: { startsWith: "Follow up on sent proposal" },
        },
      });
      if (!existingFollowUp) {
        const dueAt = new Date(
          now.getTime() + autoCfg.proposalSentFollowUpDays * 24 * 60 * 60 * 1000,
        );
        await tx.task.create({
          data: {
            organizationId: ctx.organizationId,
            title: `Follow up on sent proposal — ${deal.name}`,
            type: "follow_up",
            assignedToId: deal.ownerId,
            createdById: ctx.userId,
            dueAt,
            priority: "high",
            relatedEntityType: "deal",
            relatedEntityId: deal.id,
            companyId: deal.companyId,
            source: "automation",
          },
        });
      }
    }

    return updated;
  });
}

// ============================================================================
// Restricted Deal Commercials (deals.view_commercials)
// ============================================================================

export async function getDealCommercials(
  ctx: OrgContext,
  dealId: string,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "deals.view_commercials");
  return db.dealCommercial.findFirst({
    where: { dealId, organizationId: ctx.organizationId },
  });
}

export async function upsertDealCommercials(
  ctx: OrgContext,
  rawInput: UpsertCommercialsInput,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "deals.view_commercials");
  const input = upsertCommercialsSchema.parse(rawInput);

  const deal = await db.deal.findFirst({
    where: { id: input.dealId, organizationId: ctx.organizationId, deletedAt: null },
  });
  if (!deal) throw new AppError("NOT_FOUND", "Deal not found");

  return db.$transaction(async (tx) => {
    const res = await tx.dealCommercial.upsert({
      where: { dealId: deal.id },
      create: {
        organizationId: ctx.organizationId,
        dealId: deal.id,
        approvedAmount:
          input.approvedAmount != null
            ? new Prisma.Decimal(input.approvedAmount.toFixed(2))
            : null,
        discount:
          input.discount != null ? new Prisma.Decimal(input.discount.toFixed(2)) : null,
        internalCost:
          input.internalCost != null ? new Prisma.Decimal(input.internalCost.toFixed(2)) : null,
        marginNote: input.marginNote || null,
      },
      update: {
        approvedAmount:
          input.approvedAmount != null
            ? new Prisma.Decimal(input.approvedAmount.toFixed(2))
            : null,
        discount:
          input.discount != null ? new Prisma.Decimal(input.discount.toFixed(2)) : null,
        internalCost:
          input.internalCost != null ? new Prisma.Decimal(input.internalCost.toFixed(2)) : null,
        marginNote: input.marginNote || null,
      },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "deal.commercials_updated",
      entityType: "deal",
      entityId: deal.id,
      ip,
    });

    return res;
  });
}

// ============================================================================
// Sales Targets
// ============================================================================

export async function listSalesTargets(ctx: OrgContext, db: PrismaClient = prisma) {
  requirePermission(ctx, "analytics.personal");
  const canTeam = hasPermission(ctx, "analytics.team");
  return db.salesTarget.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(canTeam ? {} : { OR: [{ userId: ctx.userId }, { userId: null }] }),
    },
    include: {
      user: { select: { id: true, name: true } },
    },
    orderBy: { periodStart: "desc" },
    take: 50,
  });
}

export async function upsertSalesTarget(
  ctx: OrgContext,
  rawInput: UpsertTargetInput,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "analytics.team");
  const input = upsertTargetSchema.parse(rawInput);

  return db.salesTarget.create({
    data: {
      organizationId: ctx.organizationId,
      userId: input.userId || null,
      periodType: input.periodType,
      periodStart: new Date(input.periodStart),
      periodEnd: new Date(input.periodEnd),
      targetAmount: new Prisma.Decimal(input.targetAmount.toFixed(2)),
      currency: ctx.organization.defaultCurrency,
      targetMeetings: input.targetMeetings,
      targetProposals: input.targetProposals,
    },
  });
}
