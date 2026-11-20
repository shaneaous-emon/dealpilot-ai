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
  escapeCsvCell,
  normalizeCompanyName,
  normalizeDomain,
  normalizePhoneSafe,
} from "./normalize";
import {
  bulkAssignLeadsSchema,
  createCompanySchema,
  createContactSchema,
  importRowSchema,
  quickCreateLeadSchema,
  updateCompanySchema,
  updateContactSchema,
  updateLeadSchema,
  type CreateCompanyInput,
  type CreateContactInput,
  type ImportLeadRow,
  type QuickCreateLeadInput,
  type UpdateCompanyInput,
  type UpdateContactInput,
  type UpdateLeadInput,
} from "./schemas";

// ============================================================================
// Options
// ============================================================================

export async function getCrmOptions(ctx: OrgContext, db: PrismaClient = prisma) {
  const [industries, sources, services, members] = await Promise.all([
    db.industry.findMany({
      where: { OR: [{ organizationId: null }, { organizationId: ctx.organizationId }] },
      orderBy: { name: "asc" },
    }),
    db.leadSource.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { name: "asc" },
    }),
    db.serviceOption.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { name: "asc" },
    }),
    db.organizationMember.findMany({
      where: { organizationId: ctx.organizationId, status: "active" },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return {
    industries,
    sources,
    services,
    owners: members.map((m) => m.user),
  };
}

// ============================================================================
// Companies
// ============================================================================

export async function findDuplicateCompanies(
  ctx: OrgContext,
  params: { name?: string; website?: string | null; email?: string | null; phone?: string | null },
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "companies.read");
  const normName = params.name ? normalizeCompanyName(params.name) : "";
  const domain = normalizeDomain(params.website);
  const phone = normalizePhoneSafe(params.phone);
  const email = params.email?.trim().toLowerCase() || null;

  const orClauses: Prisma.CompanyWhereInput[] = [];
  if (domain) orClauses.push({ domain });
  if (normName.length >= 2) orClauses.push({ normalizedName: normName });
  if (email) orClauses.push({ email });
  if (phone) orClauses.push({ phone });

  if (orClauses.length === 0) return [];

  return db.company.findMany({
    where: {
      organizationId: ctx.organizationId,
      deletedAt: null,
      OR: orClauses,
    },
    select: { id: true, name: true, domain: true, phone: true, email: true },
    take: 5,
  });
}

