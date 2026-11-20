import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { PERMISSION_CATALOGUE, ROLE_PRESETS, type RoleKey } from "@/lib/permissions/catalogue";
import { DEFAULT_WORKSPACE_SETTINGS } from "@/lib/permissions";

type Row = Record<string, unknown>;

type RelationMeta = {
  target: ModelName;
  type: "one" | "many";
  fk: string;
  targetField?: string;
};

type ModelName =
  | "appMeta"
  | "user"
  | "session"
  | "account"
  | "verification"
  | "organization"
  | "role"
  | "permission"
  | "rolePermission"
  | "organizationMember"
  | "invitation"
  | "userPreference"
  | "auditLog"
  | "industry"
  | "leadSource"
  | "serviceOption"
  | "tag"
  | "entityTag"
  | "company"
  | "contact"
  | "lead"
  | "importBatch"
  | "pipeline"
  | "pipelineStage"
  | "deal"
  | "dealStageHistory"
  | "dealContact"
  | "dealCommercial"
  | "salesTarget"
  | "task"
  | "activity"
  | "meeting"
  | "notification"
  | "aiGeneration"
  | "aiUsageLog"
  | "researchReport"
  | "researchSource"
  | "knowledgeDocument"
  | "proposalTemplate"
  | "proposal"
  | "proposalLineItem"
  | "proposalPaymentMilestone"
  | "proposalApproval"
  | "job";

const SEED_ORG_ID = "11111111-1111-4111-8111-111111111111";
const SEED_OWNER_ID = "22222222-2222-4222-8222-222222222222";
const SEED_OWNER_PASSWORD_HASH =
  "2c1f4691fd896e2967608407d24d4045:38bbae6a0a50fcebd1254074ec5325cdc6e0ec32fdf6661a7d9b01446e6c60f94d6e6e367ec12931b182039f059f35c7d67e41f85c4743a65e82f84e9f14c1a9";

const DECIMAL_FIELDS: Partial<Record<ModelName, Set<string>>> = {
  lead: new Set(["estimatedValue"]),
  deal: new Set(["amount", "finalAmount"]),
  dealCommercial: new Set(["approvedAmount", "discount", "internalCost"]),
  salesTarget: new Set(["targetAmount"]),
  proposal: new Set(["subtotal", "discount", "vatPercent", "vatAmount", "totalAmount"]),
  proposalLineItem: new Set(["quantity", "unitPrice", "amount"]),
  proposalPaymentMilestone: new Set(["percent", "amount"]),
};

const COMPOUND_KEYS: Record<string, string[]> = {
  roleId_permissionId: ["roleId", "permissionId"],
  organizationId_userId: ["organizationId", "userId"],
  userId_organizationId: ["userId", "organizationId"],
  organizationId_name: ["organizationId", "name"],
  tagId_entityType_entityId: ["tagId", "entityType", "entityId"],
  dealId_contactId: ["dealId", "contactId"],
  organizationId_userId_dedupeKey: ["organizationId", "userId", "dedupeKey"],
  organizationId_proposalNumber_version: ["organizationId", "proposalNumber", "version"],
};

const RELATIONS: Partial<Record<ModelName, Record<string, RelationMeta>>> = {
  user: {
    sessions: { target: "session", type: "many", fk: "userId" },
    accounts: { target: "account", type: "many", fk: "userId" },
    memberships: { target: "organizationMember", type: "many", fk: "userId" },
  },
  session: {
    user: { target: "user", type: "one", fk: "userId" },
  },
  account: {
    user: { target: "user", type: "one", fk: "userId" },
  },
  organization: {
    members: { target: "organizationMember", type: "many", fk: "organizationId" },
    roles: { target: "role", type: "many", fk: "organizationId" },
    invitations: { target: "invitation", type: "many", fk: "organizationId" },
  },
  role: {
    organization: { target: "organization", type: "one", fk: "organizationId" },
    rolePermissions: { target: "rolePermission", type: "many", fk: "roleId" },
    members: { target: "organizationMember", type: "many", fk: "roleId" },
  },
  permission: {
    rolePermissions: { target: "rolePermission", type: "many", fk: "permissionId" },
  },
  rolePermission: {
    role: { target: "role", type: "one", fk: "roleId" },
    permission: { target: "permission", type: "one", fk: "permissionId" },
  },
  organizationMember: {
    organization: { target: "organization", type: "one", fk: "organizationId" },
    user: { target: "user", type: "one", fk: "userId" },
    role: { target: "role", type: "one", fk: "roleId" },
  },
  invitation: {
    organization: { target: "organization", type: "one", fk: "organizationId" },
    role: { target: "role", type: "one", fk: "roleId" },
    invitedBy: { target: "user", type: "one", fk: "invitedById" },
  },
  userPreference: {
    user: { target: "user", type: "one", fk: "userId" },
    organization: { target: "organization", type: "one", fk: "organizationId" },
  },
  auditLog: {
    organization: { target: "organization", type: "one", fk: "organizationId" },
    actor: { target: "user", type: "one", fk: "actorId" },
  },
  industry: {
    companies: { target: "company", type: "many", fk: "industryId" },
  },
  leadSource: {
    leads: { target: "lead", type: "many", fk: "sourceId" },
  },
  serviceOption: {
    deals: { target: "deal", type: "many", fk: "serviceCategoryId" },
  },
  tag: {
    entityTags: { target: "entityTag", type: "many", fk: "tagId" },
  },
  entityTag: {
    tag: { target: "tag", type: "one", fk: "tagId" },
  },
  company: {
    organization: { target: "organization", type: "one", fk: "organizationId" },
    industry: { target: "industry", type: "one", fk: "industryId" },
    owner: { target: "user", type: "one", fk: "ownerId" },
    contacts: { target: "contact", type: "many", fk: "companyId" },
    leads: { target: "lead", type: "many", fk: "companyId" },
    deals: { target: "deal", type: "many", fk: "companyId" },
    researchReports: { target: "researchReport", type: "many", fk: "companyId" },
  },
  contact: {
    organization: { target: "organization", type: "one", fk: "organizationId" },
    company: { target: "company", type: "one", fk: "companyId" },
    owner: { target: "user", type: "one", fk: "ownerId" },
    primaryLeads: { target: "lead", type: "many", fk: "primaryContactId" },
    primaryDeals: { target: "deal", type: "many", fk: "primaryContactId" },
    dealContacts: { target: "dealContact", type: "many", fk: "contactId" },
  },
  lead: {
    organization: { target: "organization", type: "one", fk: "organizationId" },
    company: { target: "company", type: "one", fk: "companyId" },
    primaryContact: { target: "contact", type: "one", fk: "primaryContactId" },
    owner: { target: "user", type: "one", fk: "ownerId" },
    source: { target: "leadSource", type: "one", fk: "sourceId" },
    convertedDeal: { target: "deal", type: "one", fk: "id", targetField: "leadId" },
  },
  importBatch: {
    createdBy: { target: "user", type: "one", fk: "createdById" },
  },
  pipeline: {
    stages: { target: "pipelineStage", type: "many", fk: "pipelineId" },
    deals: { target: "deal", type: "many", fk: "pipelineId" },
  },
  pipelineStage: {
    pipeline: { target: "pipeline", type: "one", fk: "pipelineId" },
    deals: { target: "deal", type: "many", fk: "stageId" },
  },
  deal: {
    organization: { target: "organization", type: "one", fk: "organizationId" },
    pipeline: { target: "pipeline", type: "one", fk: "pipelineId" },
    stage: { target: "pipelineStage", type: "one", fk: "stageId" },
    company: { target: "company", type: "one", fk: "companyId" },
    lead: { target: "lead", type: "one", fk: "leadId" },
    primaryContact: { target: "contact", type: "one", fk: "primaryContactId" },
    owner: { target: "user", type: "one", fk: "ownerId" },
    serviceCategory: { target: "serviceOption", type: "one", fk: "serviceCategoryId" },
    stageHistory: { target: "dealStageHistory", type: "many", fk: "dealId" },
    contacts: { target: "dealContact", type: "many", fk: "dealId" },
    commercials: { target: "dealCommercial", type: "one", fk: "id", targetField: "dealId" },
    proposals: { target: "proposal", type: "many", fk: "dealId" },
  },
  dealStageHistory: {
    deal: { target: "deal", type: "one", fk: "dealId" },
    fromStage: { target: "pipelineStage", type: "one", fk: "fromStageId" },
    toStage: { target: "pipelineStage", type: "one", fk: "toStageId" },
    changedBy: { target: "user", type: "one", fk: "changedById" },
  },
  dealContact: {
    deal: { target: "deal", type: "one", fk: "dealId" },
    contact: { target: "contact", type: "one", fk: "contactId" },
  },
  dealCommercial: {
    deal: { target: "deal", type: "one", fk: "dealId" },
  },
  salesTarget: {
    user: { target: "user", type: "one", fk: "userId" },
  },
  task: {
    assignedTo: { target: "user", type: "one", fk: "assignedToId" },
    createdBy: { target: "user", type: "one", fk: "createdById" },
  },
  activity: {
    actor: { target: "user", type: "one", fk: "actorId" },
  },
  meeting: {
    organizer: { target: "user", type: "one", fk: "organizerId" },
  },
  notification: {
    user: { target: "user", type: "one", fk: "userId" },
  },
  aiGeneration: {
    user: { target: "user", type: "one", fk: "userId" },
    approvedBy: { target: "user", type: "one", fk: "approvedById" },
  },
  aiUsageLog: {
    user: { target: "user", type: "one", fk: "userId" },
  },
  researchReport: {
    company: { target: "company", type: "one", fk: "companyId" },
    createdBy: { target: "user", type: "one", fk: "createdById" },
    sources: { target: "researchSource", type: "many", fk: "reportId" },
  },
  researchSource: {
    report: { target: "researchReport", type: "one", fk: "reportId" },
  },
  knowledgeDocument: {
    uploadedBy: { target: "user", type: "one", fk: "uploadedById" },
  },
  proposalTemplate: {
    proposals: { target: "proposal", type: "many", fk: "templateId" },
  },
  proposal: {
    organization: { target: "organization", type: "one", fk: "organizationId" },
    deal: { target: "deal", type: "one", fk: "dealId" },
    template: { target: "proposalTemplate", type: "one", fk: "templateId" },
    createdBy: { target: "user", type: "one", fk: "createdById" },
    lineItems: { target: "proposalLineItem", type: "many", fk: "proposalId" },
    milestones: { target: "proposalPaymentMilestone", type: "many", fk: "proposalId" },
    approvals: { target: "proposalApproval", type: "many", fk: "proposalId" },
  },
  proposalLineItem: {
    proposal: { target: "proposal", type: "one", fk: "proposalId" },
  },
  proposalPaymentMilestone: {
    proposal: { target: "proposal", type: "one", fk: "proposalId" },
  },
  proposalApproval: {
    proposal: { target: "proposal", type: "one", fk: "proposalId" },
    approver: { target: "user", type: "one", fk: "approverId" },
  },
};

