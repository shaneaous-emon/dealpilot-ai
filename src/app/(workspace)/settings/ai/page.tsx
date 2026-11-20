import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { getAiSettingsData } from "@/modules/ai/service";
import { formatDateTime } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { AiSettingsClient } from "@/modules/ai/components/ai-settings-client";

export const metadata: Metadata = {
  title: "AI Settings",
};

export default async function AiSettingsPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "ai.settings")) {
    return <PermissionDenied description="Only Workspace Owners can configure AI settings." />;
  }

  const data = await getAiSettingsData(ctx);

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Settings & Usage"
        description="Control AI availability, sensitive data guardrails, and daily quotas."
      />
      <AiSettingsClient
        initialAiEnabled={data.settings.aiEnabled}
        initialSensitiveGuard={data.settings.sensitiveDataGuard}
        models={data.models}
        usageLogs={data.usageLogs.map((u) => ({
          id: u.id,
          taskKey: u.taskKey,
          provider: u.provider,
          model: u.model,
          status: u.status,
          latencyMs: u.latencyMs,
          userName: u.user.name,
          createdAtLabel: formatDateTime(u.createdAt, ctx.organization.timezone),
        }))}
      />
    </div>
  );
}
