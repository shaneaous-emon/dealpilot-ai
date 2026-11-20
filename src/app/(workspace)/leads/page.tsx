import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { getCrmOptions, listLeads } from "@/modules/crm/service";
import { formatDateTime, isPastDue } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { LeadsClient } from "@/modules/crm/components/leads-client";

export const metadata: Metadata = {
  title: "Leads",
};

export default async function LeadsPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "leads.read_all") && !hasPermission(ctx, "leads.read_own")) {
    return <PermissionDenied description="You do not have permission to view leads." />;
  }

  const [leads, options] = await Promise.all([listLeads(ctx), getCrmOptions(ctx)]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leads"
        description="Track prospects from first touch to qualification."
      />
      <LeadsClient
        leads={leads.map((l) => ({
          id: l.id,
          status: l.status,
          health: l.health,
          estimatedValue: l.estimatedValue ? l.estimatedValue.toString() : null,
          currency: l.currency,
          nextFollowUpLabel: l.nextFollowUpAt
            ? formatDateTime(l.nextFollowUpAt, ctx.organization.timezone)
            : null,
          isOverdue: Boolean(
            isPastDue(l.nextFollowUpAt) &&
              l.status !== "converted" &&
              l.status !== "disqualified",
          ),
          company: {
            id: l.company.id,
            name: l.company.name,
            industryName: l.company.industry?.name ?? null,
          },
          contactName: l.primaryContact
            ? `${l.primaryContact.firstName} ${l.primaryContact.lastName ?? ""}`.trim()
            : null,
          contactPhone: l.primaryContact?.phone ?? null,
          owner: { id: l.owner.id, name: l.owner.name },
          sourceName: l.source?.name ?? null,
        }))}
        options={options}
        canWrite={hasPermission(ctx, "leads.write")}
        canAssign={hasPermission(ctx, "leads.assign")}
        canImport={hasPermission(ctx, "leads.import")}
        canExport={hasPermission(ctx, "leads.export")}
      />
    </div>
  );
}
