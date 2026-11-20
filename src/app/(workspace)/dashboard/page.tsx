import Link from "next/link";
import type { Metadata } from "next";
import { Building2, ShieldCheck, SlidersHorizontal, Users } from "lucide-react";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/shared/status-chip";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const ctx = await requireOrgContext();
  const canManageWorkspace = hasPermission(ctx, "workspace.manage");
  const canInviteMembers = hasPermission(ctx, "members.invite");
  const canReadAudit = hasPermission(ctx, "audit.read");

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${ctx.user.name}`}
        description={`${ctx.organization.name} · Timezone: ${ctx.organization.timezone} · Currency: ${ctx.organization.defaultCurrency}`}
        actions={<StatusChip label={ctx.roleName} tone="info" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Workspace</CardTitle>
            <CardDescription>{ctx.organization.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Lead visibility</span>
              <span className="font-medium">
                {ctx.organization.settings.bdVisibility === "all" ? "All records" : "Own / assigned"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">AI features</span>
              <StatusChip
                label={ctx.organization.settings.aiEnabled ? "Enabled" : "Disabled"}
                tone={ctx.organization.settings.aiEnabled ? "success" : "neutral"}
              />
            </div>
            {canManageWorkspace ? (
              <Link href="/settings/workspace" className="block pt-2">
                <Button variant="outline" size="sm" className="w-full">
                  <Building2 className="h-4 w-4" />
                  Manage workspace
                </Button>
              </Link>
            ) : null}
          </CardContent>
        </Card>

        {canInviteMembers ? (
          <Card>
            <CardHeader>
              <CardTitle>Team &amp; Roles</CardTitle>
              <CardDescription>Invite teammates and manage access roles.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-[var(--text-secondary)]">
                Invitation-only onboarding with 5 preset roles and server-enforced permissions.
              </p>
              <Link href="/settings/members" className="block pt-2">
                <Button variant="outline" size="sm" className="w-full">
                  <Users className="h-4 w-4" />
                  Manage members
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : null}

        {canReadAudit ? (
          <Card>
            <CardHeader>
              <CardTitle>Security &amp; Audit</CardTitle>
              <CardDescription>Append-only access and configuration log.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-[var(--text-secondary)]">
                Tracks invitations, role changes, deactivations and workspace updates.
              </p>
              <Link href="/settings/audit" className="block pt-2">
                <Button variant="outline" size="sm" className="w-full">
                  <ShieldCheck className="h-4 w-4" />
                  View audit log
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : null}

        {canManageWorkspace ? (
          <Card>
            <CardHeader>
              <CardTitle>Workspace Setup</CardTitle>
              <CardDescription>Review initial organization defaults.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-[var(--text-secondary)]">
                Confirm your timezone, BDT currency, proposal prefix and BD visibility rules.
              </p>
              <Link href="/setup" className="block pt-2">
                <Button variant="outline" size="sm" className="w-full">
                  <SlidersHorizontal className="h-4 w-4" />
                  Open setup
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Phase 1 Foundation Active</CardTitle>
          <CardDescription>
            Authentication, multi-tenant isolation, RBAC and workspace settings are live.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-[var(--text-secondary)]">
          CRM (Companies, Contacts, Leads), Sales Pipeline, Tasks, AI Studio and Proposals will
          appear in the navigation as Phases 2–8 are enabled.
        </CardContent>
      </Card>
    </div>
  );
}
