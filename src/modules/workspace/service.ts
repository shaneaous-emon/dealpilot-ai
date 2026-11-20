import "server-only";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "@/lib/db/client";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import {
  parseWorkspaceSettings,
  requirePermission,
  type OrgContext,
} from "@/lib/permissions";
import type { RoleKey } from "@/lib/permissions/catalogue";
import {
  generateInviteToken,
  getInviteExpiry,
  hashToken,
  isInvitationValid,
} from "@/lib/auth/tokens";
import { writeAuditLog } from "@/lib/audit";
import { getServerEnv } from "@/lib/env";
import {
  acceptInviteSchema,
  changeMemberRoleSchema,
  inviteMemberSchema,
  updateWorkspaceSchema,
  type AcceptInviteInput,
  type ChangeMemberRoleInput,
  type InviteMemberInput,
  type UpdateWorkspaceInput,
} from "./schemas";

async function findRoleByKey(db: PrismaClient, organizationId: string, roleKey: RoleKey) {
  const role = await db.role.findFirst({
    where: {
      key: roleKey,
      OR: [{ organizationId }, { isSystem: true, organizationId: null }],
    },
    orderBy: { isSystem: "asc" }, // org override first if any
  });
  if (!role) {
    throw new AppError("NOT_FOUND", `Role "${roleKey}" not found`);
  }
  return role;
}

export async function getWorkspace(ctx: OrgContext, db: PrismaClient = prisma) {
  const org = await db.organization.findUnique({
    where: { id: ctx.organizationId },
  });
  if (!org) {
    throw new AppError("NOT_FOUND", "Workspace not found");
  }
  return {
    ...org,
    settings: parseWorkspaceSettings(org.settingsJson),
  };
}

export async function updateWorkspace(
  ctx: OrgContext,
  rawInput: UpdateWorkspaceInput,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "workspace.manage");
  const input = updateWorkspaceSchema.parse(rawInput);

  const existingSettings = await db.organization.findUnique({
    where: { id: ctx.organizationId },
    select: { settingsJson: true },
  });
  const current = parseWorkspaceSettings(existingSettings?.settingsJson);

  const settingsJson = {
    ...current,
    aiEnabled: input.aiEnabled,
    bdVisibility: input.bdVisibility,
    vatPercent: input.vatPercent,
    proposalPrefix: input.proposalPrefix,
    staleDealDays: input.staleDealDays,
  };

  const updated = await db.$transaction(async (tx) => {
    const org = await tx.organization.update({
      where: { id: ctx.organizationId },
      data: {
        name: input.name,
        timezone: input.timezone,
        defaultCurrency: input.defaultCurrency,
        locale: input.locale,
        industry: input.industry ?? null,
        settingsJson: settingsJson as unknown as Prisma.InputJsonValue,
      },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "workspace.updated",
      entityType: "organization",
      entityId: org.id,
      metadata: {
        name: org.name,
        timezone: org.timezone,
        defaultCurrency: org.defaultCurrency,
        aiEnabled: input.aiEnabled,
        bdVisibility: input.bdVisibility,
      },
      ip,
    });

    return org;
  });

  return {
    ...updated,
    settings: parseWorkspaceSettings(updated.settingsJson),
  };
}

export async function listMembers(ctx: OrgContext, db: PrismaClient = prisma) {
  const members = await db.organizationMember.findMany({
    where: { organizationId: ctx.organizationId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          updatedAt: true,
        },
      },
      role: {
        select: { id: true, key: true, name: true },
      },
    },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
  });

  return members;
}

export async function listRoles(ctx: OrgContext, db: PrismaClient = prisma) {
  return db.role.findMany({
    where: {
      OR: [{ organizationId: ctx.organizationId }, { isSystem: true, organizationId: null }],
    },
    orderBy: { name: "asc" },
    select: { id: true, key: true, name: true, isSystem: true },
  });
}