type StoreState = {
  tables: Record<ModelName, Row[]>;
  revokedTokens: Set<string>;
};

const globalStore = globalThis as unknown as { __dealpilotVercelMemory?: StoreState };

function toDecimal(val: unknown): Prisma.Decimal | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Prisma.Decimal) return val;
  if (typeof val === "number" || typeof val === "string") {
    return new Prisma.Decimal(val);
  }
  if (typeof val === "object" && "toString" in val) {
    return new Prisma.Decimal(String(val));
  }
  return null;
}

function normalizeModelRow(model: ModelName, input: Row): Row {
  const decimals = DECIMAL_FIELDS[model];
  const now = new Date();
  const row: Row = { ...input };

  if (model !== "appMeta" && model !== "rolePermission" && !row.id) {
    row.id = randomUUID();
  }
  if ("createdAt" in row === false && model !== "appMeta" && model !== "rolePermission" && model !== "dealContact" && model !== "dealStageHistory" && model !== "entityTag" && model !== "dealCommercial" && model !== "proposalLineItem" && model !== "proposalPaymentMilestone" && model !== "activity" && model !== "researchReport" && model !== "researchSource" && model !== "pipelineStage") {
    row.createdAt = now;
  }

  // Model-specific defaults matching schema.prisma
  if (model === "user") {
    row.emailVerified ??= false;
    row.status ??= "active";
    row.image ??= null;
    row.updatedAt ??= now;
  } else if (model === "session") {
    row.updatedAt ??= now;
    row.ipAddress ??= null;
    row.userAgent ??= null;
    row.activeOrganizationId ??= null;
  } else if (model === "account") {
    row.updatedAt ??= now;
    row.accessToken ??= null;
    row.refreshToken ??= null;
    row.idToken ??= null;
    row.accessTokenExpiresAt ??= null;
    row.refreshTokenExpiresAt ??= null;
    row.scope ??= null;
    row.password ??= null;
  } else if (model === "organization") {
    row.timezone ??= "Asia/Dhaka";
    row.defaultCurrency ??= "BDT";
    row.locale ??= "en";
    row.industry ??= null;
    row.logoKey ??= null;
    row.settingsJson ??= null;
    row.updatedAt ??= now;
  } else if (model === "role") {
    row.isSystem ??= false;
    row.organizationId ??= null;
    row.updatedAt ??= now;
  } else if (model === "organizationMember") {
    row.status ??= "active";
    row.joinedAt ??= null;
    row.updatedAt ??= now;
  } else if (model === "invitation") {
    row.acceptedAt ??= null;
    row.revokedAt ??= null;
    row.updatedAt ??= now;
  } else if (model === "company") {
    row.country ??= "Bangladesh";
    row.status ??= "active";
    row.isDemo ??= false;
    row.deletedAt ??= null;
    row.website ??= null;
    row.domain ??= null;
    row.industryId ??= null;
    row.sizeBand ??= null;
    row.city ??= null;
    row.address ??= null;
    row.linkedinUrl ??= null;
    row.facebookUrl ??= null;
    row.phone ??= null;
    row.email ??= null;
    row.ownerId ??= null;
    row.description ??= null;
    row.updatedAt ??= now;
  } else if (model === "contact") {
    row.isDemo ??= false;
    row.deletedAt ??= null;
    row.companyId ??= null;
    row.lastName ??= null;
    row.designation ??= null;
    row.email ??= null;
    row.phone ??= null;
    row.whatsapp ??= null;
    row.linkedinUrl ??= null;
    row.preferredChannel ??= null;
    row.ownerId ??= null;
    row.consentNotes ??= null;
    row.updatedAt ??= now;
  } else if (model === "lead") {
    row.status ??= "new";
    row.health ??= "warm";
    row.currency ??= "BDT";
    row.isDemo ??= false;
    row.deletedAt ??= null;
    row.primaryContactId ??= null;
    row.sourceId ??= null;
    row.estimatedValue ??= null;
    row.serviceInterestJson ??= null;
    row.needSummary ??= null;
    row.budgetRange ??= null;
    row.timeline ??= null;
    row.decisionProcess ??= null;
    row.fitScore ??= null;
    row.nextFollowUpAt ??= null;
    row.lastActivityAt ??= null;
    row.convertedDealId ??= null;
    row.disqualifyReason ??= null;
    row.notes ??= null;
    row.updatedAt ??= now;
  } else if (model === "pipeline") {
    row.isDefault ??= false;
    row.isActive ??= true;
    row.updatedAt ??= now;
  } else if (model === "pipelineStage") {
    row.probabilityDefault ??= 20;
    row.isWon ??= false;
    row.isLost ??= false;
    row.requiredFieldsJson ??= null;
  } else if (model === "deal") {
    row.amount ??= new Prisma.Decimal(0);
    row.currency ??= "BDT";
    row.probability ??= 20;
    row.status ??= "open";
    row.version ??= 1;
    row.isDemo ??= false;
    row.deletedAt ??= null;
    row.leadId ??= null;
    row.primaryContactId ??= null;
    row.expectedCloseDate ??= null;
    row.serviceCategoryId ??= null;
    row.closedAt ??= null;
    row.finalAmount ??= null;
    row.lossReason ??= null;
    row.nextAction ??= null;
    row.nextActionAt ??= null;
    row.lastActivityAt ??= null;
    row.requirementsJson ??= null;
    row.updatedAt ??= now;
  } else if (model === "dealStageHistory") {
    row.changedAt ??= now;
    row.fromStageId ??= null;
  } else if (model === "dealCommercial") {
    row.approvedAmount ??= null;
    row.discount ??= null;
    row.internalCost ??= null;
    row.marginNote ??= null;
    row.updatedAt ??= now;
  } else if (model === "salesTarget") {
    row.periodType ??= "month";
    row.currency ??= "BDT";
    row.targetMeetings ??= 0;
    row.targetProposals ??= 0;
    row.userId ??= null;
    row.updatedAt ??= now;
  } else if (model === "task") {
    row.type ??= "follow_up";
    row.priority ??= "medium";
    row.status ??= "open";
    row.source ??= "manual";
    row.description ??= null;
    row.reminderAt ??= null;
    row.relatedEntityType ??= null;
    row.relatedEntityId ??= null;
    row.companyId ??= null;
    row.completedAt ??= null;
    row.updatedAt ??= now;
  } else if (model === "activity") {
    row.occurredAt ??= now;
    row.actorId ??= null;
    row.companyId ??= null;
    row.subject ??= null;
    row.body ??= null;
    row.direction ??= null;
    row.metadataJson ??= null;
  } else if (model === "meeting") {
    row.timezone ??= "Asia/Dhaka";
    row.status ??= "scheduled";
    row.locationOrLink ??= null;
    row.relatedEntityType ??= null;
    row.relatedEntityId ??= null;
    row.companyId ??= null;
    row.agenda ??= null;
    row.notes ??= null;
    row.outcome ??= null;
    row.updatedAt ??= now;
  } else if (model === "notification") {
    row.body ??= null;
    row.actionUrl ??= null;
    row.dedupeKey ??= null;
    row.readAt ??= null;
  } else if (model === "aiGeneration") {
    row.status ??= "draft";
    row.contextType ??= null;
    row.contextId ??= null;
    row.inputSummary ??= null;
    row.approvedById ??= null;
    row.approvedAt ??= null;
  } else if (model === "aiUsageLog") {
    row.inputTokens ??= 0;
    row.outputTokens ??= 0;
    row.latencyMs ??= 0;
    row.errorCode ??= null;
  } else if (model === "researchReport") {
    row.status ??= "draft";
    row.researchedAt ??= now;
  } else if (model === "researchSource") {
    row.retrievedAt ??= now;
    row.title ??= null;
    row.excerptHash ??= null;
  } else if (model === "knowledgeDocument") {
    row.version ??= 1;
    row.status ??= "draft";
    row.updatedAt ??= now;
  } else if (model === "proposalTemplate") {
    row.version ??= 1;
    row.isActive ??= true;
    row.updatedAt ??= now;
  } else if (model === "proposal") {
    row.version ??= 1;
    row.status ??= "draft";
    row.subtotal ??= new Prisma.Decimal(0);
    row.discount ??= new Prisma.Decimal(0);
    row.vatPercent ??= new Prisma.Decimal(0);
    row.vatAmount ??= new Prisma.Decimal(0);
    row.totalAmount ??= new Prisma.Decimal(0);
    row.currency ??= "BDT";
    row.templateId ??= null;
    row.validUntil ??= null;
    row.pdfStorageKey ??= null;
    row.sentAt ??= null;
    row.updatedAt ??= now;
  } else if (model === "proposalLineItem") {
    row.quantity ??= new Prisma.Decimal(1);
    row.sortOrder ??= 0;
    row.description ??= null;
  } else if (model === "proposalPaymentMilestone") {
    row.sortOrder ??= 0;
  } else if (model === "proposalApproval") {
    row.status ??= "pending";
    row.comment ??= null;
    row.decidedAt ??= null;
  } else if (model === "job") {
    row.status ??= "queued";
    row.runAt ??= now;
    row.attempts ??= 0;
    row.lastError ??= null;
    row.correlationId ??= null;
    row.updatedAt ??= now;
  } else if (model === "appMeta") {
    row.updatedAt ??= now;
  } else if (model === "auditLog") {
    row.actorId ??= null;
    row.entityId ??= null;
    row.metadataJson ??= null;
    row.ip ??= null;
  }

  if (decimals) {
    for (const field of decimals) {
      if (row[field] !== undefined && row[field] !== null) {
        row[field] = toDecimal(row[field]);
      }
    }
  }

  return row;
}

