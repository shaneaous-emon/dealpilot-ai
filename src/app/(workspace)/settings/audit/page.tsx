import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { listAuditLogs } from "@/modules/workspace/service";
import { formatDateTime } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusChip } from "@/components/shared/status-chip";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Audit Log",
};

export default async function AuditSettingsPage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "audit.read")) {
    return (
      <PermissionDenied description="Audit logs are restricted to Workspace Owners." />
    );
  }

  const logs = await listAuditLogs(ctx, 100);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        description={`Append-only security and configuration events (${ctx.organization.timezone}).`}
      />

      {logs.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" />}
          title="No audit events yet"
          description="Invitations, role changes, deactivations and settings updates will appear here."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs text-[var(--text-secondary)]">
                      {formatDateTime(log.createdAt, ctx.organization.timezone)}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm font-medium">
                        {log.actor?.name ?? "System"}
                      </div>
                      {log.actor?.email ? (
                        <div className="text-xs text-[var(--text-secondary)]">
                          {log.actor.email}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <StatusChip label={log.action} tone="neutral" />
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {log.entityType}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-[var(--text-secondary)]">
                      {log.metadataJson ? JSON.stringify(log.metadataJson) : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
