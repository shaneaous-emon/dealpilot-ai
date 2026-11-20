import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { ROLE_PRESETS, type PermissionKey, type RoleKey } from "@/lib/permissions/catalogue";
import { DEFAULT_WORKSPACE_SETTINGS, type OrgContext } from "@/lib/permissions";

vi.mock("server-only", () => ({}));

import {
  archiveCompany,
  archiveContact,
  archiveLead,
  bulkAssignLeads,
  commitLeadImport,
  createCompany,
  exportLeadsCsv,
  findDuplicateCompanies,
  getCompanyById,
  getContactById,
  getLeadById,
  listLeads,
  quickCreateLead,
  updateCompany,
  updateLead,
} from "@/modules/crm/service";

const testDbUrl = process.env.TEST_DATABASE_URL;
if (!testDbUrl || !testDbUrl.includes("_test")) {
  throw new Error("TEST_DATABASE_URL must be configured and end with _test");
}

const db = new PrismaClient({ adapter: new PrismaMariaDb(testDbUrl) });

function makeCtx(
  org: { id: string; name: string; slug: string },
  user: { id: string; name: string; email: string },
  roleKey: RoleKey,
  bdVisibility: "own" | "all" = "own",
): OrgContext {
  const preset = ROLE_PRESETS[roleKey];
  return {
    userId: user.id,
    organizationId: org.id,
    roleKey,
    roleName: preset.name,
    permissions: new Set<PermissionKey>(preset.permissions),
    user: { ...user, image: null },
    organization: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      timezone: "Asia/Dhaka",
      defaultCurrency: "BDT",
      locale: "en",
      industry: null,
      settings: { ...DEFAULT_WORKSPACE_SETTINGS, bdVisibility },
    },
  };
}