function createInitialStore(): StoreState {
  const now = new Date();
  const tables: Record<ModelName, Row[]> = {
    appMeta: [{ key: "schema_phase", value: "8", updatedAt: now }],
    user: [],
    session: [],
    account: [],
    verification: [],
    organization: [],
    role: [],
    permission: [],
    rolePermission: [],
    organizationMember: [],
    invitation: [],
    userPreference: [],
    auditLog: [],
    industry: [],
    leadSource: [],
    serviceOption: [],
    tag: [],
    entityTag: [],
    company: [],
    contact: [],
    lead: [],
    importBatch: [],
    pipeline: [],
    pipelineStage: [],
    deal: [],
    dealStageHistory: [],
    dealContact: [],
    dealCommercial: [],
    salesTarget: [],
    task: [],
    activity: [],
    meeting: [],
    notification: [],
    aiGeneration: [],
    aiUsageLog: [],
    researchReport: [],
    researchSource: [],
    knowledgeDocument: [],
    proposalTemplate: [],
    proposal: [],
    proposalLineItem: [],
    proposalPaymentMilestone: [],
    proposalApproval: [],
    job: [],
  };

  // Seed Permissions & Roles
  const permIdByKey = new Map<string, string>();
  for (const perm of PERMISSION_CATALOGUE) {
    const id = randomUUID();
    permIdByKey.set(perm.key, id);
    tables.permission.push({ id, key: perm.key, description: perm.description });
  }

  const roleIdByKey = new Map<RoleKey, string>();
  for (const [key, preset] of Object.entries(ROLE_PRESETS) as [
    RoleKey,
    (typeof ROLE_PRESETS)[RoleKey],
  ][]) {
    const roleId = randomUUID();
    roleIdByKey.set(key, roleId);
    tables.role.push(
      normalizeModelRow("role", {
        id: roleId,
        key,
        name: preset.name,
        isSystem: true,
        organizationId: null,
        createdAt: now,
      }),
    );
    for (const pKey of preset.permissions) {
      const permissionId = permIdByKey.get(pKey);
      if (permissionId) {
        tables.rolePermission.push({ roleId, permissionId });
      }
    }
  }

  // Seed Workspace & Owner
  tables.organization.push(
    normalizeModelRow("organization", {
      id: SEED_ORG_ID,
      name: "Dcastalia Limited",
      slug: "dcastalia",
      timezone: "Asia/Dhaka",
      defaultCurrency: "BDT",
      locale: "en",
      industry: "Technology",
      settingsJson: DEFAULT_WORKSPACE_SETTINGS as unknown as Row,
      createdAt: now,
    }),
  );

  tables.user.push(
    normalizeModelRow("user", {
      id: SEED_OWNER_ID,
      name: process.env.SEED_OWNER_NAME || "Emon",
      email: (process.env.SEED_OWNER_EMAIL || "emon@dcastalia.com").toLowerCase().trim(),
      emailVerified: true,
      status: "active",
      createdAt: now,
    }),
  );

  tables.account.push(
    normalizeModelRow("account", {
      id: randomUUID(),
      userId: SEED_OWNER_ID,
      accountId: SEED_OWNER_ID,
      providerId: "credential",
      password: SEED_OWNER_PASSWORD_HASH,
      createdAt: now,
    }),
  );

  tables.organizationMember.push(
    normalizeModelRow("organizationMember", {
      id: randomUUID(),
      organizationId: SEED_ORG_ID,
      userId: SEED_OWNER_ID,
      roleId: roleIdByKey.get("owner")!,
      status: "active",
      joinedAt: now,
      createdAt: now,
    }),
  );

  // Seed Pipeline & Stages
  const pipelineId = randomUUID();
  tables.pipeline.push(
    normalizeModelRow("pipeline", {
      id: pipelineId,
      organizationId: SEED_ORG_ID,
      name: "Sales Pipeline",
      isDefault: true,
      isActive: true,
      createdAt: now,
    }),
  );

  const stageDefs = [
    { name: "Requirement Analysis", sortOrder: 1, probabilityDefault: 20, isWon: false, isLost: false },
    { name: "Proposal Pending", sortOrder: 2, probabilityDefault: 35, isWon: false, isLost: false },
    { name: "Proposal Sent", sortOrder: 3, probabilityDefault: 50, isWon: false, isLost: false },
    { name: "Follow-up / Negotiation", sortOrder: 4, probabilityDefault: 70, isWon: false, isLost: false },
    { name: "Won", sortOrder: 5, probabilityDefault: 100, isWon: true, isLost: false },
    { name: "Lost", sortOrder: 6, probabilityDefault: 0, isWon: false, isLost: true },
  ];
  const stageIds: string[] = [];
  for (const s of stageDefs) {
    const id = randomUUID();
    stageIds.push(id);
    tables.pipelineStage.push(
      normalizeModelRow("pipelineStage", {
        id,
        organizationId: SEED_ORG_ID,
        pipelineId,
        ...s,
      }),
    );
  }

  // Seed Proposal Template
  const tplId = randomUUID();
  tables.proposalTemplate.push(
    normalizeModelRow("proposalTemplate", {
      id: tplId,
      organizationId: SEED_ORG_ID,
      name: "Corporate Website Proposal",
      serviceType: "Corporate Website",
      sectionsJson: [
        { key: "executive_overview", title: "Executive Overview", aiEnabled: true, required: true, defaultContent: "We are pleased to present this proposal tailored to your organization's digital goals." },
        { key: "project_understanding", title: "Project Understanding", aiEnabled: true, required: true, defaultContent: "Summary of client objectives, target audience, and business challenges." },
        { key: "proposed_solution", title: "Proposed Solution", aiEnabled: true, required: true, defaultContent: "Modern, fast, responsive corporate digital presence built with scalable architecture." },
        { key: "sitemap_inventory", title: "Sitemap / Page Inventory", aiEnabled: true, required: true, defaultContent: "Home, About Us, Services/Solutions, Portfolio/Projects, News/Insights, Career, Contact." },
        { key: "functional_scope", title: "Functional Scope", aiEnabled: true, required: true, defaultContent: "CMS management, inquiry capture, SEO structure, security hardening, and analytics." },
        { key: "technical_approach", title: "Technical Approach", aiEnabled: true, required: false, defaultContent: "Clean modular stack, mobile-first layout, WCAG accessibility, and automated backups." },
        { key: "deliverables", title: "Deliverables", aiEnabled: true, required: true, defaultContent: "UI/UX design, frontend & backend build, CMS training, QA report, and production launch." },
        { key: "project_timeline", title: "Project Timeline", aiEnabled: true, required: true, defaultContent: "Week 1–2 Discovery & UI/UX, Week 3–5 Development, Week 6 QA & Launch." },
        { key: "support_warranty", title: "Support & Warranty", aiEnabled: false, required: true, defaultContent: "90-day post-launch warranty for bug fixes; optional annual maintenance SLA available." },
        { key: "assumptions_exclusions", title: "Assumptions & Exclusions", aiEnabled: false, required: false, defaultContent: "Third-party paid licenses, stock assets, and domain/hosting fees unless listed in pricing." },
        { key: "terms_conditions", title: "Terms & Conditions", aiEnabled: false, required: true, defaultContent: "Proposal valid for 30 days. Payments due against milestone sign-offs." },
        { key: "about_dcastalia", title: "About Dcastalia", aiEnabled: false, required: false, defaultContent: "Dcastalia Limited is a full-service software and digital engineering agency based in Dhaka." },
      ],
      version: 1,
      isActive: true,
      createdAt: now,
    }),
  );

  // Seed Approved Knowledge Document
  tables.knowledgeDocument.push(
    normalizeModelRow("knowledgeDocument", {
      id: randomUUID(),
      organizationId: SEED_ORG_ID,
      title: "Dcastalia Corporate Profile & Web Playbook",
      category: "playbook",
      version: 1,
      status: "approved",
      content:
        "Dcastalia Limited (Dhaka, Bangladesh) builds high-performance corporate websites, real estate portals, e-commerce platforms, custom software, and enterprise web applications. Key discovery questions: current website pain points, target launch date, CMS editing needs, integrations (ERP/CRM), and lead capture goals.",
      uploadedById: SEED_OWNER_ID,
      createdAt: now,
    }),
  );

  // Seed Industries
  const industries = [
    "Real Estate", "Manufacturing", "Financial Services", "Healthcare",
    "Education", "Retail & E-commerce", "FMCG", "Technology",
    "Telecommunications", "Hospitality", "Corporate/Conglomerate", "Others",
  ];
  let realEstateIndustryId: string | null = null;
  for (const name of industries) {
    const id = randomUUID();
    if (name === "Real Estate") realEstateIndustryId = id;
    tables.industry.push({ id, organizationId: null, name, createdAt: now });
  }

  // Seed Lead Sources
  const sources = [
    "Website Inquiry", "LinkedIn", "Facebook", "Referral", "Cold Calling",
    "Email Outreach", "Networking Event", "Existing Client", "Other",
  ];
  let webSourceId: string | null = null;
  for (const name of sources) {
    const id = randomUUID();
    if (name === "Website Inquiry") webSourceId = id;
    tables.leadSource.push({ id, organizationId: SEED_ORG_ID, name, sourceType: name, createdAt: now });
  }

  // Seed Service Options
  const services = [
    "Corporate Website", "Real Estate Website", "E-commerce", "Mobile App",
    "Custom Software", "ERP", "UI/UX", "SEO", "Digital Marketing", "Portal",
  ];
  let realEstateServiceId: string | null = null;
  for (const name of services) {
    const id = randomUUID();
    if (name === "Real Estate Website") realEstateServiceId = id;
    tables.serviceOption.push({ id, organizationId: SEED_ORG_ID, name, createdAt: now });
  }

  // Seed 1 clearly flagged demo flow (Company -> Contact -> Lead -> Deal -> Task -> Proposal)
  const demoCompanyId = randomUUID();
  const demoContactId = randomUUID();
  const demoLeadId = randomUUID();
  const demoDealId = randomUUID();
  const demoProposalId = randomUUID();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  tables.company.push(
    normalizeModelRow("company", {
      id: demoCompanyId,
      organizationId: SEED_ORG_ID,
      name: "Navana Digital Holdings (Demo)",
      normalizedName: "navana digital holdings (demo)",
      website: "https://example.com",
      domain: "example.com",
      industryId: realEstateIndustryId,
      city: "Dhaka",
      country: "Bangladesh",
      phone: "+8801711000001",
      email: "info@example.com",
      ownerId: SEED_OWNER_ID,
      isDemo: true,
      createdAt: now,
    }),
  );

  tables.contact.push(
    normalizeModelRow("contact", {
      id: demoContactId,
      organizationId: SEED_ORG_ID,
      companyId: demoCompanyId,
      firstName: "Mahmud",
      lastName: "Hasan",
      designation: "Head of Digital",
      email: "mahmud@example.com",
      phone: "+8801711000001",
      preferredChannel: "whatsapp",
      ownerId: SEED_OWNER_ID,
      isDemo: true,
      createdAt: now,
    }),
  );

  tables.lead.push(
    normalizeModelRow("lead", {
      id: demoLeadId,
      organizationId: SEED_ORG_ID,
      companyId: demoCompanyId,
      primaryContactId: demoContactId,
      ownerId: SEED_OWNER_ID,
      sourceId: webSourceId,
      status: "qualified",
      health: "hot",
      estimatedValue: "650000.00",
      currency: "BDT",
      needSummary: "Interactive property showcase portal with project map and CRM lead capture.",
      nextFollowUpAt: tomorrow,
      isDemo: true,
      createdAt: now,
    }),
  );

  tables.deal.push(
    normalizeModelRow("deal", {
      id: demoDealId,
      organizationId: SEED_ORG_ID,
      pipelineId,
      stageId: stageIds[1],
      companyId: demoCompanyId,
      primaryContactId: demoContactId,
      ownerId: SEED_OWNER_ID,
      name: "Property Showcase Portal (Demo)",
      amount: "650000.00",
      currency: "BDT",
      probability: 35,
      serviceCategoryId: realEstateServiceId,
      status: "open",
      expectedCloseDate: nextMonth,
      nextAction: "Review technical scope and commercial proposal",
      nextActionAt: tomorrow,
      isDemo: true,
      createdAt: now,
    }),
  );

  tables.task.push(
    normalizeModelRow("task", {
      id: randomUUID(),
      organizationId: SEED_ORG_ID,
      title: "Send revised property portal sitemap & timeline",
      type: "follow_up",
      assignedToId: SEED_OWNER_ID,
      createdById: SEED_OWNER_ID,
      dueAt: tomorrow,
      priority: "high",
      status: "open",
      relatedEntityType: "deal",
      relatedEntityId: demoDealId,
      companyId: demoCompanyId,
      createdAt: now,
    }),
  );

  tables.proposal.push(
    normalizeModelRow("proposal", {
      id: demoProposalId,
      organizationId: SEED_ORG_ID,
      dealId: demoDealId,
      templateId: tplId,
      title: "Navana Digital Holdings — Property Showcase Portal (Demo)",
      proposalNumber: "DC-PRP-2026-001",
      version: 1,
      status: "draft",
      contentJson: [
        {
          key: "executive_overview",
          title: "Executive Overview",
          content: "Proposed modern property showcase website with Bangla & English support and lead capture.",
        },
        {
          key: "deliverables",
          title: "Deliverables",
          content: "Custom UI/UX, interactive project showcase, admin CMS, QA & launch support.",
        },
      ],
      subtotal: "650000.00",
      discount: "0.00",
      vatPercent: "0.00",
      vatAmount: "0.00",
      totalAmount: "650000.00",
      currency: "BDT",
      validUntil: nextMonth,
      createdById: SEED_OWNER_ID,
      createdAt: now,
    }),
  );

  tables.proposalLineItem.push(
    normalizeModelRow("proposalLineItem", {
      id: randomUUID(),
      proposalId: demoProposalId,
      itemType: "service",
      title: "Real Estate Showcase Platform & CMS",
      description: "Responsive web platform with project filter, gallery, and lead webhook.",
      quantity: "1",
      unitPrice: "650000.00",
      amount: "650000.00",
      sortOrder: 0,
    }),
  );

  tables.proposalPaymentMilestone.push(
    normalizeModelRow("proposalPaymentMilestone", {
      id: randomUUID(),
      proposalId: demoProposalId,
      label: "Work Order (30%)",
      percent: "30.00",
      amount: "195000.00",
      sortOrder: 0,
    }),
  );

  return { tables, revokedTokens: new Set<string>() };
}

