import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { getCrmOptions, getLeadById } from "@/modules/crm/service";
import { listTimeline } from "@/modules/activities/service";
import { formatDateTime } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/shared/status-chip";
import { ActivityTimeline } from "@/components/shared/activity-timeline";
import { LeadDetailClient } from "@/modules/crm/components/lead-detail-client";

export const metadata: Metadata = {
  title: "Lead Detail",
};

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireOrgContext();
  const { id } = await params;
  const [lead, options, timeline] = await Promise.all([
    getLeadById(ctx, id),
    getCrmOptions(ctx),
    listTimeline(ctx, { entityType: "lead", entityId: id }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/leads">
          <Button variant="ghost" size="sm" className="-ml-2 mb-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Leads
          </Button>
        </Link>
        <PageHeader
          title={lead.company.name}
          description={`Lead owned by ${lead.owner.name}${lead.source ? ` · Source: ${lead.source.name}` : ""}`}
          actions={
            <div className="flex items-center gap-2">
              <StatusChip label={lead.status} tone="info" />
              <StatusChip label={lead.health} tone={lead.health === "hot" ? "danger" : "warning"} />
            </div>
          }
        />
      </div>

      <LeadDetailClient
        lead={{
          id: lead.id,
          status: lead.status,
          health: lead.health,
          ownerId: lead.ownerId,
          convertedDealId: lead.convertedDealId,
          estimatedValue: lead.estimatedValue ? lead.estimatedValue.toString() : null,
          needSummary: lead.needSummary,
          budgetRange: lead.budgetRange,
          timeline: lead.timeline,
          disqualifyReason: lead.disqualifyReason,
          notes: lead.notes,
          nextFollowUpIso: lead.nextFollowUpAt ? lead.nextFollowUpAt.toISOString() : null,
          company: {
            id: lead.company.id,
            name: lead.company.name,
            website: lead.company.website,
            industryName: lead.company.industry?.name ?? null,
          },
          primaryContact: lead.primaryContact
            ? {
                id: lead.primaryContact.id,
                name: `${lead.primaryContact.firstName} ${lead.primaryContact.lastName ?? ""}`.trim(),
                designation: lead.primaryContact.designation,
                phone: lead.primaryContact.phone,
                email: lead.primaryContact.email,
              }
            : null,
        }}
        owners={options.owners.map((o) => ({ id: o.id, name: o.name }))}
        canWrite={hasPermission(ctx, "leads.write")}
        canAssign={hasPermission(ctx, "leads.assign")}
        canCreateDeal={hasPermission(ctx, "deals.write")}
      />

      <ActivityTimeline
        entityType="lead"
        entityId={lead.id}
        companyId={lead.companyId}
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
