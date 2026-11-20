import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { WorkspaceSettingsForm } from "@/modules/workspace/components/workspace-settings-form";

export const metadata: Metadata = {
  title: "Workspace Setup",
};

export default async function SetupPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "workspace.manage")) {
    return <PermissionDenied description="Only Workspace Owners can complete initial workspace setup." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace Setup"
        description="Confirm your organization profile, regional settings and operational defaults."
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
        submitLabel="Save & go to Dashboard"
        redirectAfterSave="/dashboard"
      />
    </div>
  );
}