function getStore(): StoreState {
  if (!globalStore.__dealpilotVercelMemory) {
    globalStore.__dealpilotVercelMemory = createInitialStore();
  }
  return globalStore.__dealpilotVercelMemory;
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (a instanceof Prisma.Decimal || b instanceof Prisma.Decimal) {
    return Number(a) - Number(b);
  }
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return String(a).localeCompare(String(b));
}

function toComparable(val: unknown): number | string | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) return val.getTime();
  if (val instanceof Prisma.Decimal) return Number(val);
  if (typeof val === "number" || typeof val === "boolean") return Number(val);
  return String(val);
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  if (a instanceof Date || b instanceof Date) {
    const ta = a instanceof Date ? a.getTime() : new Date(String(a)).getTime();
    const tb = b instanceof Date ? b.getTime() : new Date(String(b)).getTime();
    return ta === tb;
  }
  if (a instanceof Prisma.Decimal || b instanceof Prisma.Decimal) {
    return Number(a) === Number(b);
  }
  return a === b;
}

function expandWhere(where: Row | undefined): Row | undefined {
  if (!where) return undefined;
  const out: Row = {};
  for (const [k, v] of Object.entries(where)) {
    const compoundFields = COMPOUND_KEYS[k];
    if (compoundFields && v && typeof v === "object" && !Array.isArray(v)) {
      for (const field of compoundFields) {
        out[field] = (v as Row)[field];
      }
    } else {
      out[k] = v;
    }
  }
  return out;
}

