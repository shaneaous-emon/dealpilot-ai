import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { listCompanies, listLeads } from "@/modules/crm/service";
import { listDeals } from "@/modules/sales/service";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { AiStudioClient } from "@/modules/ai/components/ai-studio-client";

export const metadata: Metadata = {
  title: "AI Studio",
};

export default async function AiStudioPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "ai.use")) {
    return <PermissionDenied description="You do not have permission to use AI Studio." />;
  }

  const [leads, deals, companies] = await Promise.all([
    hasPermission(ctx, "leads.read_own") || hasPermission(ctx, "leads.read_all")
      ? listLeads(ctx)
      : Promise.resolve([]),
    hasPermission(ctx, "deals.write") || hasPermission(ctx, "deals.read_all")
      ? listDeals(ctx, { status: "open" })
      : Promise.resolve([]),
    hasPermission(ctx, "companies.read") ? listCompanies(ctx) : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Studio"
        description="Context-aware outreach drafts, SSRF-safe website research and sales coaching."
      />
      <AiStudioClient
        leads={leads.slice(0, 50).map((l) => ({ id: l.id, label: l.company.name }))}
        deals={deals.slice(0, 50).map((d) => ({ id: d.id, label: d.name }))}
        companies={companies.slice(0, 100).map((c) => ({
          id: c.id,
          name: c.name,
          website: c.website,
        }))}
        aiEnabled={ctx.organization.settings.aiEnabled}
      />
    </div>
  );
}
