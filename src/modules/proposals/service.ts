import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { hasPermission, requirePermission, type OrgContext } from "@/lib/permissions";
import { writeAuditLog } from "@/lib/audit";
import { generateProposalNarrative } from "@/modules/ai/service";
import { formatDate } from "@/lib/format/date";
import {
  calculateProposalTotals,
  validatePaymentMilestones,
} from "./math";
import { generateProposalPdfBuffer } from "./pdf";

export const proposalSectionSchema = z.object({
  key: z.string().min(1),
  title: z.string().min(1),
  content: z.string(),
});

export const updateProposalSchema = z.object({
  proposalId: z.string().uuid(),
  title: z.string().trim().min(2).max(255).optional(),
  validUntil: z.string().optional().nullable(),
  sections: z.array(proposalSectionSchema).optional(),
  lineItems: z
    .array(
      z.object({
        itemType: z.enum(["page", "feature", "module", "service"]),
        title: z.string().trim().min(1),
        description: z.string().optional().nullable(),
        quantity: z.coerce.number().positive(),
        unitPrice: z.coerce.number().min(0),
      }),
    )
    .optional(),
  discount: z.coerce.number().min(0).optional(),
  vatPercent: z.coerce.number().min(0).max(100).optional(),
  milestones: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        percent: z.coerce.number().min(0).max(100),
      }),
    )
    .optional(),
});

const DEFAULT_MILESTONES = [
  { label: "Work Order", percent: 30 },
  { label: "UI/UX Approval", percent: 30 },
  { label: "Development & CMS Completion", percent: 30 },
  { label: "Testing & Deployment", percent: 10 },
];

export async function listProposals(ctx: OrgContext, db: PrismaClient = prisma) {
  requirePermission(ctx, "proposals.read");
  return db.proposal.findMany({
    where: { organizationId: ctx.organizationId },
    include: {
      deal: { select: { id: true, name: true, company: { select: { name: true } } } },
      createdBy: { select: { id: true, name: true } },
    },
    orderBy: [{ updatedAt: "desc" }],
    take: 150,
  });
}

export async function listProposalTemplates(ctx: OrgContext, db: PrismaClient = prisma) {
  requirePermission(ctx, "proposals.read");
  return db.proposalTemplate.findMany({
    where: { organizationId: ctx.organizationId, isActive: true },
    orderBy: { name: "asc" },
  });
}