function matchScalarFilter(actual: unknown, cond: unknown): boolean {
  if (cond === undefined) return true;
  if (
    cond === null ||
    typeof cond !== "object" ||
    cond instanceof Date ||
    cond instanceof Prisma.Decimal
  ) {
    return valuesEqual(actual, cond);
  }

  const filter = cond as Row;
  const operatorKeys = ["equals", "not", "in", "notIn", "lt", "lte", "gt", "gte", "contains", "startsWith", "endsWith", "mode", "is", "isNot", "some", "every", "none"];
  const hasOperator = Object.keys(filter).some((k) => operatorKeys.includes(k));
  if (!hasOperator) {
    return JSON.stringify(actual) === JSON.stringify(filter);
  }

  if ("equals" in filter && !valuesEqual(actual, filter.equals)) return false;
  if ("not" in filter) {
    const notVal = filter.not;
    if (notVal === null) {
      if (actual === null || actual === undefined) return false;
    } else if (matchScalarFilter(actual, notVal)) {
      return false;
    }
  }
  if ("in" in filter && Array.isArray(filter.in)) {
    if (!filter.in.some((item) => valuesEqual(actual, item))) return false;
  }
  if ("notIn" in filter && Array.isArray(filter.notIn)) {
    if (filter.notIn.some((item) => valuesEqual(actual, item))) return false;
  }
  if ("lt" in filter) {
    const ca = toComparable(actual);
    const cb = toComparable(filter.lt);
    if (ca === null || cb === null || !(ca < cb)) return false;
  }
  if ("lte" in filter) {
    const ca = toComparable(actual);
    const cb = toComparable(filter.lte);
    if (ca === null || cb === null || !(ca <= cb)) return false;
  }
  if ("gt" in filter) {
    const ca = toComparable(actual);
    const cb = toComparable(filter.gt);
    if (ca === null || cb === null || !(ca > cb)) return false;
  }
  if ("gte" in filter) {
    const ca = toComparable(actual);
    const cb = toComparable(filter.gte);
    if (ca === null || cb === null || !(ca >= cb)) return false;
  }
  if ("contains" in filter && typeof filter.contains === "string") {
    if (typeof actual !== "string") return false;
    if (!actual.toLowerCase().includes(filter.contains.toLowerCase())) return false;
  }
  if ("startsWith" in filter && typeof filter.startsWith === "string") {
    if (typeof actual !== "string") return false;
    if (!actual.toLowerCase().startsWith(filter.startsWith.toLowerCase())) return false;
  }
  if ("endsWith" in filter && typeof filter.endsWith === "string") {
    if (typeof actual !== "string") return false;
    if (!actual.toLowerCase().endsWith(filter.endsWith.toLowerCase())) return false;
  }
  return true;
}