export async function listCompanies(
  ctx: OrgContext,
  filters?: { q?: string; industryId?: string; status?: string },
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "companies.read");
  const q = filters?.q?.trim();

  return db.company.findMany({
    where: {
      organizationId: ctx.organizationId,
      deletedAt: null,
      status: filters?.status || "active",
      ...(filters?.industryId ? { industryId: filters.industryId } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { domain: { contains: q } },
              { phone: { contains: q } },
              { email: { contains: q } },
              { city: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      industry: { select: { id: true, name: true } },
      owner: { select: { id: true, name: true } },
      _count: { select: { contacts: true, leads: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
}

export async function getCompanyById(
  ctx: OrgContext,
  id: string,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "companies.read");
  const company = await db.company.findFirst({
    where: { id, organizationId: ctx.organizationId, deletedAt: null },
    include: {
      industry: true,
      owner: { select: { id: true, name: true, email: true } },
      contacts: { where: { deletedAt: null }, orderBy: { createdAt: "desc" } },
      leads: {
        where: { deletedAt: null },
        include: {
          owner: { select: { id: true, name: true } },
          source: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!company) throw new AppError("NOT_FOUND", "Company not found");
  return company;
}

export async function createCompany(
  ctx: OrgContext,
  rawInput: CreateCompanyInput,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "companies.write");
  const input = createCompanySchema.parse(rawInput);
  const domain = normalizeDomain(input.website);

  if (domain) {
    const existingDomain = await db.company.findFirst({
      where: { organizationId: ctx.organizationId, domain, deletedAt: null },
    });
    if (existingDomain) {
      throw new AppError(
        "CONFLICT",
        `A company with domain "${domain}" already exists (${existingDomain.name}).`,
      );
    }
  }

  return db.company.create({
    data: {
      organizationId: ctx.organizationId,
      name: input.name,
      normalizedName: normalizeCompanyName(input.name),
      website: input.website || null,
      domain,
      industryId: input.industryId || null,
      sizeBand: input.sizeBand || null,
      country: input.country || "Bangladesh",
      city: input.city || null,
      address: input.address || null,
      linkedinUrl: input.linkedinUrl || null,
      facebookUrl: input.facebookUrl || null,
      phone: normalizePhoneSafe(input.phone),
      email: input.email ? input.email.toLowerCase() : null,
      ownerId: input.ownerId || ctx.userId,
      description: input.description || null,
    },
  });
}

export async function updateCompany(
  ctx: OrgContext,
  id: string,
  rawInput: UpdateCompanyInput,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "companies.write");
  const input = updateCompanySchema.parse(rawInput);

  const existing = await db.company.findFirst({
    where: { id, organizationId: ctx.organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Company not found");

  const nextDomain = input.website !== undefined ? normalizeDomain(input.website) : existing.domain;
  if (nextDomain && nextDomain !== existing.domain) {
    const conflict = await db.company.findFirst({
      where: {
        organizationId: ctx.organizationId,
        domain: nextDomain,
        deletedAt: null,
        id: { not: id },
      },
    });
    if (conflict) {
      throw new AppError(
        "CONFLICT",
        `Another company already uses domain "${nextDomain}" (${conflict.name}).`,
      );
    }
  }

  return db.company.update({
    where: { id: existing.id },
    data: {
      ...(input.name !== undefined
        ? { name: input.name, normalizedName: normalizeCompanyName(input.name) }
        : {}),
      ...(input.website !== undefined ? { website: input.website || null, domain: nextDomain } : {}),
      ...(input.industryId !== undefined ? { industryId: input.industryId || null } : {}),
      ...(input.sizeBand !== undefined ? { sizeBand: input.sizeBand || null } : {}),
      ...(input.country !== undefined ? { country: input.country || null } : {}),
      ...(input.city !== undefined ? { city: input.city || null } : {}),
      ...(input.address !== undefined ? { address: input.address || null } : {}),
      ...(input.linkedinUrl !== undefined ? { linkedinUrl: input.linkedinUrl || null } : {}),
      ...(input.facebookUrl !== undefined ? { facebookUrl: input.facebookUrl || null } : {}),
      ...(input.phone !== undefined ? { phone: normalizePhoneSafe(input.phone) } : {}),
      ...(input.email !== undefined
        ? { email: input.email ? input.email.toLowerCase() : null }
        : {}),
      ...(input.ownerId !== undefined ? { ownerId: input.ownerId || null } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
    },
  });
}

export async function archiveCompany(
  ctx: OrgContext,
  id: string,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "companies.write");
  const existing = await db.company.findFirst({
    where: { id, organizationId: ctx.organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Company not found");

  return db.company.update({
    where: { id: existing.id },
    data: { status: "archived", deletedAt: new Date() },
  });
}

// ============================================================================
// Contacts
// ============================================================================

export async function listContacts(
  ctx: OrgContext,
  filters?: { q?: string; companyId?: string },
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "contacts.read");
  const q = filters?.q?.trim();

  return db.contact.findMany({
    where: {
      organizationId: ctx.organizationId,
      deletedAt: null,
      ...(filters?.companyId ? { companyId: filters.companyId } : {}),
      ...(q
        ? {
            OR: [
              { firstName: { contains: q } },
              { lastName: { contains: q } },
              { email: { contains: q } },
              { phone: { contains: q } },
              { designation: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      company: { select: { id: true, name: true } },
      owner: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
}

export async function getContactById(
  ctx: OrgContext,
  id: string,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "contacts.read");
  const contact = await db.contact.findFirst({
    where: { id, organizationId: ctx.organizationId, deletedAt: null },
    include: {
      company: { select: { id: true, name: true, website: true } },
      owner: { select: { id: true, name: true, email: true } },
      primaryLeads: {
        where: { deletedAt: null },
        include: { company: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!contact) throw new AppError("NOT_FOUND", "Contact not found");
  return contact;
}

export async function createContact(
  ctx: OrgContext,
  rawInput: CreateContactInput,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "contacts.write");
  const input = createContactSchema.parse(rawInput);

  if (input.companyId) {
    const company = await db.company.findFirst({
      where: { id: input.companyId, organizationId: ctx.organizationId, deletedAt: null },
    });
    if (!company) throw new AppError("NOT_FOUND", "Linked company not found");
  }

  return db.contact.create({
    data: {
      organizationId: ctx.organizationId,
      companyId: input.companyId || null,
      firstName: input.firstName,
      lastName: input.lastName || null,
      designation: input.designation || null,
      email: input.email ? input.email.toLowerCase() : null,
      phone: normalizePhoneSafe(input.phone),
      whatsapp: normalizePhoneSafe(input.whatsapp ?? input.phone),
      linkedinUrl: input.linkedinUrl || null,
      preferredChannel: input.preferredChannel || null,
      ownerId: input.ownerId || ctx.userId,
      consentNotes: input.consentNotes || null,
    },
  });
}

export async function updateContact(
  ctx: OrgContext,
  id: string,
  rawInput: UpdateContactInput,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "contacts.write");
  const input = updateContactSchema.parse(rawInput);

  const existing = await db.contact.findFirst({
    where: { id, organizationId: ctx.organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Contact not found");

  return db.contact.update({
    where: { id: existing.id },
    data: {
      ...(input.companyId !== undefined ? { companyId: input.companyId || null } : {}),
      ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName || null } : {}),
      ...(input.designation !== undefined ? { designation: input.designation || null } : {}),
      ...(input.email !== undefined
        ? { email: input.email ? input.email.toLowerCase() : null }
        : {}),
      ...(input.phone !== undefined ? { phone: normalizePhoneSafe(input.phone) } : {}),
      ...(input.whatsapp !== undefined ? { whatsapp: normalizePhoneSafe(input.whatsapp) } : {}),
      ...(input.linkedinUrl !== undefined ? { linkedinUrl: input.linkedinUrl || null } : {}),
      ...(input.preferredChannel !== undefined
        ? { preferredChannel: input.preferredChannel || null }
        : {}),
      ...(input.consentNotes !== undefined ? { consentNotes: input.consentNotes || null } : {}),
    },
  });
}

export async function archiveContact(
  ctx: OrgContext,
  id: string,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "contacts.write");
  const existing = await db.contact.findFirst({
    where: { id, organizationId: ctx.organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Contact not found");

  return db.contact.update({
    where: { id: existing.id },
    data: { deletedAt: new Date() },
  });
}

// ============================================================================
// Leads
// ============================================================================

function buildLeadVisibilityWhere(ctx: OrgContext): Prisma.LeadWhereInput {
  const canReadAll =
    hasPermission(ctx, "leads.read_all") || ctx.organization.settings.bdVisibility === "all";
  return {
    organizationId: ctx.organizationId,
    deletedAt: null,
    ...(canReadAll ? {} : { ownerId: ctx.userId }),
  };
}

export interface LeadListFilters {
  q?: string;
  status?: string;
  health?: string;
  ownerId?: string;
  sourceId?: string;
  industryId?: string;
  noNextAction?: boolean;
  overdue?: boolean;
}

export async function listLeads(
  ctx: OrgContext,
  filters?: LeadListFilters,
  db: PrismaClient = prisma,
) {
  if (!hasPermission(ctx, "leads.read_all") && !hasPermission(ctx, "leads.read_own")) {
    throw new AppError("FORBIDDEN", "Missing permission to view leads");
  }

  const baseWhere = buildLeadVisibilityWhere(ctx);
  const q = filters?.q?.trim();
  const now = new Date();

  const where: Prisma.LeadWhereInput = {
    ...baseWhere,
    ...(filters?.status ? { status: filters.status } : {}),
    ...(filters?.health ? { health: filters.health } : {}),
    ...(filters?.ownerId && hasPermission(ctx, "leads.read_all")
      ? { ownerId: filters.ownerId }
      : {}),
    ...(filters?.sourceId ? { sourceId: filters.sourceId } : {}),
    ...(filters?.industryId ? { company: { industryId: filters.industryId } } : {}),
    ...(filters?.noNextAction ? { nextFollowUpAt: null } : {}),
    ...(filters?.overdue
      ? {
          nextFollowUpAt: { lt: now },
          status: { notIn: ["converted", "disqualified"] },
        }
      : {}),
    ...(q
      ? {
          OR: [
            { company: { name: { contains: q } } },
            { company: { domain: { contains: q } } },
            { primaryContact: { firstName: { contains: q } } },
            { primaryContact: { phone: { contains: q } } },
            { primaryContact: { email: { contains: q } } },
            { needSummary: { contains: q } },
          ],
        }
      : {}),
  };

  return db.lead.findMany({
    where,
    include: {
      company: {
        select: {
          id: true,
          name: true,
          website: true,
          domain: true,
          industry: { select: { id: true, name: true } },
        },
      },
      primaryContact: {
        select: { id: true, firstName: true, lastName: true, phone: true, email: true, designation: true },
      },
      owner: { select: { id: true, name: true, email: true } },
      source: { select: { id: true, name: true } },
    },
    orderBy: [{ nextFollowUpAt: "asc" }, { createdAt: "desc" }],
    take: 250,
  });
}

export async function getLeadById(
  ctx: OrgContext,
  id: string,
  db: PrismaClient = prisma,
) {
  if (!hasPermission(ctx, "leads.read_all") && !hasPermission(ctx, "leads.read_own")) {
    throw new AppError("FORBIDDEN", "Missing permission to view leads");
  }

  const lead = await db.lead.findFirst({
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
      source: true,
    },
  });

  if (!lead) throw new AppError("NOT_FOUND", "Lead not found");
  if (!canAccessRecord(ctx, { organizationId: lead.organizationId, ownerId: lead.ownerId }, "leads.read_all")) {
    throw new AppError("FORBIDDEN", "You do not have access to this lead");
  }

  return lead;
}

function splitContactName(fullName?: string | null): { firstName: string; lastName: string | null } {
  const cleaned = (fullName ?? "").trim();
  if (!cleaned) return { firstName: "", lastName: null };
  const parts = cleaned.split(/\s+/);
  return {
    firstName: parts[0] ?? "",
    lastName: parts.length > 1 ? parts.slice(1).join(" ") : null,
  };
}

export async function quickCreateLead(
  ctx: OrgContext,
  rawInput: QuickCreateLeadInput,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "leads.write");
  const input = quickCreateLeadSchema.parse(rawInput);

  const ownerId =
    input.ownerId && hasPermission(ctx, "leads.assign") ? input.ownerId : ctx.userId;

  return db.$transaction(async (tx) => {
    let companyId = input.companyId || null;

    if (companyId) {
      const existingCompany = await tx.company.findFirst({
        where: { id: companyId, organizationId: ctx.organizationId, deletedAt: null },
      });
      if (!existingCompany) {
        throw new AppError("NOT_FOUND", "Selected company not found");
      }
    } else {
      const domain = normalizeDomain(input.website);
      const normName = normalizeCompanyName(input.companyName);
      // Link to existing company by exact domain if present
      const byDomain = domain
        ? await tx.company.findFirst({
            where: { organizationId: ctx.organizationId, domain, deletedAt: null },
          })
        : null;

      if (byDomain) {
        companyId = byDomain.id;
      } else {
        const createdCompany = await tx.company.create({
          data: {
            organizationId: ctx.organizationId,
            name: input.companyName,
            normalizedName: normName,
            website: input.website || null,
            domain,
            industryId: input.industryId || null,
            phone: normalizePhoneSafe(input.phone),
            email: input.email ? input.email.toLowerCase() : null,
            ownerId,
          },
        });
        companyId = createdCompany.id;
      }
    }

    let primaryContactId: string | null = null;
    if (input.contactName?.trim()) {
      const { firstName, lastName } = splitContactName(input.contactName);
      const contact = await tx.contact.create({
        data: {
          organizationId: ctx.organizationId,
          companyId,
          firstName,
          lastName,
          designation: input.designation || null,
          phone: normalizePhoneSafe(input.phone),
          whatsapp: normalizePhoneSafe(input.phone),
          email: input.email ? input.email.toLowerCase() : null,
          ownerId,
        },
      });
      primaryContactId = contact.id;
    }

    const lead = await tx.lead.create({
      data: {
        organizationId: ctx.organizationId,
        companyId,
        primaryContactId,
        ownerId,
        sourceId: input.sourceId || null,
        status: "new",
        health: input.health,
        estimatedValue:
          input.estimatedValue !== undefined && input.estimatedValue !== null
            ? new Prisma.Decimal(input.estimatedValue.toFixed(2))
            : null,
        currency: ctx.organization.defaultCurrency,
        serviceInterestJson: input.serviceInterests?.length ? input.serviceInterests : undefined,
        needSummary: input.needSummary || null,
        nextFollowUpAt: input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null,
        notes: input.notes || null,
      },
      include: {
        company: { select: { id: true, name: true } },
        primaryContact: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return lead;
  });
}

export async function updateLead(
  ctx: OrgContext,
  id: string,
  rawInput: UpdateLeadInput,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "leads.write");
  const input = updateLeadSchema.parse(rawInput);

  const existing = await db.lead.findFirst({
    where: { id, organizationId: ctx.organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Lead not found");

  if (!canAccessRecord(ctx, { organizationId: existing.organizationId, ownerId: existing.ownerId }, "leads.read_all")) {
    throw new AppError("FORBIDDEN", "You do not have permission to edit this lead");
  }

  if (input.status === "disqualified" && !(input.disqualifyReason || existing.disqualifyReason)?.trim()) {
    throw new AppError("VALIDATION_ERROR", "Disqualification reason is required.");
  }

  if (input.ownerId && input.ownerId !== existing.ownerId) {
    requirePermission(ctx, "leads.assign");
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.lead.update({
      where: { id: existing.id },
      data: {
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.health !== undefined ? { health: input.health } : {}),
        ...(input.ownerId !== undefined ? { ownerId: input.ownerId } : {}),
        ...(input.sourceId !== undefined ? { sourceId: input.sourceId || null } : {}),
        ...(input.primaryContactId !== undefined
          ? { primaryContactId: input.primaryContactId || null }
          : {}),
        ...(input.estimatedValue !== undefined
          ? {
              estimatedValue:
                input.estimatedValue !== null
                  ? new Prisma.Decimal(input.estimatedValue.toFixed(2))
                  : null,
            }
          : {}),
        ...(input.serviceInterests !== undefined
          ? { serviceInterestJson: input.serviceInterests }
          : {}),
        ...(input.needSummary !== undefined ? { needSummary: input.needSummary || null } : {}),
        ...(input.budgetRange !== undefined ? { budgetRange: input.budgetRange || null } : {}),
        ...(input.timeline !== undefined ? { timeline: input.timeline || null } : {}),
        ...(input.decisionProcess !== undefined
          ? { decisionProcess: input.decisionProcess || null }
          : {}),
        ...(input.nextFollowUpAt !== undefined
          ? { nextFollowUpAt: input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null }
          : {}),
        ...(input.disqualifyReason !== undefined
          ? { disqualifyReason: input.disqualifyReason || null }
          : {}),
        ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
      },
    });

    if (input.ownerId && input.ownerId !== existing.ownerId) {
      await writeAuditLog(tx, {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "lead.assigned",
        entityType: "lead",
        entityId: updated.id,
        metadata: { fromOwnerId: existing.ownerId, toOwnerId: input.ownerId },
        ip,
      });
    }

    return updated;
  });
}

export async function bulkAssignLeads(
  ctx: OrgContext,
  rawInput: { leadIds: string[]; ownerId: string },
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "leads.assign");
  const input = bulkAssignLeadsSchema.parse(rawInput);

  // Verify target owner is an active member of this organization
  const targetMember = await db.organizationMember.findFirst({
    where: {
      organizationId: ctx.organizationId,
      userId: input.ownerId,
      status: "active",
    },
  });
  if (!targetMember) {
    throw new AppError("NOT_FOUND", "Target owner is not an active member of this workspace");
  }

  return db.$transaction(async (tx) => {
    const result = await tx.lead.updateMany({
      where: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        id: { in: input.leadIds },
      },
      data: { ownerId: input.ownerId },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "leads.bulk_assigned",
      entityType: "lead",
      metadata: { count: result.count, targetOwnerId: input.ownerId },
      ip,
    });

    return { updatedCount: result.count };
  });
}

export async function archiveLead(
  ctx: OrgContext,
  id: string,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "leads.write");
  const existing = await db.lead.findFirst({
    where: { id, organizationId: ctx.organizationId, deletedAt: null },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Lead not found");
  if (!canAccessRecord(ctx, { organizationId: existing.organizationId, ownerId: existing.ownerId }, "leads.read_all")) {
    throw new AppError("FORBIDDEN", "You do not have permission to archive this lead");
  }

  return db.lead.update({
    where: { id: existing.id },
    data: { deletedAt: new Date() },
  });
}

// ============================================================================
// Global Search (permission-aware)
// ============================================================================

export async function globalSearch(
  ctx: OrgContext,
  rawQuery: string,
  db: PrismaClient = prisma,
) {
  const q = rawQuery.trim();
  if (q.length < 2) {
    return { companies: [], contacts: [], leads: [], deals: [], proposals: [] };
  }

  const canReadAllDeals =
    hasPermission(ctx, "deals.read_all") || ctx.organization.settings.bdVisibility === "all";

  const [companies, contacts, leads, deals, proposals] = await Promise.all([
    hasPermission(ctx, "companies.read")
      ? db.company.findMany({
          where: {
            organizationId: ctx.organizationId,
            deletedAt: null,
            OR: [{ name: { contains: q } }, { domain: { contains: q } }],
          },
          select: { id: true, name: true, domain: true },
          take: 6,
        })
      : [],
    hasPermission(ctx, "contacts.read")
      ? db.contact.findMany({
          where: {
            organizationId: ctx.organizationId,
            deletedAt: null,
            OR: [
              { firstName: { contains: q } },
              { lastName: { contains: q } },
              { email: { contains: q } },
              { phone: { contains: q } },
            ],
          },
          select: { id: true, firstName: true, lastName: true, email: true, phone: true },
          take: 6,
        })
      : [],
    hasPermission(ctx, "leads.read_all") || hasPermission(ctx, "leads.read_own")
      ? db.lead.findMany({
          where: {
            ...buildLeadVisibilityWhere(ctx),
            OR: [
              { company: { name: { contains: q } } },
              { needSummary: { contains: q } },
            ],
          },
          select: {
            id: true,
            status: true,
            health: true,
            company: { select: { name: true } },
          },
          take: 6,
        })
      : [],
    hasPermission(ctx, "deals.read_all") || hasPermission(ctx, "deals.write")
      ? db.deal.findMany({
          where: {
            organizationId: ctx.organizationId,
            deletedAt: null,
            ...(canReadAllDeals ? {} : { ownerId: ctx.userId }),
            OR: [{ name: { contains: q } }, { company: { name: { contains: q } } }],
          },
          select: {
            id: true,
            name: true,
            status: true,
            company: { select: { name: true } },
          },
          take: 6,
        })
      : [],
    hasPermission(ctx, "proposals.read")
      ? db.proposal.findMany({
          where: {
            organizationId: ctx.organizationId,
            OR: [{ title: { contains: q } }, { proposalNumber: { contains: q } }],
          },
          select: {
            id: true,
            title: true,
            proposalNumber: true,
            status: true,
          },
          take: 6,
        })
      : [],
  ]);

  return { companies, contacts, leads, deals, proposals };
}

// ============================================================================
// CSV / XLSX Import & CSV Export
// ============================================================================

export async function commitLeadImport(
  ctx: OrgContext,
  params: { filename: string; rows: ImportLeadRow[] },
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "leads.import");

  if (params.rows.length === 0) {
    throw new AppError("VALIDATION_ERROR", "No rows to import.");
  }
  if (params.rows.length > 5000) {
    throw new AppError("VALIDATION_ERROR", "Maximum 5,000 rows allowed per import batch.");
  }

  const errors: { row: number; message: string }[] = [];
  let createdRows = 0;
  let skippedRows = 0;

  // Ensure an import source exists
  const sourceName = `Import: ${params.filename.slice(0, 80)}`;
  let importSource = await db.leadSource.findFirst({
    where: { organizationId: ctx.organizationId, name: sourceName },
  });
  if (!importSource) {
    importSource = await db.leadSource.create({
      data: { organizationId: ctx.organizationId, name: sourceName, sourceType: "Import" },
    });
  }

  const industries = await db.industry.findMany({
    where: { OR: [{ organizationId: null }, { organizationId: ctx.organizationId }] },
  });
  const industryByLower = new Map(industries.map((i) => [i.name.toLowerCase(), i.id]));

  const validStatuses = new Set(["new", "contacted", "discovery", "qualified", "nurture", "disqualified"]);

  for (let i = 0; i < params.rows.length; i++) {
    const rowNumber = i + 2; // 1-indexed + header
    const parsed = importRowSchema.safeParse(params.rows[i]);
    if (!parsed.success) {
      skippedRows++;
      errors.push({ row: rowNumber, message: parsed.error.issues[0]?.message ?? "Invalid row" });
      continue;
    }

    const row = parsed.data;
    if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
      skippedRows++;
      errors.push({ row: rowNumber, message: `Invalid email: ${row.email}` });
      continue;
    }

    try {
      const domain = normalizeDomain(row.website);
      const normName = normalizeCompanyName(row.companyName);
      const industryId = row.industry ? industryByLower.get(row.industry.toLowerCase()) ?? null : null;

      let company = domain
        ? await db.company.findFirst({
            where: { organizationId: ctx.organizationId, domain, deletedAt: null },
          })
        : await db.company.findFirst({
            where: { organizationId: ctx.organizationId, normalizedName: normName, deletedAt: null },
          });

      if (!company) {
        company = await db.company.create({
          data: {
            organizationId: ctx.organizationId,
            name: row.companyName,
            normalizedName: normName,
            website: row.website || null,
            domain,
            industryId,
            phone: normalizePhoneSafe(row.phone),
            email: row.email ? row.email.toLowerCase() : null,
            ownerId: ctx.userId,
          },
        });
      }

      let primaryContactId: string | null = null;
      if (row.contactName) {
        const { firstName, lastName } = splitContactName(row.contactName);
        const contact = await db.contact.create({
          data: {
            organizationId: ctx.organizationId,
            companyId: company.id,
            firstName,
            lastName,
            designation: row.designation || null,
            phone: normalizePhoneSafe(row.phone),
            whatsapp: normalizePhoneSafe(row.phone),
            email: row.email ? row.email.toLowerCase() : null,
            ownerId: ctx.userId,
          },
        });
        primaryContactId = contact.id;
      }

      const rawVal = row.estimatedValue ? Number(row.estimatedValue.replace(/[^0-9.]/g, "")) : NaN;
      const estimatedValue = Number.isFinite(rawVal) && rawVal >= 0 ? new Prisma.Decimal(rawVal.toFixed(2)) : null;
      const statusLower = row.status.toLowerCase();
      const status = validStatuses.has(statusLower) ? statusLower : "new";

      await db.lead.create({
        data: {
          organizationId: ctx.organizationId,
          companyId: company.id,
          primaryContactId,
          ownerId: ctx.userId,
          sourceId: importSource.id,
          status,
          health: "warm",
          estimatedValue,
          currency: ctx.organization.defaultCurrency,
          notes: row.notes || null,
        },
      });

      createdRows++;
    } catch (err) {
      skippedRows++;
      errors.push({
        row: rowNumber,
        message: err instanceof Error ? err.message : "Failed to import row",
      });
    }
  }

  const batch = await db.importBatch.create({
    data: {
      organizationId: ctx.organizationId,
      entityType: "leads",
      filename: params.filename,
      totalRows: params.rows.length,
      createdRows,
      skippedRows,
      errorReportJson: errors.length > 0 ? (errors as unknown as Prisma.InputJsonValue) : undefined,
      createdById: ctx.userId,
    },
  });

  await writeAuditLog(db, {
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "leads.imported",
    entityType: "import_batch",
    entityId: batch.id,
    metadata: { filename: params.filename, totalRows: params.rows.length, createdRows, skippedRows },
    ip,
  });

  return { batch, createdRows, skippedRows, errors };
}

export async function exportLeadsCsv(
  ctx: OrgContext,
  filters?: LeadListFilters,
  ip?: string | null,
  db: PrismaClient = prisma,
): Promise<string> {
  requirePermission(ctx, "leads.export");
  const leads = await listLeads(ctx, filters, db);

  const header = [
    "Company",
    "Website",
    "Industry",
    "Contact",
    "Phone",
    "Email",
    "Status",
    "Health",
    "Estimated Value",
    "Currency",
    "Owner",
    "Source",
    "Next Follow-up",
  ];

  const lines = [
    header.map(escapeCsvCell).join(","),
    ...leads.map((l) =>
      [
        l.company.name,
        l.company.website ?? "",
        l.company.industry?.name ?? "",
        l.primaryContact
          ? `${l.primaryContact.firstName} ${l.primaryContact.lastName ?? ""}`.trim()
          : "",
        l.primaryContact?.phone ?? "",
        l.primaryContact?.email ?? "",
        l.status,
        l.health,
        l.estimatedValue ? l.estimatedValue.toString() : "",
        l.currency,
        l.owner.name,
        l.source?.name ?? "",
        l.nextFollowUpAt ? l.nextFollowUpAt.toISOString() : "",
      ]
        .map(escapeCsvCell)
        .join(","),
    ),
  ];

  await writeAuditLog(db, {
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "leads.exported",
    entityType: "lead",
    metadata: { rowCount: leads.length },
    ip,
  });

  return lines.join("\r\n");
}
