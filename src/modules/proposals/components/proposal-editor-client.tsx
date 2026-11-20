"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  decideProposalApprovalAction,
  generateProposalSectionAction,
  markProposalSentAction,
  submitProposalAction,
  updateProposalAction,
} from "@/modules/proposals/actions";
import { formatBDT } from "@/lib/format/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/shared/status-chip";

export interface ProposalDetailProps {
  proposal: {
    id: string;
    proposalNumber: string;
    title: string;
    version: number;
    status: string;
    discount: string;
    vatPercent: string;
    sections: { key: string; title: string; content: string }[];
    lineItems: {
      itemType: "page" | "feature" | "module" | "service";
      title: string;
      description: string;
      quantity: number;
      unitPrice: number;
    }[];
    milestones: { label: string; percent: number }[];
  };
  canWrite: boolean;
  canEditPricing: boolean;
  canApprove: boolean;
  canUseAi: boolean;
}

export function ProposalEditorClient({
  proposal,
  canWrite,
  canEditPricing,
  canApprove,
  canUseAi,
}: ProposalDetailProps) {
  const router = useRouter();
  const [title, setTitle] = React.useState(proposal.title);
  const [sections, setSections] = React.useState(proposal.sections);
  const [lineItems, setLineItems] = React.useState(proposal.lineItems);
  const [discount, setDiscount] = React.useState(proposal.discount);
  const [vatPercent, setVatPercent] = React.useState(proposal.vatPercent);
  const [milestones, setMilestones] = React.useState(proposal.milestones);
  const [saving, setSaving] = React.useState(false);
  const [aiBusyKey, setAiBusyKey] = React.useState<string | null>(null);

  const subtotal = React.useMemo(
    () => lineItems.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0),
    [lineItems],
  );
  const discountNum = Math.max(0, Number(discount) || 0);
  const vatPctNum = Math.min(100, Math.max(0, Number(vatPercent) || 0));
  const afterDiscount = Math.max(0, subtotal - discountNum);
  const vatAmount = (afterDiscount * vatPctNum) / 100;
  const totalAmount = afterDiscount + vatAmount;
  const milestoneSum = milestones.reduce((s, m) => s + Number(m.percent || 0), 0);

  async function handleSave() {
    setSaving(true);
    const res = await updateProposalAction({
      proposalId: proposal.id,
      title,
      sections,
      ...(canEditPricing
        ? {
            lineItems,
            discount: discountNum,
            vatPercent: vatPctNum,
            milestones,
          }
        : {}),
    });
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }

    if (res.data.createdNewVersion) {
      toast.success(`Saved as new draft version v${res.data.version} (requires re-approval)`);
      router.push(`/proposals/${res.data.id}`);
    } else {
      toast.success("Proposal saved");
      router.refresh();
    }
  }

  async function handleAiDraftSection(sectionKey: string) {
    setAiBusyKey(sectionKey);
    const res = await generateProposalSectionAction(proposal.id, sectionKey);
    setAiBusyKey(null);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    setSections((prev) =>
      prev.map((s) =>
        s.key === sectionKey ? { ...s, content: res.data.data.narrative } : s,
      ),
    );
    toast.success("AI draft inserted (no prices invented — review before saving)");
  }

  async function handleSubmitApproval() {
    const res = await submitProposalAction(proposal.id);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Submitted for approval");
    router.refresh();
  }

  async function handleDecision(decision: "approved" | "rejected") {
    const res = await decideProposalApprovalAction({
      proposalId: proposal.id,
      decision,
    });
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success(`Proposal ${decision}`);
    router.refresh();
  }

  async function handleMarkSent() {
    const res = await markProposalSentAction(proposal.id);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Marked as Sent & +3d follow-up task created");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Workflow Action Bar */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <StatusChip label={`v${proposal.version}`} tone="neutral" />
            <StatusChip
              label={proposal.status.replace("_", " ").toUpperCase()}
              tone={
                proposal.status === "approved" || proposal.status === "sent"
                  ? "success"
                  : proposal.status === "rejected"
                    ? "danger"
                    : "warning"
              }
            />
            {!["approved", "sent", "accepted"].includes(proposal.status) ? (
              <span className="text-xs text-[var(--text-secondary)]">
                PDF carries DRAFT watermark until approved
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canWrite ? (
              <Button size="sm" variant="outline" onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save
              </Button>
            ) : null}

            {canWrite && (proposal.status === "draft" || proposal.status === "rejected") ? (
              <Button size="sm" variant="outline" onClick={handleSubmitApproval}>
                Submit for Approval
              </Button>
            ) : null}

            {canApprove && (proposal.status === "in_review" || proposal.status === "draft") ? (
              <>
                <Button size="sm" onClick={() => handleDecision("approved")}>
                  <CheckCircle2 className="h-4 w-4" />
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleDecision("rejected")}
                >
                  <XCircle className="h-4 w-4" />
                  Reject
                </Button>
              </>
            ) : null}

            {canWrite && proposal.status === "approved" ? (
              <Button size="sm" onClick={handleMarkSent}>
                <Send className="h-4 w-4" />
                Mark as Sent
              </Button>
            ) : null}

            <a href={`/api/v1/proposals/${proposal.id}/pdf`} target="_blank" rel="noreferrer">
              <Button size="sm" variant="outline">
                <Download className="h-4 w-4" />
                Export PDF
              </Button>
            </a>
          </div>
        </div>
      </Card>

      {/* Title & Sections */}
      <Card>
        <CardHeader>
          <CardTitle>Proposal Narrative Sections</CardTitle>
          <CardDescription>
            AI assists with prose only — commercial pricing is strictly deterministic.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="prp-edit-title">Proposal Title</Label>
            <Input
              id="prp-edit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={!canWrite}
            />
          </div>

          {sections.map((sec, idx) => (
            <div
              key={sec.key}
              className="space-y-2 rounded-[10px] border border-[var(--border)] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold">{sec.title}</h4>
                {canWrite && canUseAi ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={aiBusyKey === sec.key}
                    onClick={() => handleAiDraftSection(sec.key)}
                  >
                    {aiBusyKey === sec.key ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    AI Draft
                  </Button>
                ) : null}
              </div>
              <textarea
                rows={4}
                value={sec.content}
                disabled={!canWrite}
                onChange={(e) =>
                  setSections((prev) =>
                    prev.map((row, i) =>
                      i === idx ? { ...row, content: e.target.value } : row,
                    ),
                  )
                }
                className="w-full rounded-[8px] border border-[var(--border-strong)] p-2.5 text-sm"
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Line-Item Pricing */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Investment &amp; Line-Item Pricing</CardTitle>
              <CardDescription>
                Break down by page, feature, module, or service.
              </CardDescription>
            </div>
            {canEditPricing ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setLineItems((prev) => [
                    ...prev,
                    {
                      itemType: "feature",
                      title: "New deliverable",
                      description: "",
                      quantity: 1,
                      unitPrice: 0,
                    },
                  ])
                }
              >
                <Plus className="h-4 w-4" />
                Add Line Item
              </Button>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {lineItems.map((item, idx) => (
            <div
              key={idx}
              className="grid items-end gap-2 rounded-[8px] border border-[var(--border)] p-3 sm:grid-cols-12"
            >
              <div className="sm:col-span-2">
                <Label>Type</Label>
                <Select
                  disabled={!canEditPricing}
                  value={item.itemType}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((r, i) =>
                        i === idx
                          ? { ...r, itemType: e.target.value as typeof item.itemType }
                          : r,
                      ),
                    )
                  }
                >
                  <option value="page">Page</option>
                  <option value="feature">Feature</option>
                  <option value="module">Module</option>
                  <option value="service">Service</option>
                </Select>
              </div>
              <div className="sm:col-span-4">
                <Label>Title</Label>
                <Input
                  disabled={!canEditPricing}
                  value={item.title}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, title: e.target.value } : r)),
                    )
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Qty</Label>
                <Input
                  type="number"
                  min={0.1}
                  step="0.5"
                  disabled={!canEditPricing}
                  value={item.quantity}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((r, i) =>
                        i === idx ? { ...r, quantity: Number(e.target.value) } : r,
                      ),
                    )
                  }
                />
              </div>
              <div className="sm:col-span-3">
                <Label>Unit Price (BDT)</Label>
                <Input
                  type="number"
                  min={0}
                  disabled={!canEditPricing}
                  value={item.unitPrice}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((r, i) =>
                        i === idx ? { ...r, unitPrice: Number(e.target.value) } : r,
                      ),
                    )
                  }
                />
              </div>
              <div className="sm:col-span-1 flex justify-end">
                {canEditPricing ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setLineItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4 text-[var(--danger)]" />
                  </Button>
                ) : null}
              </div>
            </div>
          ))}

          <div className="grid gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="prp-disc">Discount (BDT)</Label>
              <Input
                id="prp-disc"
                type="number"
                min={0}
                disabled={!canEditPricing}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="prp-vat">VAT (%)</Label>
              <Input
                id="prp-vat"
                type="number"
                min={0}
                max={100}
                step="0.5"
                disabled={!canEditPricing}
                value={vatPercent}
                onChange={(e) => setVatPercent(e.target.value)}
              />
            </div>
            <div className="space-y-1 rounded-[8px] bg-[var(--surface-subtle)] p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Subtotal</span>
                <span>{formatBDT(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">VAT</span>
                <span>{formatBDT(vatAmount)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>Grand Total</span>
                <span>{formatBDT(totalAmount)}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment Milestones */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Payment Milestones (Must sum to 100%)</CardTitle>
              <CardDescription>
                Current sum: <strong>{milestoneSum}%</strong>
              </CardDescription>
            </div>
            {canEditPricing ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setMilestones((prev) => [...prev, { label: "Milestone", percent: 0 }])
                }
              >
                <Plus className="h-4 w-4" />
                Add Milestone
              </Button>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {milestones.map((m, idx) => (
            <div key={idx} className="grid items-center gap-2 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <Input
                  disabled={!canEditPricing}
                  value={m.label}
                  onChange={(e) =>
                    setMilestones((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)),
                    )
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  disabled={!canEditPricing}
                  value={m.percent}
                  onChange={(e) =>
                    setMilestones((prev) =>
                      prev.map((r, i) =>
                        i === idx ? { ...r, percent: Number(e.target.value) } : r,
                      ),
                    )
                  }
                />
              </div>
              <div className="sm:col-span-2 text-right text-sm font-medium">
                {formatBDT((totalAmount * (Number(m.percent) || 0)) / 100)}
              </div>
              <div className="sm:col-span-1 flex justify-end">
                {canEditPricing ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setMilestones((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove milestone"
                  >
                    <Trash2 className="h-4 w-4 text-[var(--danger)]" />
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
