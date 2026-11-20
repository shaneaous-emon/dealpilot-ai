import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { getCrmOptions, listCompanies } from "@/modules/crm/service";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { CompaniesClient } from "@/modules/crm/components/companies-client";

export const metadata: Metadata = {
  title: "Companies",
};

export default async function CompaniesPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "companies.read")) {
    return <PermissionDenied description="You do not have permission to view companies." />;
  }

  const [companies, options] = await Promise.all([listCompanies(ctx), getCrmOptions(ctx)]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Companies"
        description="Organizations, websites, contacts and linked opportunities."
      />
      <CompaniesClient
        companies={companies.map((c) => ({
          id: c.id,
          name: c.name,
          website: c.website,
          domain: c.domain,
          city: c.city,
          phone: c.phone,
          industryName: c.industry?.name ?? null,
          ownerName: c.owner?.name ?? null,
          contactsCount: c._count.contacts,
          leadsCount: c._count.leads,
        }))}
        industries={options.industries}
        canWrite={hasPermission(ctx, "companies.write")}
      />
    </div>
  );
}