export async function listInvitations(ctx: OrgContext, db: PrismaClient = prisma) {
  if (!ctx.permissions.has("members.invite") && !ctx.permissions.has("members.manage")) {
    throw new AppError("FORBIDDEN", "Missing permission to view invitations");
  }

  return db.invitation.findMany({
    where: { organizationId: ctx.organizationId },
    include: {
      role: { select: { key: true, name: true } },
      invitedBy: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function inviteMember(
  ctx: OrgContext,
  rawInput: InviteMemberInput,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "members.invite");
  const input = inviteMemberSchema.parse(rawInput);

  // Only Owner can invite another Owner
  if (input.roleKey === "owner" && ctx.roleKey !== "owner") {
    throw new AppError("FORBIDDEN", "Only a Workspace Owner can invite another Owner");
  }

  const role = await findRoleByKey(db, ctx.organizationId, input.roleKey);

  // Check if user is already an active member of this organization
  const existingUser = await db.user.findUnique({ where: { email: input.email } });
  if (existingUser) {
    const existingMembership = await db.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: ctx.organizationId,
          userId: existingUser.id,
        },
      },
    });
    if (existingMembership && existingMembership.status === "active") {
      throw new AppError("CONFLICT", "This user is already an active member of this workspace");
    }
  }

  const rawToken = generateInviteToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = getInviteExpiry();

  const invitation = await db.$transaction(async (tx) => {
    // Revoke any previous pending invites for the same email in this org
    await tx.invitation.updateMany({
      where: {
        organizationId: ctx.organizationId,
        email: input.email,
        acceptedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    const created = await tx.invitation.create({
      data: {
        organizationId: ctx.organizationId,
        email: input.email,
        roleId: role.id,
        tokenHash,
        invitedById: ctx.userId,
        expiresAt,
      },
      include: {
        role: { select: { key: true, name: true } },
      },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "member.invited",
      entityType: "invitation",
      entityId: created.id,
      metadata: { email: input.email, roleKey: role.key },
      ip,
    });

    return created;
  });

  const baseUrl = getServerEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const inviteUrl = `${baseUrl}/invite/${rawToken}`;

  return { invitation, inviteUrl, rawToken };
}

export async function resendInvitation(
  ctx: OrgContext,
  invitationId: string,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "members.invite");

  const existing = await db.invitation.findFirst({
    where: { id: invitationId, organizationId: ctx.organizationId },
    include: { role: true },
  });

  if (!existing) {
    throw new AppError("NOT_FOUND", "Invitation not found");
  }
  if (existing.acceptedAt) {
    throw new AppError("CONFLICT", "Invitation has already been accepted");
  }

  const rawToken = generateInviteToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = getInviteExpiry();

  const updated = await db.$transaction(async (tx) => {
    const inv = await tx.invitation.update({
      where: { id: existing.id },
      data: {
        tokenHash,
        expiresAt,
        revokedAt: null,
      },
      include: {
        role: { select: { key: true, name: true } },
      },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "invitation.resent",
      entityType: "invitation",
      entityId: inv.id,
      metadata: { email: inv.email },
      ip,
    });

    return inv;
  });

  const baseUrl = getServerEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const inviteUrl = `${baseUrl}/invite/${rawToken}`;

  return { invitation: updated, inviteUrl, rawToken };
}

export async function revokeInvitation(
  ctx: OrgContext,
  invitationId: string,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "members.invite");

  const existing = await db.invitation.findFirst({
    where: { id: invitationId, organizationId: ctx.organizationId },
  });

  if (!existing) {
    throw new AppError("NOT_FOUND", "Invitation not found");
  }
  if (existing.acceptedAt) {
    throw new AppError("CONFLICT", "Accepted invitations cannot be revoked");
  }

  return db.$transaction(async (tx) => {
    const revoked = await tx.invitation.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "invitation.revoked",
      entityType: "invitation",
      entityId: revoked.id,
      metadata: { email: revoked.email },
      ip,
    });

    return revoked;
  });
}

export async function getInvitationPreview(rawToken: string, db: PrismaClient = prisma) {
  const tokenHash = hashToken(rawToken);
  const invitation = await db.invitation.findUnique({
    where: { tokenHash },
    include: {
      organization: { select: { id: true, name: true } },
      role: { select: { key: true, name: true } },
    },
  });

  if (!invitation) {
    return { status: "not_found" as const };
  }

  const check = isInvitationValid(invitation);
  if (!check.valid) {
    return {
      status: check.reason,
      organizationName: invitation.organization.name,
      email: invitation.email,
    };
  }

  const existingUser = await db.user.findUnique({
    where: { email: invitation.email },
    select: { id: true, name: true },
  });

  return {
    status: "valid" as const,
    organizationName: invitation.organization.name,
    roleName: invitation.role.name,
    email: invitation.email,
    expiresAt: invitation.expiresAt,
    hasExistingAccount: Boolean(existingUser),
  };
}

