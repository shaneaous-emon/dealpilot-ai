import type { Metadata } from "next";
import Link from "next/link";
import { List } from "lucide-react";
import { requireOrgContext } from "@/lib/org-context";
import { hasPermission } from "@/lib/permissions";
import { listCompanies } from "@/modules/crm/service";
import { getPipelineBoard } from "@/modules/sales/service";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { Button } from "@/components/ui/button";
import { PipelineBoard } from "@/modules/sales/components/pipeline-board";

export const metadata: Metadata = {
  title: "Sales Pipeline",
};

export default async function PipelinePage() {
  const ctx = await requireOrgContext();
  if (!hasPermission(ctx, "deals.read_all") && !hasPermission(ctx, "deals.write")) {
    return <PermissionDenied description="You do not have permission to view the pipeline." />;
  }

  const [board, companies] = await Promise.all([
    getPipelineBoard(ctx),
    hasPermission(ctx, "companies.read") ? listCompanies(ctx) : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={board.pipeline.name}
        description="Drag deals across stages or use the stage selector. Changes save automatically."
        actions={
          <Link href="/deals">
            <Button variant="outline" size="sm">
              <List className="h-4 w-4" />
              List view
            </Button>
          </Link>
        }
      />
      <PipelineBoard
        initialColumns={board.columns}
        companies={companies.map((c) => ({ id: c.id, name: c.name }))}
        canWrite={hasPermission(ctx, "deals.write")}
        canMove={hasPermission(ctx, "deals.update_stage")}
      />
    </div>
  );
}
