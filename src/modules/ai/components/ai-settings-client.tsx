"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { updateAiSettingsAction } from "@/modules/ai/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/shared/status-chip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function AiSettingsClient({
  initialAiEnabled,
  initialSensitiveGuard,
  models,
  usageLogs,
}: {
  initialAiEnabled: boolean;
  initialSensitiveGuard: boolean;
  models: {
    fast: string;
    default: string;
    reasoning: string;
    geminiConfigured: boolean;
    dailyLimitPerUser: number;
  };
  usageLogs: {
    id: string;
    taskKey: string;
    provider: string;
    model: string;
    status: string;
    latencyMs: number;
    userName: string;
    createdAtLabel: string;
  }[];
}) {
  const router = useRouter();
  const [aiEnabled, setAiEnabled] = React.useState(initialAiEnabled);
  const [sensitiveDataGuard, setSensitiveDataGuard] = React.useState(initialSensitiveGuard);
  const [saving, setSaving] = React.useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updateAiSettingsAction({ aiEnabled, sensitiveDataGuard });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("AI settings saved");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>AI Controls &amp; Privacy Guard</CardTitle>
            <CardDescription>
              Model IDs are configured via server environment variables (.env).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <label className="flex items-center justify-between rounded-[8px] border border-[var(--border)] p-3">
              <div>
                <p className="font-medium">Enable AI Features</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Allow drafting, research, and coaching across the workspace.
                </p>
              </div>
              <input
                type="checkbox"
                checked={aiEnabled}
                onChange={(e) => setAiEnabled(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
            </label>

            <label className="flex items-center justify-between rounded-[8px] border border-[var(--border)] p-3">
              <div>
                <p className="font-medium">Sensitive Data Guard (Recommended)</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Strips personal phone/email and confidential internal cost/margin before sending prompts.
                </p>
              </div>
              <input
                type="checkbox"
                checked={sensitiveDataGuard}
                onChange={(e) => setSensitiveDataGuard(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
            </label>

            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save AI Settings
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Provider &amp; Model Tiers</CardTitle>
            <CardDescription>Configured server-side only (never exposed to browser).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Gemini API Key</span>
              <StatusChip
                label={models.geminiConfigured ? "Configured" : "Not set (Fallback drafts active)"}
                tone={models.geminiConfigured ? "success" : "warning"}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Fast Tier</span>
              <code className="text-xs">{models.fast}</code>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Default Tier</span>
              <code className="text-xs">{models.default}</code>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Reasoning Tier</span>
              <code className="text-xs">{models.reasoning}</code>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Daily limit per user</span>
              <span className="font-medium">{models.dailyLimitPerUser} requests</span>
            </div>
          </CardContent>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Recent AI Usage Logs</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Task</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Latency</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usageLogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-xs text-[var(--text-secondary)]">
                    No AI requests logged yet.
                  </TableCell>
                </TableRow>
              ) : (
                usageLogs.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {u.createdAtLabel}
                    </TableCell>
                    <TableCell className="text-xs font-medium">{u.userName}</TableCell>
                    <TableCell className="text-xs">{u.taskKey}</TableCell>
                    <TableCell className="text-xs">{u.model}</TableCell>
                    <TableCell>
                      <StatusChip
                        label={u.status}
                        tone={u.status === "success" ? "success" : "danger"}
                      />
                    </TableCell>
                    <TableCell className="text-xs">{u.latencyMs}ms</TableCell>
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
