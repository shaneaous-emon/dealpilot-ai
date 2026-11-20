"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Calendar, CheckCircle2, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { completeMeetingAction, createMeetingAction } from "@/modules/meetings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { StatusChip } from "@/components/shared/status-chip";
import { EmptyState } from "@/components/shared/empty-state";

export interface MeetingItem {
  id: string;
  title: string;
  startsAtLabel: string;
  locationOrLink: string | null;
  status: string;
  agenda: string | null;
  outcome: string | null;
  organizerName: string;
}

export function MeetingsClient({
  meetings,
  canWrite,
  defaultStartLocal,
  defaultEndLocal,
}: {
  meetings: MeetingItem[];
  canWrite: boolean;
  defaultStartLocal: string;
  defaultEndLocal: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [startsAt, setStartsAt] = React.useState(defaultStartLocal);
  const [endsAt, setEndsAt] = React.useState(defaultEndLocal);
  const [locationOrLink, setLocationOrLink] = React.useState("");
  const [agenda, setAgenda] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const [completeTarget, setCompleteTarget] = React.useState<MeetingItem | null>(null);
  const [outcome, setOutcome] = React.useState("");
  const [actionItemTitle, setActionItemTitle] = React.useState("");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await createMeetingAction({
      title,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
      locationOrLink: locationOrLink || null,
      agenda: agenda || null,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Meeting scheduled");
    setTitle("");
    setLocationOrLink("");
    setAgenda("");
    setOpen(false);
    router.refresh();
  }

  async function handleComplete(e: React.FormEvent) {
    e.preventDefault();
    if (!completeTarget) return;
    setSaving(true);
    const res = await completeMeetingAction({
      meetingId: completeTarget.id,
      outcome,
      actionItemTitle: actionItemTitle || null,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Meeting completed & outcome saved");
    setCompleteTarget(null);
    setOutcome("");
    setActionItemTitle("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {canWrite ? (
        <div className="flex justify-end">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Schedule Meeting
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Schedule Client Meeting</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="m-title">Title *</Label>
                  <Input
                    id="m-title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Discovery call with client"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="m-start">Starts *</Label>
                    <Input
                      id="m-start"
                      type="datetime-local"
                      required
                      value={startsAt}
                      onChange={(e) => setStartsAt(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="m-end">Ends *</Label>
                    <Input
                      id="m-end"
                      type="datetime-local"
                      required
                      value={endsAt}
                      onChange={(e) => setEndsAt(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="m-loc">Location / Google Meet link</Label>
                  <Input
                    id="m-loc"
                    value={locationOrLink}
                    onChange={(e) => setLocationOrLink(e.target.value)}
                    placeholder="Banani office or https://meet.google.com/..."
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="m-ag">Agenda</Label>
                  <Input
                    id="m-ag"
                    value={agenda}
                    onChange={(e) => setAgenda(e.target.value)}
                  />
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={saving}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Schedule"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      ) : null}

      {meetings.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-5 w-5" />}
          title="No meetings scheduled"
          description="Schedule discovery calls, demos and proposal walkthroughs."
        />
      ) : (
        <div className="space-y-3">
          {meetings.map((m) => (
            <Card key={m.id} className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{m.title}</span>
                    <StatusChip
                      label={m.status}
                      tone={m.status === "completed" ? "success" : "info"}
                    />
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {m.startsAtLabel} · Organizer: {m.organizerName}
                    {m.locationOrLink ? ` · ${m.locationOrLink}` : ""}
                  </p>
                  {m.outcome ? (
                    <p className="text-xs text-[var(--text-primary)]">Outcome: {m.outcome}</p>
                  ) : null}
                </div>

                {canWrite && m.status === "scheduled" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCompleteTarget(m)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Log Outcome
                  </Button>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(completeTarget)}
        onOpenChange={(o) => {
          if (!o) setCompleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Meeting Outcome</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleComplete} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="mo-out">Summary &amp; decisions *</Label>
              <textarea
                id="mo-out"
                required
                rows={3}
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                className="w-full rounded-[8px] border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="mo-act">Next action task (optional)</Label>
              <Input
                id="mo-act"
                value={actionItemTitle}
                onChange={(e) => setActionItemTitle(e.target.value)}
                placeholder="e.g. Send revised proposal by Thursday"
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Outcome"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
