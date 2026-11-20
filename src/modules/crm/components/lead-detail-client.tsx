"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArrowRightCircle, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { archiveLeadAction, updateLeadAction } from "@/modules/crm/actions";
import { convertLeadToDealAction } from "@/modules/sales/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

export function LeadDetailClient({
  lead,
  owners,
  canWrite,
  canAssign,
  canCreateDeal,
}: {
  lead: {
    id: string;
    status: string;
    health: string;
    ownerId: string;
    convertedDealId: string | null;
    estimatedValue: string | null;
    needSummary: string | null;
    budgetRange: string | null;
    timeline: string | null;
    disqualifyReason: string | null;
    notes: string | null;
    nextFollowUpIso: string | null;
    company: { id: string; name: string; website: string | null; industryName: string | null };
    primaryContact: {
      id: string;
      name: string;
      designation: string | null;
      phone: string | null;
      email: string | null;
    } | null;
  };
  owners: { id: string; name: string }[];
  canWrite: boolean;
  canAssign: boolean;
  canCreateDeal: boolean;
}) {
  const router = useRouter();
  const [converting, setConverting] = React.useState(false);
  const [status, setStatus] = React.useState(lead.status);
  const [health, setHealth] = React.useState(lead.health);
  const [ownerId, setOwnerId] = React.useState(lead.ownerId);
  const [estimatedValue, setEstimatedValue] = React.useState(lead.estimatedValue ?? "");
  const [needSummary, setNeedSummary] = React.useState(lead.needSummary ?? "");
  const [budgetRange, setBudgetRange] = React.useState(lead.budgetRange ?? "");
  const [timeline, setTimeline] = React.useState(lead.timeline ?? "");
  const [disqualifyReason, setDisqualifyReason] = React.useState(lead.disqualifyReason ?? "");
  const [notes, setNotes] = React.useState(lead.notes ?? "");
  const [nextFollowUpAt, setNextFollowUpAt] = React.useState(
    lead.nextFollowUpIso ? lead.nextFollowUpIso.slice(0, 16) : "",
  );
  const [saving, setSaving] = React.useState(false);
  const [archiveOpen, setArchiveOpen] = React.useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updateLeadAction(lead.id, {
      status: status as Parameters<typeof updateLeadAction>[1]["status"],
      health: health as Parameters<typeof updateLeadAction>[1]["health"],
      ...(canAssign ? { ownerId } : {}),
      estimatedValue: estimatedValue ? Number(estimatedValue) : null,
      needSummary: needSummary || null,
      budgetRange: budgetRange || null,
      timeline: timeline || null,
      disqualifyReason: disqualifyReason || null,
      notes: notes || null,
      nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt).toISOString() : null,
    });
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Lead updated");
    router.refresh();
  }

  async function handleArchive() {
    const res = await archiveLeadAction(lead.id);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Lead archived");
    router.push("/leads");
    router.refresh();
  }

  async function handleConvertToDeal() {
    setConverting(true);
    const res = await convertLeadToDealAction({
      leadId: lead.id,
      amount: estimatedValue ? Number(estimatedValue) : undefined,
    });
    setConverting(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Lead converted to Deal");
    router.push(`/deals/${res.data.dealId}`);
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <form onSubmit={handleSave} className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle>Qualification &amp; Details</CardTitle>
            <CardDescription>Track lead status, health, commercial estimate and next action.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="lead-status">Status</Label>
              <Select
                id="lead-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={!canWrite}
              >
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="discovery">Discovery</option>
                <option value="qualified">Qualified</option>
                <option value="nurture">Nurture</option>
                <option value="disqualified">Disqualified</option>
                <option value="converted">Converted</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-health">Health</Label>
              <Select
                id="lead-health"
                value={health}
                onChange={(e) => setHealth(e.target.value)}
                disabled={!canWrite}
              >
                <option value="hot">Hot</option>
                <option value="warm">Warm</option>
                <option value="cold">Cold</option>
                <option value="nurture">Nurture</option>
              </Select>
            </div>

            {status === "disqualified" ? (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="lead-disq">Disqualification reason *</Label>
                <Input
                  id="lead-disq"
                  required
                  value={disqualifyReason}
                  onChange={(e) => setDisqualifyReason(e.target.value)}
                  placeholder="Why is this lead disqualified?"
                  disabled={!canWrite}
                />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="lead-value">Estimated value (BDT)</Label>
              <Input
                id="lead-value"
                type="number"
                min={0}
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
                disabled={!canWrite}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-followup">Next follow-up</Label>
              <Input
                id="lead-followup"
                type="datetime-local"
                value={nextFollowUpAt}
                onChange={(e) => setNextFollowUpAt(e.target.value)}
                disabled={!canWrite}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-budget">Budget range</Label>
              <Input
                id="lead-budget"
                value={budgetRange}
                onChange={(e) => setBudgetRange(e.target.value)}
                placeholder="e.g. 3L–5L BDT"
                disabled={!canWrite}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-timeline">Timeline</Label>
              <Input
                id="lead-timeline"
                value={timeline}
                onChange={(e) => setTimeline(e.target.value)}
                placeholder="e.g. Q1 2027"
                disabled={!canWrite}
              />
            </div>

            {canAssign ? (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="lead-owner">Owner</Label>
                <Select
                  id="lead-owner"
                  value={ownerId}
                  onChange={(e) => setOwnerId(e.target.value)}
                >
                  {owners.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="lead-need">Need summary</Label>
              <textarea
                id="lead-need"
                rows={3}
                value={needSummary}
                onChange={(e) => setNeedSummary(e.target.value)}
                disabled={!canWrite}
                className="w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="lead-notes">Internal notes</Label>
              <textarea
                id="lead-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={!canWrite}
                className="w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              />
            </div>
          </CardContent>
        </Card>

        {canWrite ? (
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => setArchiveOpen(true)}
              className="text-[var(--danger)]"
            >
              <Archive className="h-4 w-4" />
              Archive lead
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save changes
                </>
              )}
            </Button>
          </div>
        ) : null}
      </form>

      {/* Right Context Column */}
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Conversion</CardTitle>
          </CardHeader>
          <CardContent>
            {lead.convertedDealId ? (
              <Link href={`/deals/${lead.convertedDealId}`}>
                <Button variant="outline" className="w-full">
                  View Linked Deal
                </Button>
              </Link>
            ) : canCreateDeal ? (
              <Button
                type="button"
                className="w-full"
                disabled={converting || lead.status === "disqualified"}
                onClick={handleConvertToDeal}
              >
                {converting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRightCircle className="h-4 w-4" />
                )}
                Convert to Deal
              </Button>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                Deal conversion requires deal write permission.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Company</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Link
              href={`/companies/${lead.company.id}`}
              className="font-semibold text-[var(--text-primary)] hover:underline"
            >
              {lead.company.name}
            </Link>
            {lead.company.industryName ? (
              <p className="text-xs text-[var(--text-secondary)]">{lead.company.industryName}</p>
            ) : null}
            {lead.company.website ? (
              <p className="truncate text-xs text-[var(--info)]">{lead.company.website}</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Primary Contact</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {lead.primaryContact ? (
              <>
                <Link
                  href={`/contacts/${lead.primaryContact.id}`}
                  className="font-semibold hover:underline"
                >
                  {lead.primaryContact.name}
                </Link>
                {lead.primaryContact.designation ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {lead.primaryContact.designation}
                  </p>
                ) : null}
                {lead.primaryContact.phone ? (
                  <p className="text-xs">{lead.primaryContact.phone}</p>
                ) : null}
                {lead.primaryContact.email ? (
                  <p className="text-xs text-[var(--text-secondary)]">{lead.primaryContact.email}</p>
                ) : null}
              </>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">No primary contact linked.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title="Archive this lead?"
        description="The lead will be hidden from active lists. Historical company and contact records remain intact."
        confirmLabel="Archive lead"
        destructive
        onConfirm={handleArchive}
      />
    </div>
  );
}
