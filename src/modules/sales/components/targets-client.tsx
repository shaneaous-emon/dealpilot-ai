"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { upsertSalesTargetAction } from "@/modules/sales/actions";
import { formatBDT } from "@/lib/format/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function TargetsClient({
  targets,
  members,
  canManage,
  defaultStart,
  defaultEnd,
}: {
  targets: {
    id: string;
    userName: string;
    periodType: string;
    periodLabel: string;
    targetAmount: string;
    targetMeetings: number;
    targetProposals: number;
  }[];
  members: { id: string; name: string }[];
  canManage: boolean;
  defaultStart: string;
  defaultEnd: string;
}) {
  const router = useRouter();
  const [userId, setUserId] = React.useState("");
  const [periodStart, setPeriodStart] = React.useState(defaultStart);
  const [periodEnd, setPeriodEnd] = React.useState(defaultEnd);
  const [targetAmount, setTargetAmount] = React.useState("1000000");
  const [targetMeetings, setTargetMeetings] = React.useState("10");
  const [targetProposals, setTargetProposals] = React.useState("5");
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await upsertSalesTargetAction({
      userId: userId || null,
      periodType: "month",
      periodStart,
      periodEnd,
      targetAmount: Number(targetAmount),
      targetMeetings: Number(targetMeetings),
      targetProposals: Number(targetProposals),
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Sales target saved");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Set Sales Target</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="t-user">Assignee</Label>
                <Select id="t-user" value={userId} onChange={(e) => setUserId(e.target.value)}>
                  <option value="">Entire Team</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-start">Period start</Label>
                <Input
                  id="t-start"
                  type="date"
                  required
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-end">Period end</Label>
                <Input
                  id="t-end"
                  type="date"
                  required
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-amt">Target revenue (BDT)</Label>
                <Input
                  id="t-amt"
                  type="number"
                  required
                  min={0}
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-mtg">Target meetings</Label>
                <Input
                  id="t-mtg"
                  type="number"
                  min={0}
                  value={targetMeetings}
                  onChange={(e) => setTargetMeetings(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-prop">Target proposals</Label>
                <Input
                  id="t-prop"
                  type="number"
                  min={0}
                  value={targetProposals}
                  onChange={(e) => setTargetProposals(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3 flex justify-end">
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Save Target
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Active Targets</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Owner</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Revenue Target</TableHead>
                <TableHead>Meetings</TableHead>
                <TableHead>Proposals</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {targets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-xs text-[var(--text-secondary)]">
                    No targets configured yet.
                  </TableCell>
                </TableRow>
              ) : (
                targets.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.userName}</TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {t.periodLabel}
                    </TableCell>
                    <TableCell className="font-semibold">{formatBDT(t.targetAmount)}</TableCell>
                    <TableCell className="text-xs">{t.targetMeetings}</TableCell>
                    <TableCell className="text-xs">{t.targetProposals}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
