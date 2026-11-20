"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Lock, Save } from "lucide-react";
import { toast } from "sonner";
import {
  updateDealAction,
  updateDealStageAction,
  upsertDealCommercialsAction,
} from "@/modules/sales/actions";
import { LOSS_REASONS } from "@/modules/sales/schemas";
import { formatBDT } from "@/lib/format/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/shared/status-chip";

export function DealDetailClient({
  deal,
  stages,
  commercials,
  canWrite,
  canMoveStage,
  canViewCommercials,
  canCreateProposal,
}: {
  deal: {
    id: string;
    name: string;
    amount: string;
    currency: string;
    probability: number;
    stageId: string;
    status: string;
    expectedCloseDate: string | null;
    nextAction: string | null;
    version: number;
    requirements: {
      problem?: string;
      scope?: string;
      technical?: string;
      budget?: string;
      timeline?: string;
      decisionCriteria?: string;
    };
    company: { id: string; name: string };
    proposals: {
      id: string;
      proposalNumber: string;
      title: string;
      version: number;
      status: string;
      totalAmount: string;
    }[];
    stageHistory: {
      id: string;
      fromName: string | null;
      toName: string;
      changedByName: string;
      changedAtLabel: string;
    }[];
  };
  stages: { id: string; name: string; isWon: boolean; isLost: boolean }[];
  commercials: {
    approvedAmount: string | null;
    discount: string | null;
    internalCost: string | null;
    marginNote: string | null;
  } | null;
  canWrite: boolean;
  canMoveStage: boolean;
  canViewCommercials: boolean;
  canCreateProposal: boolean;
}) {
  const router = useRouter();
  const [name, setName] = React.useState(deal.name);
  const [amount, setAmount] = React.useState(deal.amount);
  const [probability, setProbability] = React.useState(String(deal.probability));
  const [expectedCloseDate, setExpectedCloseDate] = React.useState(
    deal.expectedCloseDate ? deal.expectedCloseDate.slice(0, 10) : "",
  );
  const [nextAction, setNextAction] = React.useState(deal.nextAction ?? "");
  const [problem, setProblem] = React.useState(deal.requirements.problem ?? "");
  const [scope, setScope] = React.useState(deal.requirements.scope ?? "");
  const [technical, setTechnical] = React.useState(deal.requirements.technical ?? "");
  const [saving, setSaving] = React.useState(false);

  const [selectedStageId, setSelectedStageId] = React.useState(deal.stageId);
  const [finalAmount, setFinalAmount] = React.useState(deal.amount);
  const [lossReason, setLossReason] = React.useState<string>(LOSS_REASONS[0]);
  const [moving, setMoving] = React.useState(false);

  const [approvedAmount, setApprovedAmount] = React.useState(commercials?.approvedAmount ?? "");
  const [discount, setDiscount] = React.useState(commercials?.discount ?? "");
  const [internalCost, setInternalCost] = React.useState(commercials?.internalCost ?? "");
  const [marginNote, setMarginNote] = React.useState(commercials?.marginNote ?? "");
  const [savingComm, setSavingComm] = React.useState(false);

  const selectedStageObj = stages.find((s) => s.id === selectedStageId);

  async function handleSaveDeal(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updateDealAction(deal.id, {
      name,
      amount: Number(amount),
      probability: Number(probability),
      expectedCloseDate: expectedCloseDate ? new Date(expectedCloseDate).toISOString() : null,
      nextAction: nextAction || null,
      expectedVersion: deal.version,
      requirements: { problem, scope, technical },
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Deal updated");
    router.refresh();
  }

  async function handleStageChange() {
    if (selectedStageId === deal.stageId) return;
    setMoving(true);
    const res = await updateDealStageAction({
      dealId: deal.id,
      toStageId: selectedStageId,
      finalAmount: selectedStageObj?.isWon ? Number(finalAmount) : undefined,
      lossReason: selectedStageObj?.isLost ? lossReason : undefined,
    });
    setMoving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Deal stage updated");
    router.refresh();
  }

  async function handleSaveCommercials(e: React.FormEvent) {
    e.preventDefault();
    setSavingComm(true);
    const res = await upsertDealCommercialsAction({
      dealId: deal.id,
      approvedAmount: approvedAmount ? Number(approvedAmount) : null,
      discount: discount ? Number(discount) : null,
      internalCost: internalCost ? Number(internalCost) : null,
      marginNote: marginNote || null,
    });
    setSavingComm(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Commercials updated");
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <form onSubmit={handleSaveDeal} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Deal &amp; Requirements</CardTitle>
              <CardDescription>Commercial value, scope and next action.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="d-name">Deal name</Label>
                <Input
                  id="d-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!canWrite}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="d-amt">Amount ({deal.currency})</Label>
                <Input
                  id="d-amt"
                  type="number"
                  min={0}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={!canWrite}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="d-prob">Probability (%)</Label>
                <Input
                  id="d-prob"
                  type="number"
                  min={0}
                  max={100}
                  value={probability}
                  onChange={(e) => setProbability(e.target.value)}
                  disabled={!canWrite}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="d-close">Expected close date</Label>
                <Input
                  id="d-close"
                  type="date"
                  value={expectedCloseDate}
                  onChange={(e) => setExpectedCloseDate(e.target.value)}
                  disabled={!canWrite}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="d-next">Next action</Label>
                <Input
                  id="d-next"
                  value={nextAction}
                  onChange={(e) => setNextAction(e.target.value)}
                  disabled={!canWrite}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="d-prob-stmt">Business problem</Label>
                <textarea
                  id="d-prob-stmt"
                  rows={2}
                  value={problem}
                  onChange={(e) => setProblem(e.target.value)}
                  disabled={!canWrite}
                  className="w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="d-scope">Scope &amp; deliverables</Label>
                <textarea
                  id="d-scope"
                  rows={2}
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  disabled={!canWrite}
                  className="w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="d-tech">Technical notes</Label>
                <textarea
                  id="d-tech"
                  rows={2}
                  value={technical}
                  onChange={(e) => setTechnical(e.target.value)}
                  disabled={!canWrite}
                  className="w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm"
                />
              </div>
            </CardContent>
          </Card>

          {canWrite ? (
            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save deal
              </Button>
            </div>
          ) : null}
        </form>

        {/* Restricted Commercials */}
        {canViewCommercials ? (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[var(--text-secondary)]" />
                <CardTitle>Internal Commercials (Restricted)</CardTitle>
              </div>
              <CardDescription>Visible only to authorized Managers and Owners.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveCommercials} className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="c-app">Approved amount</Label>
                  <Input
                    id="c-app"
                    type="number"
                    value={approvedAmount}
                    onChange={(e) => setApprovedAmount(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="c-disc">Discount</Label>
                  <Input
                    id="c-disc"
                    type="number"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="c-cost">Internal cost</Label>
                  <Input
                    id="c-cost"
                    type="number"
                    value={internalCost}
                    onChange={(e) => setInternalCost(e.target.value)}
                  />
                </div>
                <div className="space-y-1 sm:col-span-3">
                  <Label htmlFor="c-note">Margin note</Label>
                  <Input
                    id="c-note"
                    value={marginNote}
                    onChange={(e) => setMarginNote(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end">
                  <Button type="submit" size="sm" variant="outline" disabled={savingComm}>
                    {savingComm ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save commercials"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : null}
      </div>

      {/* Right Column: Stage, Proposals, History */}
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Pipeline Stage</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Select
              aria-label="Deal stage"
              value={selectedStageId}
              onChange={(e) => setSelectedStageId(e.target.value)}
              disabled={!canMoveStage}
            >
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>

            {selectedStageObj?.isWon && selectedStageId !== deal.stageId ? (
              <div className="space-y-1">
                <Label htmlFor="ds-final">Final won amount</Label>
                <Input
                  id="ds-final"
                  type="number"
                  value={finalAmount}
                  onChange={(e) => setFinalAmount(e.target.value)}
                />
              </div>
            ) : null}

            {selectedStageObj?.isLost && selectedStageId !== deal.stageId ? (
              <div className="space-y-1">
                <Label htmlFor="ds-loss">Loss reason</Label>
                <Select
                  id="ds-loss"
                  value={lossReason}
                  onChange={(e) => setLossReason(e.target.value)}
                >
                  {LOSS_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}

            {canMoveStage && selectedStageId !== deal.stageId ? (
              <Button className="w-full" size="sm" disabled={moving} onClick={handleStageChange}>
                {moving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update Stage"}
              </Button>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Proposals ({deal.proposals.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {deal.proposals.map((p) => (
              <Link
                key={p.id}
                href={`/proposals/${p.id}`}
                className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-2 hover:bg-[var(--surface-subtle)]"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.proposalNumber} (v{p.version})</p>
                  <p className="text-xs text-[var(--text-secondary)]">{formatBDT(p.totalAmount)}</p>
                </div>
                <StatusChip label={p.status} tone="info" />
              </Link>
            ))}
            {canCreateProposal ? (
              <Link href={`/proposals?dealId=${deal.id}`} className="block pt-1">
                <Button variant="outline" size="sm" className="w-full">
                  <FileText className="h-4 w-4" />
                  Create Proposal
                </Button>
              </Link>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Stage History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {deal.stageHistory.map((h) => (
              <div key={h.id} className="border-b border-[var(--border)] pb-2 last:border-0">
                <p className="font-medium">
                  {h.fromName ? `${h.fromName} → ` : ""}
                  {h.toName}
                </p>
                <p className="text-[var(--text-secondary)]">
                  {h.changedByName} · {h.changedAtLabel}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
