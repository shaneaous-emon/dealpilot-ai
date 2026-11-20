import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { ROLE_PRESETS, type PermissionKey } from "@/lib/permissions/catalogue";
import { DEFAULT_WORKSPACE_SETTINGS, type OrgContext } from "@/lib/permissions";

vi.mock("server-only", () => ({}));

import { quickCreateLead } from "@/modules/crm/service";
import { listTimeline, logActivity } from "@/modules/activities/service";
import { completeTask, createTask } from "@/modules/tasks/service";
import { runWorkerCycle } from "@/lib/jobs/worker-cycle";

const testDbUrl = process.env.TEST_DATABASE_URL;
if (!testDbUrl || !testDbUrl.includes("_test")) {
  throw new Error("TEST_DATABASE_URL must be configured and end with _test");
}

const db = new PrismaClient({ adapter: new PrismaMariaDb(testDbUrl) });

describe("Daily operations integration (tasks, sync, timeline, idempotent worker)", () => {
  const suffix = Date.now().toString(36);
  let ctxOwner: OrgContext;

  beforeAll(async () => {
    const ownerRole = await db.role.findFirst({
      where: { key: "owner", isSystem: true, organizationId: null },
    });
    const org = await db.organization.create({
      data: { name: `Ops Org ${suffix}`, slug: `ops-org-${suffix}` },
    });
    const user = await db.user.create({
      data: { name: "Ops Owner", email: `ops-own-${suffix}@test.local`, status: "active" },
    });
    await db.organizationMember.create({
      data: {
        organizationId: org.id,
        userId: user.id,
        roleId: ownerRole!.id,
        status: "active",
      },
    });

    ctxOwner = {
      userId: user.id,
      organizationId: org.id,
      roleKey: "owner",
      roleName: ROLE_PRESETS.owner.name,
      permissions: new Set<PermissionKey>(ROLE_PRESETS.owner.permissions),
      user: { id: user.id, name: user.name, email: user.email, image: null },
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
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("syncs nextFollowUpAt on lead and supports complete-and-create-next-followup", async () => {
    const lead = await quickCreateLead(ctxOwner, { companyName: "Ops Client Ltd", health: "hot" }, db);
    const due1 = new Date("2026-11-21T10:00:00Z");
    const due2 = new Date("2026-11-24T10:00:00Z");

    const t1 = await createTask(
      ctxOwner,
      {
        title: "Call MD",
        dueAt: due1.toISOString(),
        relatedEntityType: "lead",
        relatedEntityId: lead.id,
      },
      db,
    );

    const leadAfterCreate = await db.lead.findUnique({ where: { id: lead.id } });
    expect(leadAfterCreate?.nextFollowUpAt?.toISOString()).toBe(due1.toISOString());

    const completed = await completeTask(
      ctxOwner,
      {
        taskId: t1.id,
        outcomeNote: "Spoke briefly, asked to follow up Tuesday",
        nextFollowUpTitle: "Send portfolio deck",
        nextFollowUpDueAt: due2.toISOString(),
      },
      db,
    );
    expect(completed.nextTask).toBeTruthy();

    const leadAfterComplete = await db.lead.findUnique({ where: { id: lead.id } });
    expect(leadAfterComplete?.nextFollowUpAt?.toISOString()).toBe(due2.toISOString());

    await logActivity(
      ctxOwner,
      {
        activityType: "whatsapp",
        relatedEntityType: "lead",
        relatedEntityId: lead.id,
        subject: "Sent company profile on WhatsApp",
      },
      db,
    );

    const companyTimeline = await listTimeline(
      ctxOwner,
      { entityType: "company", entityId: lead.companyId },
      db,
    );
    expect(companyTimeline.length).toBeGreaterThanOrEqual(2);
  });

  it("runs worker cycle idempotently without duplicate notifications", async () => {
    const pastDue = new Date("2026-11-01T09:00:00Z");
    await createTask(
      ctxOwner,
      { title: "Overdue follow-up check", dueAt: pastDue.toISOString() },
      db,
    );

    const runAt = new Date("2026-11-20T12:00:00Z");
    const first = await runWorkerCycle(db, runAt);
    expect(first.overdueNotified).toBeGreaterThanOrEqual(1);

    const second = await runWorkerCycle(db, runAt);
    expect(second.overdueNotified).toBe(0);
    expect(second.dueSoonNotified).toBe(0);
    expect(second.staleDealsNotified).toBe(0);
  });
});
