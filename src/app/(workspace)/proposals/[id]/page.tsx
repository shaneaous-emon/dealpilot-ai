import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { getProposalById } from "@/modules/proposals/service";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ProposalEditorClient } from "@/modules/proposals/components/proposal-editor-client";

export const metadata: Metadata = {
  title: "Proposal Editor",
};

export default async function ProposalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireOrgContext();
  const { id } = await params;
  const proposal = await getProposalById(ctx, id);
  const sections = Array.isArray(proposal.contentJson)
    ? (proposal.contentJson as { key: string; title: string; content: string }[])
    : [];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/proposals">
          <Button variant="ghost" size="sm" className="-ml-2 mb-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Proposals
          </Button>
        </Link>
        <PageHeader
          title={`${proposal.proposalNumber} — ${proposal.title}`}
          description={`Client: ${proposal.deal.company.name} · Deal: ${proposal.deal.name}`}
        />
      </div>

      <ProposalEditorClient
        proposal={{
          id: proposal.id,
          proposalNumber: proposal.proposalNumber,
          title: proposal.title,
          version: proposal.version,
          status: proposal.status,
          discount: proposal.discount.toFixed(2),
          vatPercent: proposal.vatPercent.toFixed(2),
          sections,
          lineItems: proposal.lineItems.map((i) => ({
            itemType: i.itemType as "page" | "feature" | "module" | "service",
            title: i.title,
            description: i.description ?? "",
            quantity: Number(i.quantity.toFixed(2)),
            unitPrice: Number(i.unitPrice.toFixed(2)),
          })),
          milestones: proposal.milestones.map((m) => ({
            label: m.label,
            percent: Number(m.percent.toFixed(2)),
          })),
        }}
        canWrite={hasPermission(ctx, "proposals.write")}
        canEditPricing={hasPermission(ctx, "pricing.manage")}
        canApprove={hasPermission(ctx, "proposals.approve")}
        canUseAi={hasPermission(ctx, "ai.use")}
      />
    </div>
  );
}
