import "server-only";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import {
  parseWorkspaceSettings,
  type OrgContext,
} from "@/lib/permissions";
import type { PermissionKey, RoleKey } from "@/lib/permissions/catalogue";

export async function resolveOrgContextForUser(
  userId: string,
  preferredOrgId?: string | null,
): Promise<OrgContext | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      status: true,
    },
  });

  if (!user || user.status !== "active") {
    return null;
  }

  // Never trust client-supplied organizationId; only use verified active membership.
  const membership = await prisma.organizationMember.findFirst({
    where: {
      userId: user.id,
      status: "active",
      ...(preferredOrgId ? { organizationId: preferredOrgId } : {}),
    },
    include: {
      organization: true,
      role: {
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const resolved =
    membership ??
    (preferredOrgId
      ? await prisma.organizationMember.findFirst({
          where: { userId: user.id, status: "active" },
          include: {
            organization: true,
            role: {
              include: {
                rolePermissions: {
                  include: { permission: true },
                },
              },
            },
          },
          orderBy: { createdAt: "asc" },
        })
      : null);

  if (!resolved) {
    return null;
  }

  const permissionSet = new Set<PermissionKey>(
    resolved.role.rolePermissions.map((rp) => rp.permission.key as PermissionKey),
  );

  return {
    userId: user.id,
    organizationId: resolved.organizationId,
    roleKey: resolved.role.key as RoleKey,
    roleName: resolved.role.name,
    permissions: permissionSet,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
    },
    organization: {
      id: resolved.organization.id,
      name: resolved.organization.name,
      slug: resolved.organization.slug,
      timezone: resolved.organization.timezone,
      defaultCurrency: resolved.organization.defaultCurrency,
      locale: resolved.organization.locale,
      industry: resolved.organization.industry,
      settings: parseWorkspaceSettings(resolved.organization.settingsJson),
    },
  };
}

export async function getOrgContext(request?: Request): Promise<OrgContext | null> {
  const hdrs = request ? request.headers : await headers();
  const session = await auth.api.getSession({ headers: hdrs });
  if (!session?.user?.id) {
    return null;
  }
  const activeOrgId =
    (session.session as { activeOrganizationId?: string | null }).activeOrganizationId ?? null;
  return resolveOrgContextForUser(session.user.id, activeOrgId);
}

export async function requireOrgContext(request?: Request): Promise<OrgContext> {
  const ctx = await getOrgContext(request);
  if (!ctx) {
    throw new AppError("UNAUTHORIZED", "Authentication required");
  }
  return ctx;
}
