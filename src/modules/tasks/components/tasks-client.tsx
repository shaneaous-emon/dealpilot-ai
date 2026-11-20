"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  completeTaskAction,
  createTaskAction,
  rescheduleTaskAction,
} from "@/modules/tasks/actions";
import { TASK_TYPES } from "@/modules/tasks/schemas";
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
import { EmptyState } from "@/components/shared/empty-state";

export interface TaskRowItem {
  id: string;
  title: string;
  type: string;
  priority: string;
  status: string;
  dueAtIso: string;
  dueAtLabel: string;
  isOverdue: boolean;
  assigneeName: string;
}

export function TasksClient({
  tasks,
  leads,
  deals,
  activeView,
  canWrite,
  canSeeTeam,
  defaultDueLocal,
}: {
  tasks: TaskRowItem[];
  leads: { id: string; label: string }[];
  deals: { id: string; label: string }[];
  activeView: string;
  canWrite: boolean;
  canSeeTeam: boolean;
  defaultDueLocal: string;
}) {
  const router = useRouter();
  const [newOpen, setNewOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [type, setType] = React.useState<string>("follow_up");
  const [priority, setPriority] = React.useState<"high" | "medium" | "low">("medium");
  const [dueAt, setDueAt] = React.useState(defaultDueLocal);
  const [relatedChoice, setRelatedChoice] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  const [completeTarget, setCompleteTarget] = React.useState<TaskRowItem | null>(null);
  const [outcomeNote, setOutcomeNote] = React.useState("");
  const [scheduleNext, setScheduleNext] = React.useState(true);
  const [nextTitle, setNextTitle] = React.useState("");
  const [nextDueAt, setNextDueAt] = React.useState(defaultDueLocal);
  const [completing, setCompleting] = React.useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    let relatedEntityType: "lead" | "deal" | null = null;
    let relatedEntityId: string | null = null;
    if (relatedChoice.startsWith("lead:")) {
      relatedEntityType = "lead";
      relatedEntityId = relatedChoice.slice(5);
    } else if (relatedChoice.startsWith("deal:")) {
      relatedEntityType = "deal";
      relatedEntityId = relatedChoice.slice(5);
    }

    const res = await createTaskAction({
      title,
      type: type as (typeof TASK_TYPES)[number],
      priority,
      dueAt: new Date(dueAt).toISOString(),
      relatedEntityType,
      relatedEntityId,
    });
    setCreating(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Task created");
    setTitle("");
    setNewOpen(false);
    router.refresh();
  }

  async function handleCompleteSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!completeTarget) return;
    setCompleting(true);
    const res = await completeTaskAction({
      taskId: completeTarget.id,
      outcomeNote: outcomeNote || null,
      nextFollowUpTitle: scheduleNext ? nextTitle || `Follow up: ${completeTarget.title}` : null,
      nextFollowUpDueAt: scheduleNext && nextDueAt ? new Date(nextDueAt).toISOString() : null,
    });
    setCompleting(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success(
      res.data.nextTaskId ? "Task completed & next follow-up scheduled" : "Task completed",
    );
    setCompleteTarget(null);
    setOutcomeNote("");
    setNextTitle("");
    router.refresh();
  }

  async function handleQuickReschedule(task: TaskRowItem, days: number) {
    const next = new Date(new Date(task.dueAtIso).getTime() + days * 24 * 60 * 60 * 1000);
    const res = await rescheduleTaskAction({
      taskId: task.id,
      dueAt: next.toISOString(),
    });
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success(`Rescheduled +${days} day(s)`);
    router.refresh();
  }

  const tabs = [
    { key: "my", label: "My Tasks" },
    { key: "overdue", label: "Overdue" },
    ...(canSeeTeam ? [{ key: "team", label: "Team Tasks" }] : []),
    { key: "completed", label: "Completed" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => (
            <Button
              key={tab.key}
              variant={activeView === tab.key ? "default" : "outline"}
              size="sm"
              onClick={() => router.push(`/tasks?view=${tab.key}`)}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        {canWrite ? (
          <Dialog open={newOpen} onOpenChange={setNewOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                New Task
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Follow-up / Task</DialogTitle>
                <DialogDescription>
                  Linked lead or deal follow-up dates sync automatically.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="tk-title">Title *</Label>
                  <Input
                    id="tk-title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Call Tariq about website scope"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="tk-type">Type</Label>
                    <Select id="tk-type" value={type} onChange={(e) => setType(e.target.value)}>
                      <option value="follow_up">Follow-up</option>
                      <option value="call">Phone Call</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="email">Email</option>
                      <option value="meeting">Meeting</option>
                      <option value="proposal_prep">Proposal Prep</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tk-prio">Priority</Label>
                    <Select
                      id="tk-prio"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as "high" | "medium" | "low")}
                    >
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="tk-due">Due date &amp; time *</Label>
                  <Input
                    id="tk-due"
                    type="datetime-local"
                    required
                    value={dueAt}
                    onChange={(e) => setDueAt(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="tk-rel">Related Lead / Deal</Label>
                  <Select
                    id="tk-rel"
                    value={relatedChoice}
                    onChange={(e) => setRelatedChoice(e.target.value)}
                  >
                    <option value="">General task</option>
                    {leads.map((l) => (
                      <option key={l.id} value={`lead:${l.id}`}>
                        Lead: {l.label}
                      </option>
                    ))}
                    {deals.map((d) => (
                      <option key={d.id} value={`deal:${d.id}`}>
                        Deal: {d.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={creating}>
                    {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Task"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5" />}
          title="No tasks in this view"
          description="Schedule a follow-up task so no prospect slips through the cracks."
        />
      ) : (
        <div className="space-y-2.5">
          {tasks.map((task) => (
            <Card key={task.id} className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{task.title}</span>
                    <StatusChip
                      label={task.priority}
                      tone={
                        task.priority === "high"
                          ? "danger"
                          : task.priority === "medium"
                            ? "warning"
                            : "neutral"
                      }
                    />
                    <StatusChip label={task.type.replace(/_/g, " ")} tone="info" />
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Due:{" "}
                    <span className={task.isOverdue ? "font-semibold text-[var(--danger)]" : ""}>
                      {task.dueAtLabel}
                    </span>{" "}
                    · Assignee: {task.assigneeName}
                  </p>
                </div>

                {canWrite && task.status !== "completed" ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleQuickReschedule(task, 1)}
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      +1d
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleQuickReschedule(task, 3)}
                    >
                      +3d
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        setCompleteTarget(task);
                        setNextTitle(`Follow up: ${task.title}`);
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Complete
                    </Button>
                  </div>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Complete & Create Next Follow-up Modal */}
      <Dialog
        open={Boolean(completeTarget)}
        onOpenChange={(open) => {
          if (!open) setCompleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete Task</DialogTitle>
            <DialogDescription>
              Log the outcome and optionally schedule the next follow-up in one step.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCompleteSubmit} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="comp-note">Outcome note</Label>
              <Input
                id="comp-note"
                value={outcomeNote}
                onChange={(e) => setOutcomeNote(e.target.value)}
                placeholder="What happened?"
              />
            </div>

            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={scheduleNext}
                onChange={(e) => setScheduleNext(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              Complete &amp; create next follow-up
            </label>

            {scheduleNext ? (
              <div className="grid gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                <div className="space-y-1">
                  <Label htmlFor="next-title">Next follow-up title</Label>
                  <Input
                    id="next-title"
                    value={nextTitle}
                    onChange={(e) => setNextTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="next-due">Next due date &amp; time</Label>
                  <Input
                    id="next-due"
                    type="datetime-local"
                    required={scheduleNext}
                    value={nextDueAt}
                    onChange={(e) => setNextDueAt(e.target.value)}
                  />
                </div>
              </div>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCompleteTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={completing}>
                {completing ? <Loader2 className="h-4 w-4 animate-spin" /> : "Complete Task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
