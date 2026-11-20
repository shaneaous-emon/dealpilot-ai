import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { getDealById, getDealCommercials } from "@/modules/sales/service";
import { listTimeline } from "@/modules/activities/service";
import { formatDateTime } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/shared/status-chip";
import { ActivityTimeline } from "@/components/shared/activity-timeline";
import { DealDetailClient } from "@/modules/sales/components/deal-detail-client";

export const metadata: Metadata = {
  title: "Deal Detail",
};

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireOrgContext();
  const { id } = await params;
  const [deal, timeline] = await Promise.all([
    getDealById(ctx, id),
    listTimeline(ctx, { entityType: "deal", entityId: id }),
  ]);
  const canViewCommercials = hasPermission(ctx, "deals.view_commercials");
  const commercials = canViewCommercials ? await getDealCommercials(ctx, id) : null;

  const reqs =
    deal.requirementsJson && typeof deal.requirementsJson === "object"
      ? (deal.requirementsJson as Record<string, string>)
      : {};

  return (
    <div className="space-y-6">
      <div>
        <Link href="/pipeline">
          <Button variant="ghost" size="sm" className="-ml-2 mb-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Pipeline
          </Button>
        </Link>
        <PageHeader
          title={deal.name}
          description={`${deal.company.name} · Owner: ${deal.owner.name}`}
          actions={
            <div className="flex items-center gap-2">
              <StatusChip label={deal.stage.name} tone="info" />
              <StatusChip
                label={deal.status}
                tone={deal.status === "won" ? "success" : deal.status === "lost" ? "danger" : "neutral"}
              />
            </div>
          }
        />
      </div>

      <DealDetailClient
        deal={{
          id: deal.id,
          name: deal.name,
          amount: deal.amount.toFixed(2),
          currency: deal.currency,
          probability: deal.probability,
          stageId: deal.stageId,
          status: deal.status,
          expectedCloseDate: deal.expectedCloseDate ? deal.expectedCloseDate.toISOString() : null,
          nextAction: deal.nextAction,
          version: deal.version,
          requirements: {
            problem: reqs.problem,
            scope: reqs.scope,
            technical: reqs.technical,
          },
          company: { id: deal.company.id, name: deal.company.name },
          proposals: deal.proposals.map((p) => ({
            id: p.id,
            proposalNumber: p.proposalNumber,
            title: p.title,
            version: p.version,
            status: p.status,
            totalAmount: p.totalAmount.toFixed(2),
          })),
          stageHistory: deal.stageHistory.map((h) => ({
            id: h.id,
            fromName: h.fromStage?.name ?? null,
            toName: h.toStage.name,
            changedByName: h.changedBy.name,
            changedAtLabel: formatDateTime(h.changedAt, ctx.organization.timezone),
          })),
        }}
        stages={deal.pipeline.stages.map((s) => ({
          id: s.id,
          name: s.name,
          isWon: s.isWon,
          isLost: s.isLost,
        }))}
        commercials={
          commercials
            ? {
                approvedAmount: commercials.approvedAmount
                  ? commercials.approvedAmount.toFixed(2)
                  : null,
                discount: commercials.discount ? commercials.discount.toFixed(2) : null,
                internalCost: commercials.internalCost ? commercials.internalCost.toFixed(2) : null,
                marginNote: commercials.marginNote,
              }
            : null
        }
        canWrite={hasPermission(ctx, "deals.write")}
        canMoveStage={hasPermission(ctx, "deals.update_stage")}
        canViewCommercials={canViewCommercials}
        canCreateProposal={hasPermission(ctx, "proposals.write")}
      />

      <ActivityTimeline
        entityType="deal"
        entityId={deal.id}
        companyId={deal.companyId}
        canLog={hasPermission(ctx, "tasks.write")}
        items={timeline.map((a) => ({
          id: a.id,
          activityType: a.activityType,
          subject: a.subject,
          body: a.body,
          direction: a.direction,
          occurredAtLabel: formatDateTime(a.occurredAt, ctx.organization.timezone),
          actorName: a.actor?.name ?? "System",
        }))}
      />
    </div>
  );
}
