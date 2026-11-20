import type { Metadata } from "next";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { ImportWizard } from "@/modules/crm/components/import-wizard";

export const metadata: Metadata = {
  title: "Import Leads",
};

export default async function ImportPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "leads.import")) {
    return <PermissionDenied description="You do not have permission to import leads." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import Leads (CSV / XLSX)"
        description="Map columns from Google Sheets or Excel, preview validation, and import safely."
      />
      <ImportWizard />
    </div>
  );
}
