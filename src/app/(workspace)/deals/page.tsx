import type { Metadata } from "next";
import Link from "next/link";
import { Briefcase, Kanban } from "lucide-react";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { listDeals } from "@/modules/sales/service";
import { formatBDT } from "@/lib/format/money";
import { formatDate } from "@/lib/format/date";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusChip } from "@/components/shared/status-chip";
import { Button } from "@/components/ui/button";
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
  title: "Deals",
};

export default async function DealsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "deals.read_all") && !hasPermission(ctx, "deals.write")) {
    return <PermissionDenied description="You do not have permission to view deals." />;
  }

  const sp = await searchParams;
  const deals = await listDeals(ctx, { status: sp.status });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Deals"
        description="Qualified opportunities in your sales pipeline."
        actions={
          <Link href="/pipeline">
            <Button variant="outline" size="sm">
              <Kanban className="h-4 w-4" />
              Kanban Board
            </Button>
          </Link>
        }
      />

      {deals.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title="No deals yet"
          description="Convert a qualified lead or create a deal from the pipeline board."
          action={
            <Link href="/pipeline">
              <Button>Open Pipeline</Button>
            </Link>
          }
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Deal</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Prob.</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Expected Close</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deals.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      <Link href={`/deals/${d.id}`} className="font-medium hover:underline">
                        {d.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/companies/${d.company.id}`}
                        className="text-xs text-[var(--text-secondary)] hover:underline"
                      >
                        {d.company.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs">{d.stage.name}</TableCell>
                    <TableCell className="whitespace-nowrap font-medium">
                      {formatBDT(d.amount.toFixed(2))}
                    </TableCell>
                    <TableCell className="text-xs">{d.probability}%</TableCell>
                    <TableCell>
                      <StatusChip
                        label={d.status}
                        tone={
                          d.status === "won"
                            ? "success"
                            : d.status === "lost"
                              ? "danger"
                              : "info"
                        }
                      />
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {d.owner.name}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {d.expectedCloseDate
                        ? formatDate(d.expectedCloseDate, ctx.organization.timezone)
                        : "—"}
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
