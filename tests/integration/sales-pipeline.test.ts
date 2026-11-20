import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { ROLE_PRESETS, type PermissionKey, type RoleKey } from "@/lib/permissions/catalogue";
import { DEFAULT_WORKSPACE_SETTINGS, type OrgContext } from "@/lib/permissions";

vi.mock("server-only", () => ({}));

import { quickCreateLead } from "@/modules/crm/service";
import {
  convertLeadToDeal,
  createDeal,
  ensureDefaultPipeline,
  getDealCommercials,
  getPipelineBoard,
  updateDeal,
  updateDealStage,
  upsertDealCommercials,
} from "@/modules/sales/service";

const testDbUrl = process.env.TEST_DATABASE_URL;
if (!testDbUrl || !testDbUrl.includes("_test")) {
  throw new Error("TEST_DATABASE_URL must be configured and end with _test");
}

const db = new PrismaClient({ adapter: new PrismaMariaDb(testDbUrl) });

function makeCtx(
  org: { id: string; name: string; slug: string },
  user: { id: string; name: string; email: string },
  roleKey: RoleKey,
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
      settings: { ...DEFAULT_WORKSPACE_SETTINGS },
    },
  };
}

describe("Sales pipeline & deals integration", () => {
  const suffix = Date.now().toString(36);
  let ctxOwnerA: OrgContext;
  let ctxBdA: OrgContext;
  let ctxOwnerB: OrgContext;

  beforeAll(async () => {
    const roleMap = new Map<RoleKey, string>();
    for (const key of Object.keys(ROLE_PRESETS) as RoleKey[]) {
      const r = await db.role.findFirst({ where: { key, isSystem: true, organizationId: null } });
      if (r) roleMap.set(key, r.id);
    }

    const orgA = await db.organization.create({
      data: { name: `Sales Org A ${suffix}`, slug: `sales-org-a-${suffix}` },
    });
    const orgB = await db.organization.create({
      data: { name: `Sales Org B ${suffix}`, slug: `sales-org-b-${suffix}` },
    });

    const uOwnerA = await db.user.create({
      data: { name: "Sales Owner A", email: `sales-own-a-${suffix}@test.local`, status: "active" },
    });
    const uBdA = await db.user.create({
      data: { name: "Sales BD A", email: `sales-bd-a-${suffix}@test.local`, status: "active" },
    });
    const uOwnerB = await db.user.create({
      data: { name: "Sales Owner B", email: `sales-own-b-${suffix}@test.local`, status: "active" },
    });

    await db.organizationMember.createMany({
      data: [
        { organizationId: orgA.id, userId: uOwnerA.id, roleId: roleMap.get("owner")!, status: "active" },
        { organizationId: orgA.id, userId: uBdA.id, roleId: roleMap.get("bd_executive")!, status: "active" },
        { organizationId: orgB.id, userId: uOwnerB.id, roleId: roleMap.get("owner")!, status: "active" },
      ],
    });

    ctxOwnerA = makeCtx(orgA, uOwnerA, "owner");
    ctxBdA = makeCtx(orgA, uBdA, "bd_executive");
    ctxOwnerB = makeCtx(orgB, uOwnerB, "owner");
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("converts Lead -> Deal atomically once and blocks double conversion", async () => {
    const lead = await quickCreateLead(
      ctxBdA,
      {
        companyName: "Navana Real Estate",
        website: "https://navana.bd",
        estimatedValue: 500000,
        health: "hot",
      },
      db,
    );

    const deal = await convertLeadToDeal(
      ctxBdA,
      { leadId: lead.id, dealName: "Navana Website Revamp" },
      "127.0.0.1",
      db,
    );

    expect(deal.leadId).toBe(lead.id);
    expect(deal.amount.toFixed(2)).toBe("500000.00");

    const updatedLead = await db.lead.findUnique({ where: { id: lead.id } });
    expect(updatedLead?.status).toBe("converted");
    expect(updatedLead?.convertedDealId).toBe(deal.id);

    // Second conversion rejected
    await expect(
      convertLeadToDeal(ctxBdA, { leadId: lead.id }, "127.0.0.1", db),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("computes weighted pipeline using Decimal, enforces Won/Lost rules and stage change idempotency", async () => {
    const pipeline = await ensureDefaultPipeline(ctxOwnerA, db);
    const propPending = pipeline.stages.find((s) => s.name === "Proposal Pending")!;
    const propSent = pipeline.stages.find((s) => s.name === "Proposal Sent")!;
    const wonStage = pipeline.stages.find((s) => s.isWon)!;
    const lostStage = pipeline.stages.find((s) => s.isLost)!;

    const company = await db.company.create({
      data: {
        organizationId: ctxOwnerA.organizationId,
        name: "Apex Corp",
        normalizedName: "apex",
      },
    });

    const d1 = await createDeal(
      ctxOwnerA,
      { name: "Apex Portal", companyId: company.id, amount: 1000000, stageId: propPending.id },
      "127.0.0.1",
      db,
    );

    const board1 = await getPipelineBoard(ctxOwnerA, undefined, db);
    const pendingCol = board1.columns.find((c) => c.id === propPending.id)!;
    expect(pendingCol.totalAmount).toBe("1000000.00");
    expect(pendingCol.weightedAmount).toBe("350000.00"); // 35% of 10,00,000

    // Move to Proposal Sent -> auto-creates follow-up task + history written once
    await updateDealStage(
      ctxOwnerA,
      { dealId: d1.id, toStageId: propSent.id },
      "127.0.0.1",
      db,
    );
    // Idempotent second move to same stage writes NO extra history
    await updateDealStage(
      ctxOwnerA,
      { dealId: d1.id, toStageId: propSent.id },
      "127.0.0.1",
      db,
    );

    const histories = await db.dealStageHistory.findMany({ where: { dealId: d1.id } });
    expect(histories).toHaveLength(2); // initial + Proposal Sent

    const autoTasks = await db.task.findMany({
      where: { relatedEntityType: "deal", relatedEntityId: d1.id },
    });
    expect(autoTasks).toHaveLength(1);

    // Won requires finalAmount
    await expect(
      updateDealStage(ctxOwnerA, { dealId: d1.id, toStageId: wonStage.id }, "127.0.0.1", db),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    // Lost requires lossReason
    await expect(
      updateDealStage(ctxOwnerA, { dealId: d1.id, toStageId: lostStage.id }, "127.0.0.1", db),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    // Valid Won close-out
    const won = await updateDealStage(
      ctxOwnerA,
      { dealId: d1.id, toStageId: wonStage.id, finalAmount: 950000 },
      "127.0.0.1",
      db,
    );
    expect(won.status).toBe("won");
    expect(won.finalAmount?.toFixed(2)).toBe("950000.00");

    // Optimistic concurrency conflict
    await expect(
      updateDeal(ctxOwnerA, d1.id, { name: "Stale Edit", expectedVersion: 1 }, db),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("gates restricted commercials and denies cross-tenant deal access", async () => {
    const pipelineB = await ensureDefaultPipeline(ctxOwnerB, db);
    const companyB = await db.company.create({
      data: {
        organizationId: ctxOwnerB.organizationId,
        name: "Org B Ltd",
        normalizedName: "org b",
      },
    });
    const dealB = await createDeal(
      ctxOwnerB,
      { name: "Org B Secret Deal", companyId: companyB.id, amount: 250000, stageId: pipelineB.stages[0]!.id },
      "127.0.0.1",
      db,
    );

    // BD in Org A cannot read/write commercials
    await expect(getDealCommercials(ctxBdA, dealB.id, db)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      upsertDealCommercials(ctxBdA, { dealId: dealB.id, internalCost: 100000 }, "127.0.0.1", db),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // Owner A cannot access or mutate Org B's deal
    await expect(
      updateDealStage(
        ctxOwnerA,
        { dealId: dealB.id, toStageId: pipelineB.stages[1]!.id },
        "127.0.0.1",
        db,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
