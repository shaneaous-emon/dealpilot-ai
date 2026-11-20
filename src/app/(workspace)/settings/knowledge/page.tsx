import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { listKnowledgeDocuments } from "@/modules/ai/service";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { KnowledgeClient } from "@/modules/ai/components/knowledge-client";

export const metadata: Metadata = {
  title: "Knowledge Base",
};

export default async function KnowledgeSettingsPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "settings.manage")) {
    return <PermissionDenied description="You do not have permission to manage the Knowledge Base." />;
  }

  const docs = await listKnowledgeDocuments(ctx);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge Base"
        description="Manage approved company profiles, playbooks and clauses used by AI."
      />
      <KnowledgeClient
        docs={docs.map((d) => ({
          id: d.id,
          title: d.title,
          category: d.category,
          status: d.status,
          content: d.content,
          uploadedByName: d.uploadedBy.name,
        }))}
      />
    </div>
  );
}
