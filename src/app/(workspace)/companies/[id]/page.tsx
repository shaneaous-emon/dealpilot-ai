import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Globe, Mail, Phone } from "lucide-react";
import { requireOrgContext } from "@/lib/org-context";
import { getCompanyById } from "@/modules/crm/service";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/shared/status-chip";

export const metadata: Metadata = {
  title: "Company Detail",
};

export default async function CompanyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireOrgContext();
  const { id } = await params;
  const company = await getCompanyById(ctx, id);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/companies">
          <Button variant="ghost" size="sm" className="-ml-2 mb-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Companies
          </Button>
        </Link>
        <PageHeader
          title={company.name}
          description={`${company.industry?.name ?? "Uncategorized"}${company.city ? ` · ${company.city}` : ""}`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Company Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {company.website ? (
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>{company.website}</span>
              </div>
            ) : null}
            {company.phone ? (
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>{company.phone}</span>
              </div>
            ) : null}
            {company.email ? (
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>{company.email}</span>
              </div>
            ) : null}
            {company.description ? (
              <p className="pt-2 text-[var(--text-secondary)]">{company.description}</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contacts ({company.contacts.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {company.contacts.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No contacts yet.</p>
            ) : (
              company.contacts.map((ct) => (
                <div key={ct.id} className="border-b border-[var(--border)] pb-2 last:border-0">
                  <p className="font-medium">
                    {ct.firstName} {ct.lastName ?? ""}
                  </p>
                  {ct.designation ? (
                    <p className="text-xs text-[var(--text-secondary)]">{ct.designation}</p>
                  ) : null}
                  {ct.phone ? <p className="text-xs">{ct.phone}</p> : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Linked Leads ({company.leads.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {company.leads.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No leads linked.</p>
            ) : (
              company.leads.map((lead) => (
                <Link
                  key={lead.id}
                  href={`/leads/${lead.id}`}
                  className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-2 hover:bg-[var(--surface-subtle)]"
                >
                  <div>
                    <span className="font-medium">Owner: {lead.owner.name}</span>
                    {lead.source ? (
                      <span className="ml-2 text-xs text-[var(--text-secondary)]">
                        · {lead.source.name}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusChip label={lead.status} tone="info" />
                    <StatusChip label={lead.health} tone="warning" />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
