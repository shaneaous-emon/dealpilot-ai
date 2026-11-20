import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { ROLE_PRESETS, type PermissionKey, type RoleKey } from "@/lib/permissions/catalogue";
import { DEFAULT_WORKSPACE_SETTINGS, type OrgContext } from "@/lib/permissions";

vi.mock("server-only", () => ({}));

import { quickCreateLead } from "@/modules/crm/service";
import { createDeal, ensureDefaultPipeline, updateDealStage } from "@/modules/sales/service";
import { getMetricsOverview } from "@/modules/analytics/service";
import { applyLeadCreatedAutomation } from "@/modules/automations/service";

const testDbUrl = process.env.TEST_DATABASE_URL;
if (!testDbUrl || !testDbUrl.includes("_test")) {
  throw new Error("TEST_DATABASE_URL must be configured and end with _test");
}

const db = new PrismaClient({ adapter: new PrismaMariaDb(testDbUrl) });

function makeCtx(
  org: { id: string; name: string; slug: string },
  user: { id: string; name: string; email: string },
  roleKey: RoleKey,
  leadFirstTouchEnabled = true,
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
      settings: {
        ...DEFAULT_WORKSPACE_SETTINGS,
        automations: {
          ...DEFAULT_WORKSPACE_SETTINGS.automations,
          leadFirstTouchEnabled,
        },
      },
    },
  };
}

describe("Analytics KPIs & Automations integration", () => {
  const suffix = Date.now().toString(36);
  let ctxOwner: OrgContext;
  let ctxBd1: OrgContext;
  let ctxBd2: OrgContext;

  beforeAll(async () => {
    const roleMap = new Map<RoleKey, string>();
    for (const key of Object.keys(ROLE_PRESETS) as RoleKey[]) {
      const r = await db.role.findFirst({ where: { key, isSystem: true, organizationId: null } });
      if (r) roleMap.set(key, r.id);
    }

    const org = await db.organization.create({
      data: { name: `An Org ${suffix}`, slug: `an-org-${suffix}` },
    });
    const uOwner = await db.user.create({
      data: { name: "An Owner", email: `an-own-${suffix}@test.local`, status: "active" },
    });
    const uBd1 = await db.user.create({
      data: { name: "An BD1", email: `an-bd1-${suffix}@test.local`, status: "active" },
    });
    const uBd2 = await db.user.create({
      data: { name: "An BD2", email: `an-bd2-${suffix}@test.local`, status: "active" },
    });

    await db.organizationMember.createMany({
      data: [
        { organizationId: org.id, userId: uOwner.id, roleId: roleMap.get("owner")!, status: "active" },
        { organizationId: org.id, userId: uBd1.id, roleId: roleMap.get("bd_executive")!, status: "active" },
        { organizationId: org.id, userId: uBd2.id, roleId: roleMap.get("bd_executive")!, status: "active" },
      ],
    });

    ctxOwner = makeCtx(org, uOwner, "owner", true);
    ctxBd1 = makeCtx(org, uBd1, "bd_executive", true);
    ctxBd2 = makeCtx(org, uBd2, "bd_executive", false);
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("computes accurate KPIs and enforces personal vs team scoping", async () => {
    const pipeline = await ensureDefaultPipeline(ctxOwner, db);
    const openStage = pipeline.stages[0]!; // 20%
    const wonStage = pipeline.stages.find((s) => s.isWon)!;

    const c1 = await db.company.create({
      data: { organizationId: ctxOwner.organizationId, name: "BD1 Client", normalizedName: "bd1" },
    });
    const c2 = await db.company.create({
      data: { organizationId: ctxOwner.organizationId, name: "BD2 Client", normalizedName: "bd2" },
    });

    await createDeal(
      ctxBd1,
      { name: "BD1 Open", companyId: c1.id, amount: 200000, stageId: openStage.id },
      "127.0.0.1",
      db,
    );
    const d2 = await createDeal(
      ctxBd2,
      { name: "BD2 Won", companyId: c2.id, amount: 400000, stageId: openStage.id },
      "127.0.0.1",
      db,
    );
    await updateDealStage(
      ctxBd2,
      { dealId: d2.id, toStageId: wonStage.id, finalAmount: 400000 },
      "127.0.0.1",
      db,
    );

    // BD1 requests team scope -> forced back to personal scope
    const bd1Metrics = await getMetricsOverview(ctxBd1, { scope: "team", period: "all" }, db);
    expect(bd1Metrics.scope).toBe("personal");
    expect(bd1Metrics.kpis.pipelineValue).toBe("200000.00");
    expect(bd1Metrics.kpis.weightedPipeline).toBe("40000.00"); // 20%
    expect(bd1Metrics.kpis.wonValue).toBe("0.00");

    // Owner sees entire team
    const teamMetrics = await getMetricsOverview(ctxOwner, { scope: "team", period: "all" }, db);
    expect(teamMetrics.scope).toBe("team");
    expect(teamMetrics.kpis.pipelineValue).toBe("200000.00");
    expect(teamMetrics.kpis.wonValue).toBe("400000.00");
    expect(teamMetrics.kpis.winRate).toBe(100);
  });

  it("executes lead-created first-touch automation idempotently and respects disabled rule", async () => {
    const l1 = await quickCreateLead(ctxBd1, { companyName: "Auto Lead 1", health: "hot" }, db);
    const first = await applyLeadCreatedAutomation(ctxBd1, l1.id, new Date(), db);
    expect(first.created).toBe(true);
    const second = await applyLeadCreatedAutomation(ctxBd1, l1.id, new Date(), db);
    expect(second.created).toBe(false);

    // Disabled rule creates nothing
    const l2 = await quickCreateLead(ctxBd2, { companyName: "No Auto Lead", health: "warm" }, db);
    const disabledRes = await applyLeadCreatedAutomation(ctxBd2, l2.id, new Date(), db);
    expect(disabledRes.created).toBe(false);
  });
});