describe("CRM service integration (duplicates, visibility, import/export, cross-tenant)", () => {
  const suffix = Date.now().toString(36);
  let ctxOwnerA: OrgContext;
  let ctxBdA1: OrgContext;
  let ctxBdA2: OrgContext;
  let ctxOwnerB: OrgContext;
  let roleMap: Map<RoleKey, string>;

  beforeAll(async () => {
    roleMap = new Map();
    for (const key of Object.keys(ROLE_PRESETS) as RoleKey[]) {
      const r = await db.role.findFirst({ where: { key, isSystem: true, organizationId: null } });
      if (r) roleMap.set(key, r.id);
    }

    const orgA = await db.organization.create({
      data: { name: `CRM Org A ${suffix}`, slug: `crm-org-a-${suffix}` },
    });
    const orgB = await db.organization.create({
      data: { name: `CRM Org B ${suffix}`, slug: `crm-org-b-${suffix}` },
    });

    const uOwnerA = await db.user.create({
      data: { name: "CRM Owner A", email: `crm-own-a-${suffix}@test.local`, status: "active" },
    });
    const uBdA1 = await db.user.create({
      data: { name: "BD A1", email: `crm-bd1-${suffix}@test.local`, status: "active" },
    });
    const uBdA2 = await db.user.create({
      data: { name: "BD A2", email: `crm-bd2-${suffix}@test.local`, status: "active" },
    });
    const uOwnerB = await db.user.create({
      data: { name: "CRM Owner B", email: `crm-own-b-${suffix}@test.local`, status: "active" },
    });

    await db.organizationMember.createMany({
      data: [
        { organizationId: orgA.id, userId: uOwnerA.id, roleId: roleMap.get("owner")!, status: "active" },
        { organizationId: orgA.id, userId: uBdA1.id, roleId: roleMap.get("bd_executive")!, status: "active" },
        { organizationId: orgA.id, userId: uBdA2.id, roleId: roleMap.get("bd_executive")!, status: "active" },
        { organizationId: orgB.id, userId: uOwnerB.id, roleId: roleMap.get("owner")!, status: "active" },
      ],
    });

    ctxOwnerA = makeCtx(orgA, uOwnerA, "owner", "own");
    ctxBdA1 = makeCtx(orgA, uBdA1, "bd_executive", "own");
    ctxBdA2 = makeCtx(orgA, uBdA2, "bd_executive", "own");
    ctxOwnerB = makeCtx(orgB, uOwnerB, "owner", "own");
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("detects duplicate companies and rejects duplicate domain within same org", async () => {
    const company = await createCompany(
      ctxOwnerA,
      { name: "Dcastalia Limited", website: "https://www.dcastalia.com" },
      db,
    );
    expect(company.domain).toBe("dcastalia.com");

    const matches = await findDuplicateCompanies(
      ctxOwnerA,
      { name: "Dcastalia Ltd", website: "dcastalia.com" },
      db,
    );
    expect(matches.some((m) => m.id === company.id)).toBe(true);

    // Same domain in same org conflicts
    await expect(
      createCompany(ctxOwnerA, { name: "Another Co", website: "https://dcastalia.com" }, db),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    // Same domain in Org B succeeds (tenant isolated)
    const orgBCo = await createCompany(
      ctxOwnerB,
      { name: "Dcastalia Client B", website: "https://dcastalia.com" },
      db,
    );
    expect(orgBCo.organizationId).toBe(ctxOwnerB.organizationId);
  });

  it("quick-creates lead with normalized +880 phone, Decimal value, and enforces disqualify reason", async () => {
    const lead = await quickCreateLead(
      ctxBdA1,
      {
        companyName: "Sheltech Pvt Ltd",
        website: "https://sheltech.com.bd",
        contactName: "Tariq Hasan",
        phone: "01711000111",
        email: "TARIQ@SHELTECH.COM.BD",
        health: "hot",
        estimatedValue: 350000,
      },
      db,
    );

    expect(lead.company.name).toBe("Sheltech Pvt Ltd");
    expect(lead.primaryContact?.firstName).toBe("Tariq");
    expect(lead.estimatedValue?.toFixed(2)).toBe("350000.00");

    const contact = await getContactById(ctxBdA1, lead.primaryContactId!, db);
    expect(contact.phone).toBe("+8801711000111");
    expect(contact.email).toBe("tariq@sheltech.com.bd");

    await expect(
      updateLead(ctxBdA1, lead.id, { status: "disqualified" }, "127.0.0.1", db),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const disq = await updateLead(
      ctxBdA1,
      lead.id,
      { status: "disqualified", disqualifyReason: "Budget postponed" },
      "127.0.0.1",
      db,
    );
    expect(disq.status).toBe("disqualified");
  });

  it("enforces BD visibility (own vs all) and cross-tenant isolation", async () => {
    const leadBd1 = await quickCreateLead(
      ctxBdA1,
      { companyName: "BD1 Prospect", health: "warm" },
      db,
    );
    const leadB = await quickCreateLead(
      ctxOwnerB,
      { companyName: "Org B Prospect", health: "hot" },
      db,
    );

    // BD2 (own visibility) cannot see BD1's lead
    const bd2Leads = await listLeads(ctxBdA2, undefined, db);
    expect(bd2Leads.some((l) => l.id === leadBd1.id)).toBe(false);
    await expect(getLeadById(ctxBdA2, leadBd1.id, db)).rejects.toMatchObject({ code: "FORBIDDEN" });

    // BD2 with bdVisibility='all' can view BD1's lead
    const ctxBdA2All = makeCtx(
      { id: ctxBdA2.organizationId, name: "A", slug: "a" },
      ctxBdA2.user,
      "bd_executive",
      "all",
    );
    const visibleLead = await getLeadById(ctxBdA2All, leadBd1.id, db);
    expect(visibleLead.id).toBe(leadBd1.id);

    // Cross-tenant denial across all entities
    await expect(getLeadById(ctxOwnerA, leadB.id, db)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(archiveLead(ctxOwnerA, leadB.id, db)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(getCompanyById(ctxOwnerA, leadB.companyId, db)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      updateCompany(ctxOwnerA, leadB.companyId, { name: "Hack" }, db),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(archiveCompany(ctxOwnerA, leadB.companyId, db)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    if (leadB.primaryContactId) {
      await expect(archiveContact(ctxOwnerA, leadB.primaryContactId, db)).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    }

    // Bulk assign ignores leads in another org
    const bulk = await bulkAssignLeads(
      ctxOwnerA,
      { leadIds: [leadBd1.id, leadB.id], ownerId: ctxBdA2.userId },
      "127.0.0.1",
      db,
    );
    expect(bulk.updatedCount).toBe(1);
  });

  it("imports valid & invalid rows, logs ImportBatch, and exports formula-safe CSV", async () => {
    const res = await commitLeadImport(
      ctxOwnerA,
      {
        filename: "sample-sheet.csv",
        rows: [
          {
            companyName: "=EVIL() Import Co",
            website: "https://importco.bd",
            industry: "Real Estate",
            contactName: "Nadia Karim",
            designation: "CEO",
            phone: "01812345678",
            email: "nadia@importco.bd",
            source: "Sheet",
            status: "new",
            estimatedValue: "450000",
            notes: "Good fit",
          },
          {
            companyName: "",
            website: "",
            industry: "",
            contactName: "",
            designation: "",
            phone: "",
            email: "bad-email",
            source: "",
            status: "new",
            estimatedValue: "",
            notes: "",
          },
          {
            companyName: "Bad Email Co",
            website: "",
            industry: "",
            contactName: "",
            designation: "",
            phone: "",
            email: "not-an-email",
            source: "",
            status: "new",
            estimatedValue: "",
            notes: "",
          },
        ],
      },
      "127.0.0.1",
      db,
    );

    expect(res.createdRows).toBe(1);
    expect(res.skippedRows).toBe(2);
    expect(res.errors).toHaveLength(2);
    expect(res.batch.filename).toBe("sample-sheet.csv");

    const csv = await exportLeadsCsv(ctxOwnerA, undefined, "127.0.0.1", db);
    expect(csv).toContain("'=EVIL() Import Co");
  });
});
