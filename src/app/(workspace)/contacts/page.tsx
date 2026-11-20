import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { listCompanies, listContacts } from "@/modules/crm/service";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { ContactsClient } from "@/modules/crm/components/contacts-client";

export const metadata: Metadata = {
  title: "Contacts",
};

export default async function ContactsPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "contacts.read")) {
    return <PermissionDenied description="You do not have permission to view contacts." />;
  }

  const [contacts, companies] = await Promise.all([listContacts(ctx), listCompanies(ctx)]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contacts"
        description="Decision makers, stakeholders and direct communication details."
      />
      <ContactsClient
        contacts={contacts.map((c) => ({
          id: c.id,
          fullName: `${c.firstName} ${c.lastName ?? ""}`.trim(),
          designation: c.designation,
          email: c.email,
          phone: c.phone,
          company: c.company,
        }))}
        companies={companies.map((c) => ({ id: c.id, name: c.name }))}
        canWrite={hasPermission(ctx, "contacts.write")}
      />
    </div>
  );
}