function matchesWhere(store: StoreState, model: ModelName, row: Row, rawWhere: Row | undefined): boolean {
  const where = expandWhere(rawWhere);
  if (!where) return true;

  for (const [key, val] of Object.entries(where)) {
    if (val === undefined) continue;
    if (key === "AND") {
      const list = Array.isArray(val) ? val : [val];
      if (!list.every((sub) => matchesWhere(store, model, row, sub as Row))) return false;
      continue;
    }
    if (key === "OR") {
      const list = Array.isArray(val) ? val : [val];
      if (!list.some((sub) => matchesWhere(store, model, row, sub as Row))) return false;
      continue;
    }
    if (key === "NOT") {
      const list = Array.isArray(val) ? val : [val];
      if (list.some((sub) => matchesWhere(store, model, row, sub as Row))) return false;
      continue;
    }

    const rel = RELATIONS[model]?.[key];
    if (rel) {
      if (rel.type === "one") {
        const targetField = rel.targetField ?? "id";
        const fkVal = row[rel.fk];
        const related =
          fkVal === null || fkVal === undefined
            ? null
            : store.tables[rel.target].find((t) => valuesEqual(t[targetField], fkVal)) ?? null;
        if (val === null) {
          if (related !== null) return false;
        } else if (typeof val === "object" && val !== null && "is" in val) {
          const isTarget = (val as Row).is as Row | null;
          if (isTarget === null) {
            if (related !== null) return false;
          } else if (!related || !matchesWhere(store, rel.target, related, isTarget)) {
            return false;
          }
        } else {
          if (!related || !matchesWhere(store, rel.target, related, val as Row)) return false;
        }
      } else {
        const targetField = rel.targetField ?? rel.fk;
        const relatedList = store.tables[rel.target].filter((t) =>
          valuesEqual(t[targetField], row.id),
        );
        const relFilter = (val as Row) ?? {};
        if ("some" in relFilter) {
          if (!relatedList.some((r) => matchesWhere(store, rel.target, r, relFilter.some as Row))) {
            return false;
          }
        } else if ("every" in relFilter) {
          if (!relatedList.every((r) => matchesWhere(store, rel.target, r, relFilter.every as Row))) {
            return false;
          }
        } else if ("none" in relFilter) {
          if (relatedList.some((r) => matchesWhere(store, rel.target, r, relFilter.none as Row))) {
            return false;
          }
        }
      }
      continue;
    }

    if (!matchScalarFilter(row[key], val)) return false;
  }

  return true;
}

function getNestedSortValue(store: StoreState, model: ModelName, row: Row, orderItem: Row): { val: unknown; dir: "asc" | "desc" } {
  const entries = Object.entries(orderItem);
  if (entries.length === 0) return { val: null, dir: "asc" };
  const [field, spec] = entries[0];
  if (spec === "asc" || spec === "desc") {
    return { val: row[field], dir: spec };
  }
  const rel = RELATIONS[model]?.[field];
  if (rel && rel.type === "one" && typeof spec === "object" && spec !== null) {
    const targetField = rel.targetField ?? "id";
    const related = store.tables[rel.target].find((t) => valuesEqual(t[targetField], row[rel.fk]));
    if (!related) return { val: null, dir: "asc" };
    return getNestedSortValue(store, rel.target, related, spec as Row);
  }
  return { val: row[field], dir: "asc" };
}

