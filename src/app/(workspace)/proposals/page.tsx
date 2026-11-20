import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { listDeals } from "@/modules/sales/service";
import { listProposals, listProposalTemplates } from "@/modules/proposals/service";
import { formatDateTime } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { ProposalsClient } from "@/modules/proposals/components/proposals-client";

export const metadata: Metadata = {
  title: "Proposals",
};

export default async function ProposalsPage({
  searchParams,
}: {
  searchParams: Promise<{ dealId?: string }>;
}) {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "proposals.read")) {
    return <PermissionDenied description="You do not have permission to view proposals." />;
  }

  const sp = await searchParams;
  const [proposals, templates, deals] = await Promise.all([
    listProposals(ctx),
    listProposalTemplates(ctx),
    hasPermission(ctx, "deals.write") || hasPermission(ctx, "deals.read_all")
      ? listDeals(ctx)
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proposals"
        description="Structured proposals with AI drafting, deterministic pricing, approvals and PDF export."
      />
      <ProposalsClient
        proposals={proposals.map((p) => ({
          id: p.id,
          proposalNumber: p.proposalNumber,
          title: p.title,
          version: p.version,
          status: p.status,
          totalAmount: p.totalAmount.toFixed(2),
          currency: p.currency,
          dealName: p.deal.name,
          companyName: p.deal.company.name,
          creatorName: p.createdBy.name,
          updatedAtLabel: formatDateTime(p.updatedAt, ctx.organization.timezone),
        }))}
        deals={deals.map((d) => ({
          id: d.id,
          name: d.name,
          companyName: d.company.name,
        }))}
        templates={templates.map((t) => ({
          id: t.id,
          name: t.name,
          serviceType: t.serviceType,
        }))}
        canWrite={hasPermission(ctx, "proposals.write")}
        preselectedDealId={sp.dealId}
      />
    </div>
  );
}
