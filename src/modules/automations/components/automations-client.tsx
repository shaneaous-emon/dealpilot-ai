"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import type { AutomationConfig } from "@/lib/permissions";
import { updateAutomationConfigAction } from "@/modules/automations/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AutomationsClient({ initial }: { initial: AutomationConfig }) {
  const router = useRouter();
  const [cfg, setCfg] = React.useState<AutomationConfig>(initial);
  const [saving, setSaving] = React.useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updateAutomationConfigAction(cfg);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Automation rules saved");
    router.refresh();
  }

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Background Workflow Rules</CardTitle>
          <CardDescription>
            Idempotent rules executed safely by DealPilot services and background worker.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border)] p-3.5">
            <div>
              <p className="font-medium">1. New Lead → First-Touch Task</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Automatically schedule a high-priority follow-up task when a lead is created.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="auto-ft-h" className="text-xs">
                Due (hours)
              </Label>
              <Input
                id="auto-ft-h"
                type="number"
                min={1}
                max={168}
                value={cfg.leadFirstTouchHours}
                onChange={(e) =>
                  setCfg({ ...cfg, leadFirstTouchHours: Number(e.target.value) })
                }
                className="h-8 w-20 text-xs"
              />
              <input
                type="checkbox"
                checked={cfg.leadFirstTouchEnabled}
                onChange={(e) => setCfg({ ...cfg, leadFirstTouchEnabled: e.target.checked })}
                className="h-4 w-4 accent-[var(--primary)]"
                aria-label="Enable new lead first touch rule"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border)] p-3.5">
            <div>
              <p className="font-medium">2. Proposal Sent → Follow-up Task</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Creates an automatic follow-up task when a deal moves to Proposal Sent or a proposal is marked Sent.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="auto-ps-d" className="text-xs">
                After (days)
              </Label>
              <Input
                id="auto-ps-d"
                type="number"
                min={1}
                max={30}
                value={cfg.proposalSentFollowUpDays}
                onChange={(e) =>
                  setCfg({ ...cfg, proposalSentFollowUpDays: Number(e.target.value) })
                }
                className="h-8 w-20 text-xs"
              />
              <input
                type="checkbox"
                checked={cfg.proposalSentFollowUpEnabled}
                onChange={(e) =>
                  setCfg({ ...cfg, proposalSentFollowUpEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-[var(--primary)]"
                aria-label="Enable proposal sent follow up rule"
              />
            </div>
          </div>

          <label className="flex items-center justify-between rounded-[8px] border border-[var(--border)] p-3.5">
            <div>
              <p className="font-medium">3. Stale Deal Alerts</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Notify deal owner when an open deal has no activity beyond workspace threshold.
              </p>
            </div>
            <input
              type="checkbox"
              checked={cfg.staleDealAlertEnabled}
              onChange={(e) => setCfg({ ...cfg, staleDealAlertEnabled: e.target.checked })}
              className="h-4 w-4 accent-[var(--primary)]"
            />
          </label>

          <label className="flex items-center justify-between rounded-[8px] border border-[var(--border)] p-3.5">
            <div>
              <p className="font-medium">4. Overdue Task Reminders</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Notify assignees when follow-up tasks become overdue.
              </p>
            </div>
            <input
              type="checkbox"
              checked={cfg.overdueTaskAlertEnabled}
              onChange={(e) => setCfg({ ...cfg, overdueTaskAlertEnabled: e.target.checked })}
              className="h-4 w-4 accent-[var(--primary)]"
            />
          </label>

          <label className="flex items-center justify-between rounded-[8px] border border-[var(--border)] p-3.5">
            <div>
              <p className="font-medium">5. Morning AI Daily Brief</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Show prioritized morning summary card on Dashboard.
              </p>
            </div>
            <input
              type="checkbox"
              checked={cfg.dailyBriefEnabled}
              onChange={(e) => setCfg({ ...cfg, dailyBriefEnabled: e.target.checked })}
              className="h-4 w-4 accent-[var(--primary)]"
            />
          </label>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Rules
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
