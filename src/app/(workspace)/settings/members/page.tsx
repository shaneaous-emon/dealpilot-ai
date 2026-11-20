import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { listInvitations, listMembers, listRoles } from "@/modules/workspace/service";
import { formatDateTime } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { MembersManager } from "@/modules/workspace/components/members-manager";

export const metadata: Metadata = {
  title: "Members & Roles",
};

export default async function MembersSettingsPage() {
  const ctx = await requireOrgContext();
  const canInvite = hasPermission(ctx, "members.invite");
  const canManage = hasPermission(ctx, "members.manage");

  if (!canInvite && !canManage) {
    return (
      <PermissionDenied description="You do not have permission to manage workspace members." />
    );
  }

  const [members, invitations, roles] = await Promise.all([
    listMembers(ctx),
    listInvitations(ctx),
    listRoles(ctx),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Members & Roles"
        description="Invite teammates, assign preset roles and control workspace access."
      />
      <MembersManager
        members={members.map((m) => ({
          id: m.id,
          status: m.status,
          joinedAt: m.joinedAt ? formatDateTime(m.joinedAt, ctx.organization.timezone) : null,
          user: {
            id: m.user.id,
            name: m.user.name,
            email: m.user.email,
          },
          role: m.role,
        }))}
        invitations={invitations.map((inv) => ({
          id: inv.id,
          email: inv.email,
          roleName: inv.role.name,
          expiresAt: formatDateTime(inv.expiresAt, ctx.organization.timezone),
          acceptedAt: inv.acceptedAt
            ? formatDateTime(inv.acceptedAt, ctx.organization.timezone)
            : null,
          revokedAt: inv.revokedAt
            ? formatDateTime(inv.revokedAt, ctx.organization.timezone)
            : null,
          invitedByName: inv.invitedBy.name,
        }))}
        roles={roles.map((r) => ({ key: r.key, name: r.name }))}
        currentUserId={ctx.userId}
        canInvite={canInvite}
        canManage={canManage}
        isOwner={ctx.roleKey === "owner"}
      />
    </div>
  );
}
