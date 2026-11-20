import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { AutomationsClient } from "@/modules/automations/components/automations-client";

export const metadata: Metadata = {
  title: "Automation Rules",
};

export default async function AutomationsSettingsPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "settings.manage")) {
    return <PermissionDenied description="You do not have permission to manage automations." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automation Rules"
        description="Configure follow-up triggers, stale deal alerts and daily brief preferences."
      />
      <AutomationsClient initial={ctx.organization.settings.automations} />
    </div>
  );
}
