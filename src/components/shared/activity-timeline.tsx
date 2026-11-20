"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { logActivityAction } from "@/modules/activities/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/shared/status-chip";

export interface TimelineItem {
  id: string;
  activityType: string;
  subject: string | null;
  body: string | null;
  direction: string | null;
  occurredAtLabel: string;
  actorName: string;
}

export function ActivityTimeline({
  entityType,
  entityId,
  companyId,
  items,
  canLog,
}: {
  entityType: "company" | "contact" | "lead" | "deal";
  entityId: string;
  companyId?: string | null;
  items: TimelineItem[];
  canLog: boolean;
}) {
  const router = useRouter();
  const [activityType, setActivityType] = React.useState<"call" | "email" | "whatsapp" | "linkedin" | "note">("call");
  const [direction, setDirection] = React.useState<"outbound" | "inbound">("outbound");
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  async function handleLog(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() && !body.trim()) return;
    setSaving(true);
    const res = await logActivityAction({
      activityType,
      relatedEntityType: entityType,
      relatedEntityId: entityId,
      companyId: companyId ?? null,
      direction,
      subject: subject || `${activityType.toUpperCase()} logged`,
      body: body || null,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Activity logged");
    setSubject("");
    setBody("");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity Timeline ({items.length})</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {canLog ? (
          <form
            onSubmit={handleLog}
            className="space-y-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5"
          >
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="act-type">Type</Label>
                <Select
                  id="act-type"
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value as typeof activityType)}
                >
                  <option value="call">Phone Call</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email</option>
                  <option value="linkedin">LinkedIn</option>
                  <option value="note">Internal Note</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="act-dir">Direction</Label>
                <Select
                  id="act-dir"
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as typeof direction)}
                >
                  <option value="outbound">Outbound</option>
                  <option value="inbound">Inbound</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="act-subj">Subject / Outcome</Label>
                <Input
                  id="act-subj"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Connected — sent deck"
                />
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                aria-label="Activity summary"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Key discussion points or next commitment…"
                className="flex-1"
              />
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <MessageSquarePlus className="h-4 w-4" />
                )}
                Log Activity
              </Button>
            </div>
          </form>
        ) : null}

        {items.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">No activities recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li
                key={item.id}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StatusChip label={item.activityType} tone="neutral" />
                    <span className="font-medium text-[var(--text-primary)]">
                      {item.subject ?? item.activityType}
                    </span>
                  </div>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {item.actorName} · {item.occurredAtLabel}
                  </span>
                </div>
                {item.body ? (
                  <p className="mt-1.5 whitespace-pre-wrap text-xs text-[var(--text-secondary)]">
                    {item.body}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
