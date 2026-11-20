import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Building2, Mail, MessageSquare, Phone } from "lucide-react";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { getContactById } from "@/modules/crm/service";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/shared/status-chip";

export const metadata: Metadata = {
  title: "Contact Detail",
};

export default async function ContactDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "contacts.read")) {
    return <PermissionDenied description="You do not have permission to view contacts." />;
  }

  const { id } = await params;
  const contact = await getContactById(ctx, id);
  const fullName = `${contact.firstName} ${contact.lastName ?? ""}`.trim();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/contacts">
          <Button variant="ghost" size="sm" className="-ml-2 mb-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Contacts
          </Button>
        </Link>
        <PageHeader
          title={fullName}
          description={`${contact.designation ?? "Contact"}${contact.company ? ` · ${contact.company.name}` : ""}`}
          actions={
            contact.preferredChannel ? (
              <StatusChip label={`Prefers ${contact.preferredChannel}`} tone="info" />
            ) : undefined
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Contact Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {contact.company ? (
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[var(--text-secondary)]" />
                <Link href={`/companies/${contact.company.id}`} className="font-medium hover:underline">
                  {contact.company.name}
                </Link>
              </div>
            ) : null}
            {contact.phone ? (
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>{contact.phone}</span>
              </div>
            ) : null}
            {contact.whatsapp ? (
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>WhatsApp: {contact.whatsapp}</span>
              </div>
            ) : null}
            {contact.email ? (
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>{contact.email}</span>
              </div>
            ) : null}
            {contact.linkedinUrl ? (
              <p className="text-xs text-[var(--text-secondary)]">LinkedIn: {contact.linkedinUrl}</p>
            ) : null}
            {contact.consentNotes ? (
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                <p className="font-medium text-[var(--text-primary)]">Consent / Notes</p>
                <p className="mt-1">{contact.consentNotes}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Linked Leads ({contact.primaryLeads.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {contact.primaryLeads.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No linked leads.</p>
            ) : (
              contact.primaryLeads.map((lead) => (
                <Link
                  key={lead.id}
                  href={`/leads/${lead.id}`}
                  className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-2 hover:bg-[var(--surface-subtle)]"
                >
                  <span className="truncate font-medium">{lead.company.name}</span>
                  <StatusChip label={lead.status} tone="info" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