export async function getProposalById(
  ctx: OrgContext,
  id: string,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "proposals.read");
  const proposal = await db.proposal.findFirst({
    where: { id, organizationId: ctx.organizationId },
    include: {
      deal: {
        include: {
          company: true,
        },
      },
      createdBy: { select: { id: true, name: true, email: true } },
      lineItems: { orderBy: { sortOrder: "asc" } },
      milestones: { orderBy: { sortOrder: "asc" } },
      approvals: {
        include: { approver: { select: { name: true, email: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!proposal) throw new AppError("NOT_FOUND", "Proposal not found");
  return proposal;
}

export async function createProposalFromDeal(
  ctx: OrgContext,
  input: { dealId: string; templateId?: string | null; title?: string },
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "proposals.write");

  const deal = await db.deal.findFirst({
    where: { id: input.dealId, organizationId: ctx.organizationId, deletedAt: null },
    include: { company: true },
  });
  if (!deal) throw new AppError("NOT_FOUND", "Deal not found");

  const template = input.templateId
    ? await db.proposalTemplate.findFirst({
        where: { id: input.templateId, organizationId: ctx.organizationId },
      })
    : await db.proposalTemplate.findFirst({
        where: { organizationId: ctx.organizationId, isActive: true },
      });

  const sectionsRaw = Array.isArray(template?.sectionsJson)
    ? (template!.sectionsJson as { key: string; title: string; defaultContent?: string }[])
    : [
        { key: "executive_overview", title: "Executive Overview", defaultContent: "" },
        { key: "proposed_solution", title: "Proposed Solution", defaultContent: "" },
        { key: "deliverables", title: "Deliverables", defaultContent: "" },
      ];

  const reqs =
    deal.requirementsJson && typeof deal.requirementsJson === "object"
      ? (deal.requirementsJson as Record<string, string>)
      : {};

  const sections = sectionsRaw.map((s) => ({
    key: s.key,
    title: s.title,
    content:
      s.key === "project_understanding" && reqs.problem
        ? reqs.problem
        : s.key === "functional_scope" && reqs.scope
          ? reqs.scope
          : s.defaultContent ?? "",
  }));

  const year = new Date().getUTCFullYear();
  const prefix = ctx.organization.settings.proposalPrefix || "DC-PRP";
  const numberPrefix = `${prefix}-${year}-`;
  const existingNumbers = await db.proposal.findMany({
    where: {
      organizationId: ctx.organizationId,
      proposalNumber: { startsWith: numberPrefix },
    },
    select: { proposalNumber: true },
  });
  let maxSeq = 0;
  for (const row of existingNumbers) {
    const tail = Number.parseInt(row.proposalNumber.slice(numberPrefix.length), 10);
    if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
  }
  const baseSeq = maxSeq + 1;

  const defaultUnitPrice = Number(deal.amount.toFixed(2)) || 0;
  const lineItemsInput =
    defaultUnitPrice > 0
      ? [
          {
            itemType: "service" as const,
            title: deal.name,
            description: reqs.scope || "Core project implementation",
            quantity: 1,
            unitPrice: defaultUnitPrice,
          },
        ]
      : [];

  const totals = calculateProposalTotals(
    lineItemsInput,
    0,
    ctx.organization.settings.vatPercent,
  );
  const milestones = validatePaymentMilestones(DEFAULT_MILESTONES, totals.totalAmount);

  for (let attempt = 0; attempt < 6; attempt++) {
    const proposalNumber = `${numberPrefix}${String(baseSeq + attempt).padStart(3, "0")}`;
    try {
      return await db.$transaction(async (tx) => {
        const created = await tx.proposal.create({
          data: {
            organizationId: ctx.organizationId,
            dealId: deal.id,
            templateId: template?.id ?? null,
            title: input.title?.trim() || `${deal.company.name} — ${deal.name}`,
            proposalNumber,
            version: 1,
            status: "draft",
            contentJson: sections as unknown as Prisma.InputJsonValue,
            subtotal: totals.subtotal,
            discount: totals.discount,
            vatPercent: totals.vatPercent,
            vatAmount: totals.vatAmount,
            totalAmount: totals.totalAmount,
            currency: deal.currency,
            validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            createdById: ctx.userId,
            lineItems: { create: totals.items },
            milestones: { create: milestones },
          },
        });

        await tx.activity.create({
          data: {
            organizationId: ctx.organizationId,
            actorId: ctx.userId,
            activityType: "proposal_event",
            relatedEntityType: "deal",
            relatedEntityId: deal.id,
            companyId: deal.companyId,
            subject: `Created proposal ${proposalNumber} (v1)`,
          },
        });

        return created;
      });
    } catch (err) {
      const isUniqueConflict =
        (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") ||
        (typeof err === "object" &&
          err !== null &&
          "code" in err &&
          (err as { code?: string }).code === "P2002");
      if (isUniqueConflict && attempt < 5) {
        continue;
      }
      throw err;
    }
  }

  throw new AppError("CONFLICT", "Could not allocate a unique proposal number. Please retry.");
}

export async function updateProposal(
  ctx: OrgContext,
  rawInput: z.input<typeof updateProposalSchema>,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "proposals.write");
  const input = updateProposalSchema.parse(rawInput);

  const existing = await db.proposal.findFirst({
    where: { id: input.proposalId, organizationId: ctx.organizationId },
    include: {
      lineItems: { orderBy: { sortOrder: "asc" } },
      milestones: { orderBy: { sortOrder: "asc" } },
      deal: { select: { id: true, companyId: true } },
    },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Proposal not found");

  const pricingChanged =
    input.lineItems !== undefined ||
    input.discount !== undefined ||
    input.vatPercent !== undefined ||
    input.milestones !== undefined;

  if (pricingChanged) {
    requirePermission(ctx, "pricing.manage");
  }

  const nextLineItemsInput =
    input.lineItems ??
    existing.lineItems.map((i) => ({
      itemType: i.itemType as "page" | "feature" | "module" | "service",
      title: i.title,
      description: i.description,
      quantity: Number(i.quantity.toFixed(2)),
      unitPrice: Number(i.unitPrice.toFixed(2)),
    }));

  const nextDiscount =
    input.discount !== undefined ? input.discount : Number(existing.discount.toFixed(2));
  const nextVatPercent =
    input.vatPercent !== undefined ? input.vatPercent : Number(existing.vatPercent.toFixed(2));
  const totals = calculateProposalTotals(nextLineItemsInput, nextDiscount, nextVatPercent);

  const nextMilestonesInput =
    input.milestones ??
    existing.milestones.map((m) => ({
      label: m.label,
      percent: Number(m.percent.toFixed(2)),
    }));
  const milestones = validatePaymentMilestones(nextMilestonesInput, totals.totalAmount);

  const nextSections = input.sections ?? existing.contentJson;

  // Editing an already approved/sent proposal creates a NEW version in draft status (requires re-approval)
  if (["approved", "sent", "accepted"].includes(existing.status)) {
    const latestSameNumber = await db.proposal.findFirst({
      where: {
        organizationId: ctx.organizationId,
        proposalNumber: existing.proposalNumber,
      },
      orderBy: { version: "desc" },
    });
    const nextVersion = (latestSameNumber?.version ?? existing.version) + 1;

    return db.$transaction(async (tx) => {
      const nextProp = await tx.proposal.create({
        data: {
          organizationId: ctx.organizationId,
          dealId: existing.dealId,
          templateId: existing.templateId,
          title: input.title ?? existing.title,
          proposalNumber: existing.proposalNumber,
          version: nextVersion,
          status: "draft",
          contentJson: nextSections as Prisma.InputJsonValue,
          subtotal: totals.subtotal,
          discount: totals.discount,
          vatPercent: totals.vatPercent,
          vatAmount: totals.vatAmount,
          totalAmount: totals.totalAmount,
          currency: existing.currency,
          validUntil: input.validUntil ? new Date(input.validUntil) : existing.validUntil,
          createdById: ctx.userId,
          lineItems: { create: totals.items },
          milestones: { create: milestones },
        },
      });

      await writeAuditLog(tx, {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "proposal.new_version_created",
        entityType: "proposal",
        entityId: nextProp.id,
        metadata: { proposalNumber: nextProp.proposalNumber, version: nextVersion },
        ip,
      });

      return nextProp;
    });
  }

  // Update draft/in_review/rejected proposal in place
  return db.$transaction(async (tx) => {
    await tx.proposalLineItem.deleteMany({ where: { proposalId: existing.id } });
    await tx.proposalPaymentMilestone.deleteMany({ where: { proposalId: existing.id } });

    const updated = await tx.proposal.update({
      where: { id: existing.id },
      data: {
        title: input.title ?? existing.title,
        status: existing.status === "rejected" ? "draft" : existing.status,
        validUntil: input.validUntil ? new Date(input.validUntil) : existing.validUntil,
        contentJson: nextSections as Prisma.InputJsonValue,
        subtotal: totals.subtotal,
        discount: totals.discount,
        vatPercent: totals.vatPercent,
        vatAmount: totals.vatAmount,
        totalAmount: totals.totalAmount,
        lineItems: { create: totals.items },
        milestones: { create: milestones },
      },
    });

    if (pricingChanged) {
      await writeAuditLog(tx, {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "proposal.pricing_updated",
        entityType: "proposal",
        entityId: existing.id,
        metadata: { totalAmount: totals.totalAmount.toFixed(2) },
        ip,
      });
    }

    return updated;
  });
}

export async function generateProposalSectionWithAi(
  ctx: OrgContext,
  proposalId: string,
  sectionKey: string,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "proposals.write");
  const proposal = await getProposalById(ctx, proposalId, db);
  const sections = Array.isArray(proposal.contentJson)
    ? (proposal.contentJson as { key: string; title: string; content: string }[])
    : [];
  const target = sections.find((s) => s.key === sectionKey);
  if (!target) throw new AppError("NOT_FOUND", "Section not found");

  const reqs =
    proposal.deal.requirementsJson && typeof proposal.deal.requirementsJson === "object"
      ? JSON.stringify(proposal.deal.requirementsJson)
      : proposal.deal.name;

  return generateProposalNarrative(
    ctx,
    {
      proposalId: proposal.id,
      sectionTitle: target.title,
      companyName: proposal.deal.company.name,
      dealScope: reqs,
    },
    { db },
  );
}

export async function submitProposalForApproval(
  ctx: OrgContext,
  proposalId: string,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "proposals.write");
  const proposal = await getProposalById(ctx, proposalId, db);
  if (proposal.status !== "draft" && proposal.status !== "rejected") {
    throw new AppError("CONFLICT", "Only draft proposals can be submitted for approval.");
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.proposal.update({
      where: { id: proposal.id },
      data: { status: "in_review" },
    });

    await tx.proposalApproval.create({
      data: {
        proposalId: proposal.id,
        approverId: ctx.userId,
        status: "pending",
      },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "proposal.submitted",
      entityType: "proposal",
      entityId: proposal.id,
      ip,
    });

    return updated;
  });
}

export async function decideProposalApproval(
  ctx: OrgContext,
  input: { proposalId: string; decision: "approved" | "rejected"; comment?: string | null },
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "proposals.approve");
  const proposal = await getProposalById(ctx, input.proposalId, db);

  if (proposal.status !== "in_review" && proposal.status !== "draft") {
    throw new AppError("CONFLICT", "Proposal is not awaiting approval.");
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.proposal.update({
      where: { id: proposal.id },
      data: { status: input.decision },
    });

    await tx.proposalApproval.create({
      data: {
        proposalId: proposal.id,
        approverId: ctx.userId,
        status: input.decision,
        comment: input.comment || null,
        decidedAt: new Date(),
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        activityType: "proposal_event",
        relatedEntityType: "deal",
        relatedEntityId: proposal.dealId,
        companyId: proposal.deal.companyId,
        subject: `Proposal ${proposal.proposalNumber} v${proposal.version} ${input.decision}`,
        body: input.comment || null,
      },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: `proposal.${input.decision}`,
      entityType: "proposal",
      entityId: proposal.id,
      metadata: { comment: input.comment ?? null },
      ip,
    });

    return updated;
  });
}

export async function markProposalSent(
  ctx: OrgContext,
  proposalId: string,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "proposals.write");
  const proposal = await getProposalById(ctx, proposalId, db);
  if (proposal.status !== "approved") {
    throw new AppError(
      "FORBIDDEN",
      "Proposal must be approved before marking as Sent.",
    );
  }

  const now = new Date();
  const followUpDue = new Date(
    now.getTime() + ctx.organization.settings.automations.proposalSentFollowUpDays * 24 * 60 * 60 * 1000,
  );

  return db.$transaction(async (tx) => {
    const updated = await tx.proposal.update({
      where: { id: proposal.id },
      data: { status: "sent", sentAt: now },
    });

    await tx.task.create({
      data: {
        organizationId: ctx.organizationId,
        title: `Follow up on sent proposal ${proposal.proposalNumber}`,
        type: "follow_up",
        assignedToId: proposal.createdById,
        createdById: ctx.userId,
        dueAt: followUpDue,
        priority: "high",
        relatedEntityType: "deal",
        relatedEntityId: proposal.dealId,
        companyId: proposal.deal.companyId,
        source: "automation",
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        activityType: "proposal_event",
        relatedEntityType: "deal",
        relatedEntityId: proposal.dealId,
        companyId: proposal.deal.companyId,
        subject: `Proposal ${proposal.proposalNumber} v${proposal.version} marked as Sent`,
      },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "proposal.sent",
      entityType: "proposal",
      entityId: proposal.id,
      ip,
    });

    return updated;
  });
}

