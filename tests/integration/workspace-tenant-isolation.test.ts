import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { PERMISSION_CATALOGUE, ROLE_PRESETS, type PermissionKey, type RoleKey } from "@/lib/permissions/catalogue";
import { DEFAULT_WORKSPACE_SETTINGS, type OrgContext } from "@/lib/permissions";
import { AppError } from "@/lib/errors";

// Mock server-only so Vitest can import server service modules directly
vi.mock("server-only", () => ({}));

import {
  acceptInvitation,
  changeMemberRole,
  deactivateMember,
  inviteMember,
  listAuditLogs,
  listInvitations,
  listMembers,
  revokeInvitation,
  updateWorkspace,
} from "@/modules/workspace/service";

const testDbUrl = process.env.TEST_DATABASE_URL;
if (!testDbUrl || !testDbUrl.includes("_test")) {
  throw new Error("TEST_DATABASE_URL must be configured and end with _test");
}

const db = new PrismaClient({ adapter: new PrismaMariaDb(testDbUrl) });

async function ensureRolesSeeded() {
  const permMap = new Map<string, string>();
  for (const p of PERMISSION_CATALOGUE) {
    const up = await db.permission.upsert({
      where: { key: p.key },
      create: { key: p.key, description: p.description },
      update: {},
    });
    permMap.set(p.key, up.id);
  }

  const roleMap = new Map<RoleKey, string>();
  for (const [key, preset] of Object.entries(ROLE_PRESETS) as [
    RoleKey,
    (typeof ROLE_PRESETS)[RoleKey],
  ][]) {
    let role = await db.role.findFirst({ where: { isSystem: true, organizationId: null, key } });
    if (!role) {
      role = await db.role.create({
        data: { key, name: preset.name, isSystem: true, organizationId: null },
      });
    }
    roleMap.set(key, role.id);
    for (const pk of preset.permissions) {
      const pid = permMap.get(pk)!;
      await db.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: pid } },
        create: { roleId: role.id, permissionId: pid },
        update: {},
      });
    }
  }
  return roleMap;
}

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