function applyOrderBy(store: StoreState, model: ModelName, rows: Row[], orderBy: unknown): Row[] {
  if (!orderBy) return rows;
  const specs = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const spec of specs) {
      if (!spec || typeof spec !== "object") continue;
      const sA = getNestedSortValue(store, model, a, spec as Row);
      const sB = getNestedSortValue(store, model, b, spec as Row);
      const cmp = compareValues(sA.val, sB.val);
      if (cmp !== 0) {
        return sA.dir === "desc" ? -cmp : cmp;
      }
    }
    return 0;
  });
}

function projectRow(store: StoreState, model: ModelName, row: Row, args?: Row): Row {
  const out: Row = {};
  const includeSpec = args?.include as Row | undefined;
  const selectSpec = args?.select as Row | undefined;
  const rels = RELATIONS[model] ?? {};

  if (selectSpec) {
    for (const [key, val] of Object.entries(selectSpec)) {
      if (!val) continue;
      if (key === "_count") {
        out._count = computeCount(store, model, row, val);
        continue;
      }
      if (rels[key]) {
        out[key] = resolveRelation(store, model, row, rels[key], val === true ? undefined : (val as Row));
      } else {
        out[key] = row[key];
      }
    }
    return out;
  }

  Object.assign(out, row);
  if (includeSpec) {
    for (const [key, val] of Object.entries(includeSpec)) {
      if (!val) continue;
      if (key === "_count") {
        out._count = computeCount(store, model, row, val);
        continue;
      }
      if (rels[key]) {
        out[key] = resolveRelation(store, model, row, rels[key], val === true ? undefined : (val as Row));
      }
    }
  }
  return out;
}

function computeCount(store: StoreState, model: ModelName, row: Row, spec: unknown): Record<string, number> {
  const rels = RELATIONS[model] ?? {};
  const counts: Record<string, number> = {};
  const selectMap =
    typeof spec === "object" && spec !== null && "select" in spec
      ? ((spec as Row).select as Row)
      : {};

  for (const [relName, enabled] of Object.entries(selectMap)) {
    if (!enabled) continue;
    const rel = rels[relName];
    if (!rel) continue;
    const targetField = rel.targetField ?? rel.fk;
    const whereExtra =
      typeof enabled === "object" && enabled !== null && "where" in enabled
        ? ((enabled as Row).where as Row)
        : undefined;
    counts[relName] = store.tables[rel.target].filter(
      (item) =>
        valuesEqual(item[targetField], row.id) &&
        (!whereExtra || matchesWhere(store, rel.target, item, whereExtra)),
    ).length;
  }
  return counts;
}

function resolveRelation(store: StoreState, model: ModelName, row: Row, rel: RelationMeta, args?: Row): unknown {
  if (rel.type === "one") {
    const fkVal = rel.targetField ? row.id : row[rel.fk];
    if (fkVal === null || fkVal === undefined) return null;
    const matchField = rel.targetField ?? "id";
    const found = store.tables[rel.target].find((t) => valuesEqual(t[matchField], fkVal));
    if (!found) return null;
    if (args?.where && !matchesWhere(store, rel.target, found, args.where as Row)) return null;
    return projectRow(store, rel.target, found, args);
  }

  const targetField = rel.targetField ?? rel.fk;
  let items = store.tables[rel.target].filter((t) => valuesEqual(t[targetField], row.id));
  if (args?.where) {
    items = items.filter((t) => matchesWhere(store, rel.target, t, args.where as Row));
  }
  if (args?.orderBy) {
    items = applyOrderBy(store, rel.target, items, args.orderBy);
  }
  if (typeof args?.skip === "number") {
    items = items.slice(args.skip);
  }
  if (typeof args?.take === "number") {
    items = items.slice(0, args.take);
  }
  return items.map((item) => projectRow(store, rel.target, item, args));
}

function applyFieldMutation(model: ModelName, target: Row, patch: Row): void {
  const decimals = DECIMAL_FIELDS[model];
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (v && typeof v === "object" && !(v instanceof Date) && !(v instanceof Prisma.Decimal) && !Array.isArray(v)) {
      const op = v as Row;
      if ("increment" in op && typeof op.increment === "number") {
        target[k] = Number(target[k] ?? 0) + op.increment;
        continue;
      }
      if ("decrement" in op && typeof op.decrement === "number") {
        target[k] = Number(target[k] ?? 0) - op.decrement;
        continue;
      }
      if ("set" in op) {
        target[k] = decimals?.has(k) && op.set !== null ? toDecimal(op.set) : op.set;
        continue;
      }
    }
    target[k] = decimals?.has(k) && v !== null ? toDecimal(v) : v;
  }
  if ("updatedAt" in target) {
    target.updatedAt = new Date();
  }
}

function checkUniqueCollision(store: StoreState, model: ModelName, candidate: Row, ignoreId?: string): string | null {
  const rows = store.tables[model];
  if (model === "proposal") {
    const clash = rows.find(
      (r) =>
        r.id !== ignoreId &&
        r.organizationId === candidate.organizationId &&
        r.proposalNumber === candidate.proposalNumber &&
        r.version === candidate.version,
    );
    if (clash) return "Unique constraint failed on the fields: (`organization_id`, `proposal_number`, `version`)";
  }
  if (model === "user") {
    const clash = rows.find((r) => r.id !== ignoreId && r.email === candidate.email);
    if (clash) return "Unique constraint failed on the fields: (`email`)";
  }
  if (model === "deal" && candidate.leadId) {
    const clash = rows.find((r) => r.id !== ignoreId && r.leadId === candidate.leadId);
    if (clash) return "Unique constraint failed on the fields: (`lead_id`)";
  }
  if (model === "invitation") {
    const clash = rows.find((r) => r.id !== ignoreId && r.tokenHash === candidate.tokenHash);
    if (clash) return "Unique constraint failed on the fields: (`token_hash`)";
  }
  if (model === "tag") {
    const clash = rows.find(
      (r) => r.id !== ignoreId && r.organizationId === candidate.organizationId && r.name === candidate.name,
    );
    if (clash) return "Unique constraint failed on the fields: (`organization_id`, `name`)";
  }
  return null;
}

function createUniqueError(msg: string) {
  const err = new Error(msg) as Error & { code: string };
  err.code = "P2002";
  return err;
}

function hydrateColdStartSession(store: StoreState, where: Row | undefined): Row | null {
  const expanded = expandWhere(where);
  if (!expanded || typeof expanded.token !== "string" || expanded.token.length < 24) {
    return null;
  }
  const token = expanded.token;
  if (store.revokedTokens.has(token)) return null;

  const owner = store.tables.user.find((u) => u.id === SEED_OWNER_ID && u.status === "active");
  if (!owner) return null;

  const now = new Date();
  const synthesized = normalizeModelRow("session", {
    id: randomUUID(),
    token,
    userId: owner.id,
    activeOrganizationId: SEED_ORG_ID,
    expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    createdAt: now,
    updatedAt: now,
  });

  if (!matchesWhere(store, "session", synthesized, expanded)) {
    return null;
  }

  store.tables.session.push(synthesized);
  return synthesized;
}

