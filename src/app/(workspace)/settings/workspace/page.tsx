import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { WorkspaceSettingsForm } from "@/modules/workspace/components/workspace-settings-form";

export const metadata: Metadata = {
  title: "Workspace Settings",
};

export default async function WorkspaceSettingsPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "workspace.manage")) {
    return <PermissionDenied description="Only Workspace Owners can change workspace settings." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace Settings"
        description="Manage organization details, timezone, currency, lead visibility and AI toggle."
      />
      <WorkspaceSettingsForm
        initial={{
          name: ctx.organization.name,
          timezone: ctx.organization.timezone,
          defaultCurrency: ctx.organization.defaultCurrency,
          locale: ctx.organization.locale === "bn" ? "bn" : "en",
          industry: ctx.organization.industry ?? "",
          aiEnabled: ctx.organization.settings.aiEnabled,
          bdVisibility: ctx.organization.settings.bdVisibility,
          vatPercent: ctx.organization.settings.vatPercent,
          proposalPrefix: ctx.organization.settings.proposalPrefix,
          staleDealDays: ctx.organization.settings.staleDealDays,
        }}
      />
    </div>
  );
}
