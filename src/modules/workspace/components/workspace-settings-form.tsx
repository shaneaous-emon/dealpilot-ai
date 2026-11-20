"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { updateWorkspaceAction } from "@/modules/workspace/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface WorkspaceFormData {
  name: string;
  timezone: string;
  defaultCurrency: string;
  locale: "en" | "bn";
  industry: string;
  aiEnabled: boolean;
  bdVisibility: "own" | "all";
  vatPercent: number;
  proposalPrefix: string;
  staleDealDays: number;
}

const TIMEZONES = [
  "Asia/Dhaka",
  "UTC",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Dubai",
  "Europe/London",
  "America/New_York",
];

const CURRENCIES = ["BDT", "USD", "EUR", "GBP", "AED", "SGD"];

export function WorkspaceSettingsForm({
  initial,
  submitLabel = "Save changes",
  redirectAfterSave,
}: {
  initial: WorkspaceFormData;
  submitLabel?: string;
  redirectAfterSave?: string;
}) {
  const router = useRouter();
  const [form, setForm] = React.useState<WorkspaceFormData>(initial);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const res = await updateWorkspaceAction(form);
    setSaving(false);

    if (!res.ok) {
      setError(res.error.message);
      toast.error(res.error.message);
      return;
    }

    toast.success("Workspace settings updated");
    if (redirectAfterSave) {
      router.push(redirectAfterSave);
    }
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="rounded-[8px] border border-red-200 bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Organization Profile</CardTitle>
          <CardDescription>Basic identity, regional timezone and default currency.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ws-name">Workspace name</Label>
            <Input
              id="ws-name"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-industry">Industry</Label>
            <Input
              id="ws-industry"
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
              placeholder="e.g. Technology, Real Estate"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-timezone">Timezone</Label>
            <Select
              id="ws-timezone"
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-currency">Default currency</Label>
            <Select
              id="ws-currency"
              value={form.defaultCurrency}
              onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value })}
            >
              {CURRENCIES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-locale">Default UI language</Label>
            <Select
              id="ws-locale"
              value={form.locale}
              onChange={(e) => setForm({ ...form, locale: e.target.value as "en" | "bn" })}
            >
              <option value="en">English</option>
              <option value="bn">বাংলা (Bengali)</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sales Access &amp; Operational Defaults</CardTitle>
          <CardDescription>
            Control team lead visibility, AI availability and commercial defaults.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ws-bd-visibility">BD Executive lead visibility</Label>
            <Select
              id="ws-bd-visibility"
              value={form.bdVisibility}
              onChange={(e) =>
                setForm({ ...form, bdVisibility: e.target.value as "own" | "all" })
              }
            >
              <option value="own">Own &amp; assigned records only (recommended)</option>
              <option value="all">All workspace records</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-proposal-prefix">Proposal number prefix</Label>
            <Input
              id="ws-proposal-prefix"
              value={form.proposalPrefix}
              onChange={(e) => setForm({ ...form, proposalPrefix: e.target.value })}
              placeholder="DC-PRP"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-vat">Default VAT (%)</Label>
            <Input
              id="ws-vat"
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={form.vatPercent}
              onChange={(e) => setForm({ ...form, vatPercent: Number(e.target.value) })}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-stale-days">Stale deal threshold (days)</Label>
            <Input
              id="ws-stale-days"
              type="number"
              min={1}
              max={365}
              value={form.staleDealDays}
              onChange={(e) => setForm({ ...form, staleDealDays: Number(e.target.value) })}
            />
          </div>

          <div className="flex items-center justify-between rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 sm:col-span-2">
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">AI features enabled</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Allow workspace members to use AI drafts and research helpers.
              </p>
            </div>
            <input
              id="ws-ai-enabled"
              type="checkbox"
              checked={form.aiEnabled}
              onChange={(e) => setForm({ ...form, aiEnabled: e.target.checked })}
              className="h-4 w-4 accent-[var(--primary)]"
              aria-label="AI features enabled"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              {submitLabel}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