function createNestedChildren(store: StoreState, model: ModelName, parentRow: Row, data: Row): Row {
  const rels = RELATIONS[model] ?? {};
  const scalarData: Row = {};
  const nestedOps: { rel: RelationMeta; spec: Row }[] = [];

  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    const rel = rels[k];
    if (rel && v && typeof v === "object") {
      nestedOps.push({ rel, spec: v as Row });
    } else {
      scalarData[k] = v;
    }
  }

  const normalized = normalizeModelRow(model, scalarData);
  const collision = checkUniqueCollision(store, model, normalized);
  if (collision) {
    throw createUniqueError(collision);
  }
  store.tables[model].push(normalized);

  for (const { rel, spec } of nestedOps) {
    const items = spec.create
      ? Array.isArray(spec.create)
        ? (spec.create as Row[])
        : [spec.create as Row]
      : [];
    const fkField = rel.type === "one" && rel.targetField ? rel.targetField : rel.fk;
    for (const childInput of items) {
      createNestedChildren(store, rel.target, normalized, {
        ...childInput,
        [fkField]: parentRow.id ?? normalized.id,
      });
    }
  }

  return normalized;
}

function createDelegate(store: StoreState, model: ModelName) {
  const rels = RELATIONS[model] ?? {};

  return {
    async findMany(args: Row = {}) {
      let rows = store.tables[model].filter((r) => matchesWhere(store, model, r, args.where as Row | undefined));
      if (args.orderBy) {
        rows = applyOrderBy(store, model, rows, args.orderBy);
      }
      const skip = typeof args.skip === "number" ? args.skip : 0;
      const take = typeof args.take === "number" ? args.take : undefined;
      rows = take !== undefined ? rows.slice(skip, skip + take) : rows.slice(skip);
      return rows.map((r) => projectRow(store, model, r, args));
    },

    async findFirst(args: Row = {}) {
      let rows = store.tables[model].filter((r) => matchesWhere(store, model, r, args.where as Row | undefined));
      if (rows.length === 0 && model === "session") {
        const hydrated = hydrateColdStartSession(store, args.where as Row | undefined);
        if (hydrated) rows = [hydrated];
      }
      if (args.orderBy) {
        rows = applyOrderBy(store, model, rows, args.orderBy);
      }
      return rows[0] ? projectRow(store, model, rows[0], args) : null;
    },

    async findUnique(args: Row = {}) {
      let found = store.tables[model].find((r) => matchesWhere(store, model, r, args.where as Row | undefined));
      if (!found && model === "session") {
        found = hydrateColdStartSession(store, args.where as Row | undefined) ?? undefined;
      }
      return found ? projectRow(store, model, found, args) : null;
    },

    async count(args: Row = {}) {
      return store.tables[model].filter((r) => matchesWhere(store, model, r, args.where as Row | undefined)).length;
    },

    async create(args: Row) {
      const rawData = (args.data as Row) ?? {};
      const draftId = (rawData.id as string | undefined) || (model !== "appMeta" && model !== "rolePermission" ? randomUUID() : undefined);
      const dataWithId = draftId ? { ...rawData, id: draftId } : rawData;
      const created = createNestedChildren(store, model, dataWithId, dataWithId);
      return projectRow(store, model, created, args);
    },

    async createMany(args: Row) {
      const items = Array.isArray(args.data) ? (args.data as Row[]) : [];
      let count = 0;
      for (const item of items) {
        try {
          createNestedChildren(store, model, item, item);
          count++;
        } catch (err) {
          if (args.skipDuplicates && (err as { code?: string }).code === "P2002") {
            continue;
          }
          throw err;
        }
      }
      return { count };
    },

    async update(args: Row) {
      const found = store.tables[model].find((r) => matchesWhere(store, model, r, args.where as Row | undefined));
      if (!found) {
        throw new Error(`Record to update not found in ${model}`);
      }
      const data = (args.data as Row) ?? {};
      const scalarPatch: Row = {};
      const nestedOps: { rel: RelationMeta; spec: Row }[] = [];

      for (const [k, v] of Object.entries(data)) {
        if (v === undefined) continue;
        const rel = rels[k];
        if (rel && v && typeof v === "object") {
          nestedOps.push({ rel, spec: v as Row });
        } else {
          scalarPatch[k] = v;
        }
      }

      const candidate = { ...found };
      applyFieldMutation(model, candidate, scalarPatch);
      const collision = checkUniqueCollision(store, model, candidate, String(found.id ?? ""));
      if (collision) {
        throw createUniqueError(collision);
      }
      Object.assign(found, candidate);

      for (const { rel, spec } of nestedOps) {
        const items = spec.create
          ? Array.isArray(spec.create)
            ? (spec.create as Row[])
            : [spec.create as Row]
          : [];
        const fkField = rel.type === "one" && rel.targetField ? rel.targetField : rel.fk;
        for (const childInput of items) {
          createNestedChildren(store, rel.target, found, {
            ...childInput,
            [fkField]: found.id,
          });
        }
      }

      return projectRow(store, model, found, args);
    },

    async updateMany(args: Row) {
      const matches = store.tables[model].filter((r) => matchesWhere(store, model, r, args.where as Row | undefined));
      const data = (args.data as Row) ?? {};
      for (const row of matches) {
        applyFieldMutation(model, row, data);
      }
      return { count: matches.length };
    },

    async upsert(args: Row) {
      const found = store.tables[model].find((r) => matchesWhere(store, model, r, args.where as Row | undefined));
      if (found) {
        return this.update({
          where: args.where,
          data: args.update,
          include: args.include,
          select: args.select,
        });
      }
      return this.create({
        data: args.create,
        include: args.include,
        select: args.select,
      });
    },

    async delete(args: Row) {
      const idx = store.tables[model].findIndex((r) => matchesWhere(store, model, r, args.where as Row | undefined));
      if (idx === -1) {
        throw new Error(`Record to delete not found in ${model}`);
      }
      const [removed] = store.tables[model].splice(idx, 1);
      if (model === "session" && typeof removed.token === "string") {
        store.revokedTokens.add(removed.token);
      }
      return projectRow(store, model, removed, args);
    },

    async deleteMany(args: Row = {}) {
      const kept: Row[] = [];
      let count = 0;
      for (const row of store.tables[model]) {
        if (matchesWhere(store, model, row, args.where as Row | undefined)) {
          if (model === "session" && typeof row.token === "string") {
            store.revokedTokens.add(row.token);
          }
          count++;
        } else {
          kept.push(row);
        }
      }
      store.tables[model] = kept;
      return { count };
    },
  };
}

export function createVercelMemoryPrismaClient(): PrismaClient {
  const store = getStore();
  const client: Record<string, unknown> = {};

  for (const model of Object.keys(store.tables) as ModelName[]) {
    client[model] = createDelegate(store, model);
  }

  client.$queryRaw = async () => [{ "1": 1 }];
  client.$executeRaw = async () => 1;
  client.$connect = async () => undefined;
  client.$disconnect = async () => undefined;
  client.$transaction = async <T>(arg: ((tx: PrismaClient) => Promise<T>) | Promise<unknown>[]) => {
    if (Array.isArray(arg)) {
      return Promise.all(arg);
    }
    return arg(client as unknown as PrismaClient);
  };

  return client as unknown as PrismaClient;
}
