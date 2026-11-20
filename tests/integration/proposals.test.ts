import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { ROLE_PRESETS, type PermissionKey, type RoleKey } from "@/lib/permissions/catalogue";
import { DEFAULT_WORKSPACE_SETTINGS, type OrgContext } from "@/lib/permissions";

vi.mock("server-only", () => ({}));

import { createDeal, ensureDefaultPipeline } from "@/modules/sales/service";
import {
  buildProposalRenderData,
  createProposalFromDeal,
  decideProposalApproval,
  markProposalSent,
  submitProposalForApproval,
  updateProposal,
} from "@/modules/proposals/service";
import { renderProposalHtml } from "@/modules/proposals/pdf";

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

describe("Proposals integration (approval permissions, versioning, DRAFT watermark, Bangla HTML)", () => {
  const suffix = Date.now().toString(36);
  let ctxOwner: OrgContext;
  let ctxBd: OrgContext;
  let dealId: string;

  beforeAll(async () => {
    const roleMap = new Map<RoleKey, string>();
    for (const key of Object.keys(ROLE_PRESETS) as RoleKey[]) {
      const r = await db.role.findFirst({ where: { key, isSystem: true, organizationId: null } });
      if (r) roleMap.set(key, r.id);
    }

    const org = await db.organization.create({
      data: { name: `Prop Org ${suffix}`, slug: `prop-org-${suffix}` },
    });
    const uOwner = await db.user.create({
      data: { name: "Prop Owner", email: `prop-own-${suffix}@test.local`, status: "active" },
    });
    const uBd = await db.user.create({
      data: { name: "Prop BD", email: `prop-bd-${suffix}@test.local`, status: "active" },
    });

    await db.organizationMember.createMany({
      data: [
        { organizationId: org.id, userId: uOwner.id, roleId: roleMap.get("owner")!, status: "active" },
        { organizationId: org.id, userId: uBd.id, roleId: roleMap.get("bd_executive")!, status: "active" },
      ],
    });

    ctxOwner = makeCtx(org, uOwner, "owner");
    ctxBd = makeCtx(org, uBd, "bd_executive");

    const pipeline = await ensureDefaultPipeline(ctxOwner, db);
    const company = await db.company.create({
      data: {
        organizationId: org.id,
        name: "বেঙ্গল ডেভেলপার্স লিঃ",
        normalizedName: "bengal",
      },
    });
    const deal = await createDeal(
      ctxBd,
      {
        name: "Corporate Portal Build",
        companyId: company.id,
        amount: 350000,
        stageId: pipeline.stages[0]!.id,
      },
      "127.0.0.1",
      db,
    );
    dealId = deal.id;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("blocks BD from approving, removes DRAFT watermark after Owner approval, versions edits, and creates follow-up on Sent", async () => {
    const p1 = await createProposalFromDeal(ctxBd, { dealId }, db);
    expect(p1.version).toBe(1);
    expect(p1.status).toBe("draft");

    // Draft HTML has watermark and Bangla company name
    const draftRender = await buildProposalRenderData(ctxBd, p1.id, db);
    const draftHtml = renderProposalHtml(draftRender);
    expect(draftHtml).toContain("DRAFT — NOT APPROVED");
    expect(draftHtml).toContain("বেঙ্গল ডেভেলপার্স লিঃ");

    // BD submits for approval, cannot approve themselves
    await submitProposalForApproval(ctxBd, p1.id, "127.0.0.1", db);
    await expect(
      decideProposalApproval(ctxBd, { proposalId: p1.id, decision: "approved" }, "127.0.0.1", db),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // Owner approves -> watermark removed
    const approved = await decideProposalApproval(
      ctxOwner,
      { proposalId: p1.id, decision: "approved", comment: "Looks great" },
      "127.0.0.1",
      db,
    );
    expect(approved.status).toBe("approved");

    const approvedRender = await buildProposalRenderData(ctxOwner, p1.id, db);
    const approvedHtml = renderProposalHtml(approvedRender);
    expect(approvedHtml).not.toContain("DRAFT — NOT APPROVED");

    // Mark as Sent creates follow-up task
    await markProposalSent(ctxOwner, p1.id, "127.0.0.1", db);
    const followUpTasks = await db.task.findMany({
      where: {
        organizationId: ctxOwner.organizationId,
        relatedEntityType: "deal",
        relatedEntityId: dealId,
        source: "automation",
      },
    });
    expect(followUpTasks.length).toBeGreaterThanOrEqual(1);

    // Editing an approved/sent proposal creates version 2 in draft status
    const v2 = await updateProposal(
      ctxOwner,
      {
        proposalId: p1.id,
        title: "Updated Corporate Portal Scope",
      },
      "127.0.0.1",
      db,
    );
    expect(v2.id).not.toBe(p1.id);
    expect(v2.version).toBe(2);
    expect(v2.status).toBe("draft");
  });
});