describe("workspace & RBAC integration (cross-tenant isolation)", () => {
  const suffix = Date.now().toString(36);
  let ctxOwnerA: OrgContext;
  let ctxOwnerB: OrgContext;
  let ctxBdA: OrgContext;
  let memberBOwnerId: string;
  let memberAOwnerId: string;
  let invitationBId: string;

  beforeAll(async () => {
    const roleMap = await ensureRolesSeeded();

    const orgA = await db.organization.create({
      data: { name: `Org A ${suffix}`, slug: `org-a-${suffix}` },
    });
    const orgB = await db.organization.create({
      data: { name: `Org B ${suffix}`, slug: `org-b-${suffix}` },
    });

    const userOwnerA = await db.user.create({
      data: { name: "Owner A", email: `owner-a-${suffix}@test.local`, status: "active" },
    });
    const userOwnerB = await db.user.create({
      data: { name: "Owner B", email: `owner-b-${suffix}@test.local`, status: "active" },
    });
    const userBdA = await db.user.create({
      data: { name: "BD A", email: `bd-a-${suffix}@test.local`, status: "active" },
    });

    const mOwnerA = await db.organizationMember.create({
      data: {
        organizationId: orgA.id,
        userId: userOwnerA.id,
        roleId: roleMap.get("owner")!,
        status: "active",
        joinedAt: new Date(),
      },
    });
    memberAOwnerId = mOwnerA.id;

    await db.organizationMember.create({
      data: {
        organizationId: orgA.id,
        userId: userBdA.id,
        roleId: roleMap.get("bd_executive")!,
        status: "active",
        joinedAt: new Date(),
      },
    });

    const mOwnerB = await db.organizationMember.create({
      data: {
        organizationId: orgB.id,
        userId: userOwnerB.id,
        roleId: roleMap.get("owner")!,
        status: "active",
        joinedAt: new Date(),
      },
    });
    memberBOwnerId = mOwnerB.id;

    ctxOwnerA = makeCtx(orgA, userOwnerA, "owner");
    ctxOwnerB = makeCtx(orgB, userOwnerB, "owner");
    ctxBdA = makeCtx(orgA, userBdA, "bd_executive");

    const invB = await inviteMember(
      ctxOwnerB,
      { email: `invitee-b-${suffix}@test.local`, roleKey: "bd_executive" },
      "127.0.0.1",
      db,
    );
    invitationBId = invB.invitation.id;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("isolates members, invitations and audit logs across organizations", async () => {
    const membersA = await listMembers(ctxOwnerA, db);
    expect(membersA.every((m) => m.organizationId === ctxOwnerA.organizationId)).toBe(true);
    expect(membersA.some((m) => m.id === memberBOwnerId)).toBe(false);

    const invitesA = await listInvitations(ctxOwnerA, db);
    expect(invitesA.some((i) => i.id === invitationBId)).toBe(false);

    // Owner A cannot mutate Org B's member or invitation
    await expect(
      changeMemberRole(ctxOwnerA, { memberId: memberBOwnerId, roleKey: "viewer" }, "127.0.0.1", db),
    ).rejects.toThrow(AppError);

    await expect(deactivateMember(ctxOwnerA, memberBOwnerId, "127.0.0.1", db)).rejects.toThrow(
      AppError,
    );

    await expect(revokeInvitation(ctxOwnerA, invitationBId, "127.0.0.1", db)).rejects.toThrow(
      AppError,
    );

    // Audit logs are strictly tenant-scoped
    const logsA = await listAuditLogs(ctxOwnerA, 50, db);
    expect(logsA.every((l) => l.organizationId === ctxOwnerA.organizationId)).toBe(true);
  });

  it("enforces server-side permissions for BD Executive", async () => {
    await expect(
      updateWorkspace(
        ctxBdA,
        {
          name: "Hacked",
          timezone: "Asia/Dhaka",
          defaultCurrency: "BDT",
          locale: "en",
          aiEnabled: true,
          bdVisibility: "all",
          vatPercent: 0,
          proposalPrefix: "DC-PRP",
          staleDealDays: 10,
        },
        "127.0.0.1",
        db,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      inviteMember(ctxBdA, { email: `nope-${suffix}@test.local`, roleKey: "viewer" }, "127.0.0.1", db),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(listAuditLogs(ctxBdA, 10, db)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("prevents demoting or deactivating the last active Owner", async () => {
    await expect(
      changeMemberRole(ctxOwnerA, { memberId: memberAOwnerId, roleKey: "sales_manager" }, "127.0.0.1", db),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    await expect(deactivateMember(ctxOwnerA, memberAOwnerId, "127.0.0.1", db)).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("completes single-use invitation acceptance and blocks reuse or revoked tokens", async () => {
    const invitedEmail = `new-bd-${suffix}@test.local`;
    const { rawToken, invitation } = await inviteMember(
      ctxOwnerA,
      { email: invitedEmail, roleKey: "bd_executive" },
      "127.0.0.1",
      db,
    );

    // Raw token is never stored in DB
    const stored = await db.invitation.findUnique({ where: { id: invitation.id } });
    expect(stored?.tokenHash).not.toBe(rawToken);

    const accepted = await acceptInvitation(
      { token: rawToken, name: "New BD", password: "StrongPassword123!" },
      "127.0.0.1",
      db,
    );
    expect(accepted.email).toBe(invitedEmail);

    // Second use fails
    await expect(
      acceptInvitation(
        { token: rawToken, name: "Replay", password: "StrongPassword123!" },
        "127.0.0.1",
        db,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    // Revoked invite fails
    const rev = await inviteMember(
      ctxOwnerA,
      { email: `revoked-${suffix}@test.local`, roleKey: "viewer" },
      "127.0.0.1",
      db,
    );
    await revokeInvitation(ctxOwnerA, rev.invitation.id, "127.0.0.1", db);
    await expect(
      acceptInvitation(
        { token: rev.rawToken, name: "Blocked", password: "StrongPassword123!" },
        "127.0.0.1",
        db,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
