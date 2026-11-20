"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { AlertCircle, Info, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { createDealAction, updateDealStageAction } from "@/modules/sales/actions";
import { LOSS_REASONS } from "@/modules/sales/schemas";
import { formatBDTCompact } from "@/lib/format/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { StatusChip } from "@/components/shared/status-chip";

export interface BoardDealCard {
  id: string;
  name: string;
  companyId: string;
  companyName: string;
  ownerId: string;
  ownerName: string;
  stageId: string;
  amount: string;
  currency: string;
  probability: number;
  status: string;
  expectedCloseDate: string | null;
  nextAction: string | null;
  isStale: boolean;
}

export interface BoardColumn {
  id: string;
  name: string;
  sortOrder: number;
  probabilityDefault: number;
  isWon: boolean;
  isLost: boolean;
  count: number;
  totalAmount: string;
  weightedAmount: string;
  deals: BoardDealCard[];
}

function DraggableDealCard({
  deal,
  stages,
  canMove,
  onMoveSelect,
}: {
  deal: BoardDealCard;
  stages: BoardColumn[];
  canMove: boolean;
  onMoveSelect: (deal: BoardDealCard, toStageId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: deal.id,
    disabled: !canMove,
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3 text-sm transition-shadow ${
        isDragging ? "z-50 opacity-80 shadow-md" : "hover:border-[var(--border-strong)]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1" {...(canMove ? { ...listeners, ...attributes } : {})}>
          <Link
            href={`/deals/${deal.id}`}
            className="line-clamp-2 font-semibold text-[var(--text-primary)] hover:underline"
          >
            {deal.name}
          </Link>
          <p className="truncate text-xs text-[var(--text-secondary)]">{deal.companyName}</p>
        </div>
        {deal.isStale ? <StatusChip label="Stale" tone="warning" /> : null}
      </div>

      <div className="mt-2.5 flex items-center justify-between text-xs">
        <span className="font-semibold text-[var(--text-primary)]">
          {formatBDTCompact(deal.amount)}
        </span>
        <span className="text-[var(--text-secondary)]">{deal.probability}%</span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
        <span className="truncate">{deal.ownerName}</span>
        {canMove ? (
          <select
            aria-label={`Move ${deal.name} stage`}
            value={deal.stageId}
            onChange={(e) => onMoveSelect(deal, e.target.value)}
            className="max-w-[115px] rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[11px]"
          >
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        ) : null}
      </div>
    </div>
  );
}

function DroppableStageColumn({
  column,
  children,
}: {
  column: BoardColumn;
  children: React.ReactNode;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: column.id });
  return (
    <div
      ref={setNodeRef}
      className={`flex min-w-[270px] flex-1 flex-col rounded-[12px] border p-3 transition-colors ${
        isOver
          ? "border-[var(--primary)] bg-[var(--surface)]"
          : "border-[var(--border)] bg-[var(--surface-sunken)]/70"
      }`}
    >
      <div className="mb-3 space-y-1 border-b border-[var(--border)] pb-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-xs font-semibold tracking-wide uppercase">
            {column.name}
          </h3>
          <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-xs font-medium">
            {column.count}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
          <span>Total: {formatBDTCompact(column.totalAmount)}</span>
          {!column.isWon && !column.isLost ? (
            <span>Wtd: {formatBDTCompact(column.weightedAmount)}</span>
          ) : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2.5">{children}</div>
    </div>
  );
}

export function PipelineBoard({
  initialColumns,
  companies,
  canWrite,
  canMove,
}: {
  initialColumns: BoardColumn[];
  companies: { id: string; name: string }[];
  canWrite: boolean;
  canMove: boolean;
}) {
  const router = useRouter();
  const [optimisticMove, setOptimisticMove] = React.useState<{
    dealId: string;
    fromStageId: string;
    toStageId: string;
  } | null>(null);
  const [newOpen, setNewOpen] = React.useState(false);
  const [dealName, setDealName] = React.useState("");
  const [companyId, setCompanyId] = React.useState(companies[0]?.id ?? "");
  const [amount, setAmount] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  const [closeModal, setCloseModal] = React.useState<{
    deal: BoardDealCard;
    toStage: BoardColumn;
  } | null>(null);
  const [finalAmount, setFinalAmount] = React.useState("");
  const [lossReason, setLossReason] = React.useState<string>(LOSS_REASONS[0]);
  const [lossNote, setLossNote] = React.useState("");
  const [moving, setMoving] = React.useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const columns = React.useMemo(() => {
    if (!optimisticMove) return initialColumns;
    const movingDeal = initialColumns
      .flatMap((c) => c.deals)
      .find((d) => d.id === optimisticMove.dealId);
    if (!movingDeal || movingDeal.stageId === optimisticMove.toStageId) {
      return initialColumns;
    }
    return initialColumns.map((col) => {
      if (col.id === optimisticMove.fromStageId) {
        return {
          ...col,
          count: Math.max(0, col.count - 1),
          deals: col.deals.filter((d) => d.id !== movingDeal.id),
        };
      }
      if (col.id === optimisticMove.toStageId) {
        const moved: BoardDealCard = {
          ...movingDeal,
          stageId: col.id,
          probability: col.probabilityDefault,
          status: col.isWon ? "won" : col.isLost ? "lost" : "open",
        };
        return {
          ...col,
          count: col.count + 1,
          deals: [moved, ...col.deals],
        };
      }
      return col;
    });
  }, [initialColumns, optimisticMove]);

  async function commitMove(
    deal: BoardDealCard,
    toStage: BoardColumn,
    extra?: { finalAmount?: number; lossReason?: string },
  ) {
    setOptimisticMove({
      dealId: deal.id,
      fromStageId: deal.stageId,
      toStageId: toStage.id,
    });

    const res = await updateDealStageAction({
      dealId: deal.id,
      toStageId: toStage.id,
      finalAmount: extra?.finalAmount,
      lossReason: extra?.lossReason,
    });

    if (!res.ok) {
      setOptimisticMove(null); // Rollback on error
      toast.error(res.error.message);
      return;
    }

    toast.success(`Moved "${deal.name}" to ${toStage.name}`);
    router.refresh();
    setOptimisticMove(null);
  }

  function initiateMove(deal: BoardDealCard, toStageId: string) {
    if (deal.stageId === toStageId) return;
    const toStage = columns.find((c) => c.id === toStageId);
    if (!toStage) return;
    if (toStage.isWon || toStage.isLost) {
      setFinalAmount(deal.amount);
      setCloseModal({ deal, toStage });
      return;
    }
    void commitMove(deal, toStage);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const dealId = String(active.id);
    const toStageId = String(over.id);
    const deal = columns.flatMap((c) => c.deals).find((d) => d.id === dealId);
    if (!deal) return;
    initiateMove(deal, toStageId);
  }

  async function handleCloseConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!closeModal) return;
    setMoving(true);
    await commitMove(closeModal.deal, closeModal.toStage, {
      finalAmount: closeModal.toStage.isWon ? Number(finalAmount) : undefined,
      lossReason: closeModal.toStage.isLost
        ? lossNote
          ? `${lossReason}: ${lossNote}`
          : lossReason
        : undefined,
    });
    setMoving(false);
    setCloseModal(null);
  }

  async function handleCreateDeal(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    const res = await createDealAction({
      name: dealName,
      companyId,
      amount: amount ? Number(amount) : 0,
    });
    setCreating(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Deal created");
    setDealName("");
    setAmount("");
    setNewOpen(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]"
          title="Weighted Pipeline = Σ(Deal Amount × Stage Probability%) across open deals only"
        >
          <Info className="h-3.5 w-3.5" />
          <span>Weighted Pipeline = Σ(Amount × Probability%) on open deals</span>
        </div>

        {canWrite ? (
          <Dialog open={newOpen} onOpenChange={setNewOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                New Deal
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Deal</DialogTitle>
                <DialogDescription>Add a qualified opportunity directly to the pipeline.</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateDeal} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="deal-name">Deal name *</Label>
                  <Input
                    id="deal-name"
                    required
                    value={dealName}
                    onChange={(e) => setDealName(e.target.value)}
                    placeholder="e.g. Corporate Website Redesign"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="deal-co">Company *</Label>
                  <Select
                    id="deal-co"
                    required
                    value={companyId}
                    onChange={(e) => setCompanyId(e.target.value)}
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="deal-amt">Amount (BDT)</Label>
                  <Input
                    id="deal-amt"
                    type="number"
                    min={0}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="450000"
                  />
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={creating || !companyId}>
                    {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Deal"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>

      {/* Kanban Board (Desktop / Horizontal scroll) */}
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-4">
          {columns.map((col) => (
            <DroppableStageColumn key={col.id} column={col}>
              {col.deals.length === 0 ? (
                <Card className="border-dashed p-4 text-center text-xs text-[var(--text-muted)]">
                  No deals
                </Card>
              ) : (
                col.deals.map((deal) => (
                  <DraggableDealCard
                    key={deal.id}
                    deal={deal}
                    stages={columns}
                    canMove={canMove}
                    onMoveSelect={initiateMove}
                  />
                ))
              )}
            </DroppableStageColumn>
          ))}
        </div>
      </DndContext>

      {/* Won / Lost Close-out Modal */}
      <Dialog
        open={Boolean(closeModal)}
        onOpenChange={(open) => {
          if (!open) setCloseModal(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {closeModal?.toStage.isWon ? "Mark Deal Won" : "Mark Deal Lost"}
            </DialogTitle>
            <DialogDescription>
              {closeModal?.toStage.isWon
                ? "Confirm the final agreed deal value before closing as Won."
                : "Select a loss reason to improve pipeline insights."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCloseConfirm} className="space-y-4">
            {closeModal?.toStage.isWon ? (
              <div className="space-y-1.5">
                <Label htmlFor="won-final-amt">Final won amount (BDT) *</Label>
                <Input
                  id="won-final-amt"
                  type="number"
                  required
                  min={0}
                  value={finalAmount}
                  onChange={(e) => setFinalAmount(e.target.value)}
                />
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="loss-reason">Loss reason *</Label>
                  <Select
                    id="loss-reason"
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
                <div className="space-y-1.5">
                  <Label htmlFor="loss-note">Details (optional)</Label>
                  <Input
                    id="loss-note"
                    value={lossNote}
                    onChange={(e) => setLossNote(e.target.value)}
                    placeholder="Additional context…"
                  />
                </div>
              </>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCloseModal(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={moving}>
                {moving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {companies.length === 0 && canWrite ? (
        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <AlertCircle className="h-4 w-4" />
          <span>Add a company first or convert a lead to create deals.</span>
        </div>
      ) : null}
    </div>
  );
}
