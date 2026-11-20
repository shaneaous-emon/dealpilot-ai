"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { createProposalFromDealAction } from "@/modules/proposals/actions";
import { formatBDT } from "@/lib/format/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusChip, type ChipTone } from "@/components/shared/status-chip";
import { EmptyState } from "@/components/shared/empty-state";

export interface ProposalListItem {
  id: string;
  proposalNumber: string;
  title: string;
  version: number;
  status: string;
  totalAmount: string;
  currency: string;
  dealName: string;
  companyName: string;
  creatorName: string;
  updatedAtLabel: string;
}

const statusTone: Record<string, ChipTone> = {
  draft: "neutral",
  in_review: "warning",
  approved: "success",
  sent: "info",
  accepted: "success",
  rejected: "danger",
  expired: "danger",
};

export function ProposalsClient({
  proposals,
  deals,
  templates,
  canWrite,
  preselectedDealId,
}: {
  proposals: ProposalListItem[];
  deals: { id: string; name: string; companyName: string }[];
  templates: { id: string; name: string; serviceType: string }[];
  canWrite: boolean;
  preselectedDealId?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(Boolean(preselectedDealId));
  const [dealId, setDealId] = React.useState(preselectedDealId || deals[0]?.id || "");
  const [templateId, setTemplateId] = React.useState(templates[0]?.id || "");
  const [title, setTitle] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!dealId) return;
    setCreating(true);
    const res = await createProposalFromDealAction({
      dealId,
      templateId: templateId || null,
      title: title || undefined,
    });
    setCreating(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Proposal draft created");
    setOpen(false);
    router.push(`/proposals/${res.data.id}`);
  }

  return (
    <div className="space-y-4">
      {canWrite ? (
        <div className="flex justify-end">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                New Proposal
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Proposal from Deal</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="prp-deal">Deal *</Label>
                  <Select
                    id="prp-deal"
                    required
                    value={dealId}
                    onChange={(e) => setDealId(e.target.value)}
                  >
                    {deals.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.companyName} — {d.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="prp-tpl">Template</Label>
                  <Select
                    id="prp-tpl"
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="prp-title">Custom Title (optional)</Label>
                  <Input
                    id="prp-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Auto-generated if blank"
                  />
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={creating || !dealId}>
                    {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Draft"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      ) : null}

      {proposals.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No proposals yet"
          description="Create a proposal from any deal with line-item pricing, approval workflow and A4 PDF export."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Title / Client</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {proposals.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link href={`/proposals/${p.id}`} className="font-medium hover:underline">
                        {p.proposalNumber}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/proposals/${p.id}`} className="font-medium hover:underline">
                        {p.title}
                      </Link>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {p.companyName} · {p.dealName}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">v{p.version}</TableCell>
                    <TableCell className="whitespace-nowrap font-semibold">
                      {formatBDT(p.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <StatusChip
                        label={p.status.replace("_", " ")}
                        tone={statusTone[p.status] ?? "neutral"}
                      />
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {p.creatorName}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {p.updatedAtLabel}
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