export async function buildProposalRenderData(
  ctx: OrgContext,
  proposalId: string,
  db: PrismaClient = prisma,
) {
  const proposal = await getProposalById(ctx, proposalId, db);
  const sections = Array.isArray(proposal.contentJson)
    ? (proposal.contentJson as { key: string; title: string; content: string }[])
    : [];

  return {
    id: proposal.id,
    proposalNumber: proposal.proposalNumber,
    version: proposal.version,
    title: proposal.title,
    status: proposal.status,
    organizationName: ctx.organization.name,
    clientCompanyName: proposal.deal.company.name,
    currency: proposal.currency,
    subtotal: proposal.subtotal.toFixed(2),
    discount: proposal.discount.toFixed(2),
    vatPercent: proposal.vatPercent.toFixed(2),
    vatAmount: proposal.vatAmount.toFixed(2),
    totalAmount: proposal.totalAmount.toFixed(2),
    validUntilLabel: proposal.validUntil
      ? formatDate(proposal.validUntil, ctx.organization.timezone)
      : null,
    sections,
    lineItems: proposal.lineItems.map((i) => ({
      itemType: i.itemType,
      title: i.title,
      description: i.description,
      quantity: i.quantity.toFixed(2),
      unitPrice: i.unitPrice.toFixed(2),
      amount: i.amount.toFixed(2),
    })),
    milestones: proposal.milestones.map((m) => ({
      label: m.label,
      percent: m.percent.toFixed(2),
      amount: m.amount.toFixed(2),
    })),
  };
}

export async function exportProposalPdf(
  ctx: OrgContext,
  proposalId: string,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "proposals.read");
  const data = await buildProposalRenderData(ctx, proposalId, db);
  const { buffer, storageKey } = await generateProposalPdfBuffer(data);

  await db.proposal.update({
    where: { id: proposalId },
    data: { pdfStorageKey: storageKey },
  });

  return {
    buffer,
    filename: `${data.proposalNumber}-v${data.version}.pdf`,
  };
}

export function canEditProposalPricing(ctx: OrgContext): boolean {
  return hasPermission(ctx, "pricing.manage");
}