export async function acceptInvitation(
  rawInput: AcceptInviteInput,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  const input = acceptInviteSchema.parse(rawInput);
  const tokenHash = hashToken(input.token);

  const invitation = await db.invitation.findUnique({
    where: { tokenHash },
    include: {
      organization: { select: { id: true, name: true } },
      role: { select: { id: true, key: true, name: true } },
    },
  });

  if (!invitation) {
    throw new AppError("NOT_FOUND", "This invitation link is invalid.");
  }

  const validity = isInvitationValid(invitation);
  if (!validity.valid) {
    const messages = {
      accepted: "This invitation has already been used.",
      revoked: "This invitation has been revoked by the workspace administrator.",
      expired: "This invitation has expired. Ask your Workspace Owner to send a new link.",
    };
    throw new AppError("CONFLICT", messages[validity.reason]);
  }

  const passwordHash = await hashPassword(input.password);
  const normalizedEmail = invitation.email.toLowerCase().trim();

  const result = await db.$transaction(async (tx) => {
    let user = await tx.user.findUnique({ where: { email: normalizedEmail } });

    if (!user) {
      user = await tx.user.create({
        data: {
          name: input.name,
          email: normalizedEmail,
          emailVerified: false,
          status: "active",
        },
      });
      await tx.account.create({
        data: {
          userId: user.id,
          accountId: user.id,
          providerId: "credential",
          password: passwordHash,
        },
      });
    } else if (user.status !== "active") {
      throw new AppError(
        "FORBIDDEN",
        "This account is disabled. Contact your Workspace Owner for assistance.",
      );
    }

    await tx.organizationMember.upsert({
      where: {
        organizationId_userId: {
          organizationId: invitation.organizationId,
          userId: user.id,
        },
      },
      create: {
        organizationId: invitation.organizationId,
        userId: user.id,
        roleId: invitation.roleId,
        status: "active",
        joinedAt: new Date(),
      },
      update: {
        roleId: invitation.roleId,
        status: "active",
        joinedAt: new Date(),
      },
    });

    await tx.invitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date() },
    });

    await writeAuditLog(tx, {
      organizationId: invitation.organizationId,
      actorId: user.id,
      action: "invitation.accepted",
      entityType: "invitation",
      entityId: invitation.id,
      metadata: { email: normalizedEmail, roleKey: invitation.role.key },
      ip,
    });

    return {
      userId: user.id,
      email: user.email,
      organizationId: invitation.organizationId,
      organizationName: invitation.organization.name,
    };
  });

  return result;
}

export async function changeMemberRole(
  ctx: OrgContext,
  rawInput: ChangeMemberRoleInput,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "members.manage");
  const input = changeMemberRoleSchema.parse(rawInput);

  const member = await db.organizationMember.findFirst({
    where: { id: input.memberId, organizationId: ctx.organizationId },
    include: { role: true, user: { select: { email: true, name: true } } },
  });

  if (!member) {
    throw new AppError("NOT_FOUND", "Member not found");
  }

  if (input.roleKey === "owner" && ctx.roleKey !== "owner") {
    throw new AppError("FORBIDDEN", "Only a Workspace Owner can assign the Owner role");
  }

  // Prevent demoting the last active Owner
  if (member.role.key === "owner" && input.roleKey !== "owner") {
    const activeOwnerCount = await db.organizationMember.count({
      where: {
        organizationId: ctx.organizationId,
        status: "active",
        role: { key: "owner" },
      },
    });
    if (activeOwnerCount <= 1) {
      throw new AppError("CONFLICT", "Cannot demote the last active Workspace Owner.");
    }
  }

  const nextRole = await findRoleByKey(db, ctx.organizationId, input.roleKey);

  return db.$transaction(async (tx) => {
    const updated = await tx.organizationMember.update({
      where: { id: member.id },
      data: { roleId: nextRole.id },
      include: { role: { select: { id: true, key: true, name: true } } },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "member.role_changed",
      entityType: "organization_member",
      entityId: member.id,
      metadata: {
        email: member.user.email,
        fromRole: member.role.key,
        toRole: nextRole.key,
      },
      ip,
    });

    return updated;
  });
}

export async function deactivateMember(
  ctx: OrgContext,
  memberId: string,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "members.manage");

  const member = await db.organizationMember.findFirst({
    where: { id: memberId, organizationId: ctx.organizationId },
    include: { role: true, user: { select: { email: true, name: true } } },
  });

  if (!member) {
    throw new AppError("NOT_FOUND", "Member not found");
  }

  // Prevent deactivating the last active Owner
  if (member.role.key === "owner" && member.status === "active") {
    const activeOwnerCount = await db.organizationMember.count({
      where: {
        organizationId: ctx.organizationId,
        status: "active",
        role: { key: "owner" },
      },
    });
    if (activeOwnerCount <= 1) {
      throw new AppError("CONFLICT", "Cannot deactivate the last active Workspace Owner.");
    }
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.organizationMember.update({
      where: { id: member.id },
      data: { status: "deactivated" },
    });

    // Revoke active sessions for this user in this organization immediately
    await tx.session.deleteMany({
      where: {
        userId: member.userId,
        OR: [{ activeOrganizationId: ctx.organizationId }, { activeOrganizationId: null }],
      },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "member.deactivated",
      entityType: "organization_member",
      entityId: member.id,
      metadata: { email: member.user.email },
      ip,
    });

    return updated;
  });
}

export async function reactivateMember(
  ctx: OrgContext,
  memberId: string,
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "members.manage");

  const member = await db.organizationMember.findFirst({
    where: { id: memberId, organizationId: ctx.organizationId },
    include: { user: { select: { email: true } } },
  });

  if (!member) {
    throw new AppError("NOT_FOUND", "Member not found");
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.organizationMember.update({
      where: { id: member.id },
      data: { status: "active" },
    });

    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "member.reactivated",
      entityType: "organization_member",
      entityId: member.id,
      metadata: { email: member.user.email },
      ip,
    });

    return updated;
  });
}

export async function listAuditLogs(
  ctx: OrgContext,
  limit = 100,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "audit.read");

  return db.auditLog.findMany({
    where: { organizationId: ctx.organizationId },
    include: {
      actor: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 200),
  });
}
