"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Search, Upload, Users } from "lucide-react";
import { toast } from "sonner";
import { bulkAssignLeadsAction } from "@/modules/crm/actions";
import { formatBDT } from "@/lib/format/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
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
import {
  QuickCreateLeadDialog,
  type CrmOptionsData,
} from "./quick-create-lead-dialog";

export interface LeadRowItem {
  id: string;
  status: string;
  health: string;
  estimatedValue: string | null;
  currency: string;
  nextFollowUpLabel: string | null;
  isOverdue: boolean;
  company: { id: string; name: string; industryName: string | null };
  contactName: string | null;
  contactPhone: string | null;
  owner: { id: string; name: string };
  sourceName: string | null;
}

const healthTone: Record<string, ChipTone> = {
  hot: "danger",
  warm: "warning",
  cold: "info",
  nurture: "neutral",
};

const statusTone: Record<string, ChipTone> = {
  new: "info",
  contacted: "neutral",
  discovery: "warning",
  qualified: "success",
  converted: "success",
  nurture: "neutral",
  disqualified: "danger",
};

export function LeadsClient({
  leads,
  options,
  canWrite,
  canAssign,
  canImport,
  canExport,
}: {
  leads: LeadRowItem[];
  options: CrmOptionsData;
  canWrite: boolean;
  canAssign: boolean;
  canImport: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [healthFilter, setHealthFilter] = React.useState("");
  const [noNextOnly, setNoNextOnly] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [bulkOwnerId, setBulkOwnerId] = React.useState("");
  const [assigning, setAssigning] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((l) => {
      if (statusFilter && l.status !== statusFilter) return false;
      if (healthFilter && l.health !== healthFilter) return false;
      if (noNextOnly && l.nextFollowUpLabel !== null) return false;
      if (!q) return true;
      return (
        l.company.name.toLowerCase().includes(q) ||
        (l.contactName?.toLowerCase().includes(q) ?? false) ||
        (l.contactPhone?.toLowerCase().includes(q) ?? false) ||
        l.owner.name.toLowerCase().includes(q)
      );
    });
  }, [leads, query, statusFilter, healthFilter, noNextOnly]);

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleBulkAssign() {
    if (!bulkOwnerId || selectedIds.size === 0) return;
    setAssigning(true);
    const res = await bulkAssignLeadsAction(Array.from(selectedIds), bulkOwnerId);
    setAssigning(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success(`Assigned ${res.data.updatedCount} lead(s)`);
    setSelectedIds(new Set());
    setBulkOwnerId("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company, contact, phone…"
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-36"
          >
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="discovery">Discovery</option>
            <option value="qualified">Qualified</option>
            <option value="nurture">Nurture</option>
            <option value="converted">Converted</option>
            <option value="disqualified">Disqualified</option>
          </Select>
          <Select
            aria-label="Filter by health"
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value)}
            className="w-32"
          >
            <option value="">All health</option>
            <option value="hot">Hot</option>
            <option value="warm">Warm</option>
            <option value="cold">Cold</option>
            <option value="nurture">Nurture</option>
          </Select>
          <Button
            type="button"
            variant={noNextOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setNoNextOnly((v) => !v)}
          >
            No next action
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canImport ? (
            <Link href="/import">
              <Button variant="outline" size="sm">
                <Upload className="h-4 w-4" />
                Import CSV
              </Button>
            </Link>
          ) : null}
          {canExport ? (
            <a href="/api/v1/export">
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4" />
                Export
              </Button>
            </a>
          ) : null}
          {canWrite ? <QuickCreateLeadDialog options={options} canAssign={canAssign} /> : null}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {canAssign && selectedIds.size > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm">
          <span className="font-medium">{selectedIds.size} selected</span>
          <Select
            aria-label="Bulk assign owner"
            value={bulkOwnerId}
            onChange={(e) => setBulkOwnerId(e.target.value)}
            className="h-8 w-48 text-xs"
          >
            <option value="">Assign owner…</option>
            {options.owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
          <Button size="sm" disabled={!bulkOwnerId || assigning} onClick={handleBulkAssign}>
            Apply
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
            Clear
          </Button>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No leads found"
          description="Add your first prospect or import your existing Google Sheet CSV."
          action={
            canWrite ? (
              <QuickCreateLeadDialog
                options={options}
                canAssign={canAssign}
                triggerLabel="Add your first lead"
              />
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    {canAssign ? <TableHead className="w-10" /> : null}
                    <TableHead>Company</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Health</TableHead>
                    <TableHead>Est. Value</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Next Follow-up</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((lead) => (
                    <TableRow key={lead.id}>
                      {canAssign ? (
                        <TableCell>
                          <input
                            type="checkbox"
                            aria-label={`Select ${lead.company.name}`}
                            checked={selectedIds.has(lead.id)}
                            onChange={() => toggleSelect(lead.id)}
                            className="h-4 w-4 accent-[var(--primary)]"
                          />
                        </TableCell>
                      ) : null}
                      <TableCell>
                        <Link
                          href={`/leads/${lead.id}`}
                          className="font-medium text-[var(--text-primary)] hover:underline"
                        >
                          {lead.company.name}
                        </Link>
                        {lead.company.industryName ? (
                          <div className="text-xs text-[var(--text-secondary)]">
                            {lead.company.industryName}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{lead.contactName ?? "—"}</div>
                        {lead.contactPhone ? (
                          <div className="text-xs text-[var(--text-secondary)]">
                            {lead.contactPhone}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <StatusChip
                          label={lead.status}
                          tone={statusTone[lead.status] ?? "neutral"}
                        />
                      </TableCell>
                      <TableCell>
                        <StatusChip
                          label={lead.health}
                          tone={healthTone[lead.health] ?? "neutral"}
                        />
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-medium">
                        {lead.estimatedValue ? formatBDT(lead.estimatedValue) : "—"}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {lead.owner.name}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {lead.nextFollowUpLabel ? (
                          <span
                            className={
                              lead.isOverdue
                                ? "font-medium text-[var(--danger)]"
                                : "text-[var(--text-secondary)]"
                            }
                          >
                            {lead.nextFollowUpLabel}
                          </span>
                        ) : (
                          <StatusChip label="No next action" tone="warning" />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {filtered.map((lead) => (
              <Link key={lead.id} href={`/leads/${lead.id}`} className="block">
                <Card className="p-4 transition-colors hover:border-[var(--border-strong)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[var(--text-primary)]">
                        {lead.company.name}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {lead.contactName ?? "No contact"} {lead.contactPhone ? `· ${lead.contactPhone}` : ""}
                      </p>
                    </div>
                    <StatusChip
                      label={lead.health}
                      tone={healthTone[lead.health] ?? "neutral"}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <StatusChip
                      label={lead.status}
                      tone={statusTone[lead.status] ?? "neutral"}
                    />
                    <span className="font-medium">
                      {lead.estimatedValue ? formatBDT(lead.estimatedValue) : "—"}
                    </span>
                    <span className="text-[var(--text-secondary)]">
                      {lead.nextFollowUpLabel ?? "No next action"}
                    </span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
