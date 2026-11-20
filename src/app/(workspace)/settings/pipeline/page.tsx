import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { ensureDefaultPipeline } from "@/modules/sales/service";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { PipelineSettingsClient } from "@/modules/sales/components/pipeline-settings-client";

export const metadata: Metadata = {
  title: "Pipeline Settings",
};

export default async function PipelineSettingsPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "settings.manage")) {
    return <PermissionDenied description="You do not have permission to edit pipeline settings." />;
  }

  const pipeline = await ensureDefaultPipeline(ctx);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pipeline Settings"
        description="Configure deal stages and default win probabilities."
      />
      <PipelineSettingsClient
        initialStages={pipeline.stages.map((s) => ({
          id: s.id,
          name: s.name,
          sortOrder: s.sortOrder,
          probabilityDefault: s.probabilityDefault,
          isWon: s.isWon,
          isLost: s.isLost,
        }))}
      />
    </div>
  );
}
