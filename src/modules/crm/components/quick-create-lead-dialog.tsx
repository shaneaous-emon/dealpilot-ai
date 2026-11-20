"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { checkDuplicatesAction, quickCreateLeadAction } from "@/modules/crm/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export interface CrmOptionsData {
  industries: { id: string; name: string }[];
  sources: { id: string; name: string }[];
  services: { id: string; name: string }[];
  owners: { id: string; name: string; email: string }[];
}

export function QuickCreateLeadDialog({
  options,
  canAssign,
  triggerLabel = "New Lead",
}: {
  options: CrmOptionsData;
  canAssign: boolean;
  triggerLabel?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [companyName, setCompanyName] = React.useState("");
  const [linkedCompanyId, setLinkedCompanyId] = React.useState<string | null>(null);
  const [website, setWebsite] = React.useState("");
  const [industryId, setIndustryId] = React.useState("");
  const [contactName, setContactName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [sourceId, setSourceId] = React.useState("");
  const [ownerId, setOwnerId] = React.useState("");
  const [health, setHealth] = React.useState<"hot" | "warm" | "cold" | "nurture">("warm");
  const [estimatedValue, setEstimatedValue] = React.useState("");
  const [nextFollowUpAt, setNextFollowUpAt] = React.useState("");
  const [needSummary, setNeedSummary] = React.useState("");
  const [duplicates, setDuplicates] = React.useState<
    { id: string; name: string; domain: string | null }[]
  >([]);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    if (companyName.trim().length < 2 && !website.trim() && !phone.trim() && !email.trim()) {
      const clearTimer = setTimeout(() => setDuplicates([]), 0);
      return () => clearTimeout(clearTimer);
    }
    const timer = setTimeout(async () => {
      const res = await checkDuplicatesAction({
        name: companyName,
        website,
        phone,
        email,
      });
      if (res.ok) setDuplicates(res.data);
    }, 350);
    return () => clearTimeout(timer);
  }, [open, companyName, website, phone, email]);

  function resetForm() {
    setCompanyName("");
    setLinkedCompanyId(null);
    setWebsite("");
    setIndustryId("");
    setContactName("");
    setPhone("");
    setEmail("");
    setSourceId("");
    setOwnerId("");
    setHealth("warm");
    setEstimatedValue("");
    setNextFollowUpAt("");
    setNeedSummary("");
    setDuplicates([]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await quickCreateLeadAction({
      companyId: linkedCompanyId,
      companyName,
      website: website || null,
      industryId: industryId || null,
      contactName: contactName || null,
      phone: phone || null,
      email: email || null,
      sourceId: sourceId || null,
      ownerId: ownerId || null,
      health,
      estimatedValue: estimatedValue ? Number(estimatedValue) : null,
      nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt).toISOString() : null,
      needSummary: needSummary || null,
    });
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }

    toast.success(`Lead created for ${res.data.companyName}`);
    resetForm();
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Quick Create Lead</DialogTitle>
          <DialogDescription>
            Add a new prospect in under 45 seconds. Duplicates are checked automatically.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="qc-company">Company name *</Label>
              <Input
                id="qc-company"
                required
                value={companyName}
                onChange={(e) => {
                  setCompanyName(e.target.value);
                  setLinkedCompanyId(null);
                }}
                placeholder="e.g. Sheltech (Pvt.) Ltd."
              />
            </div>

            {duplicates.length > 0 && !linkedCompanyId ? (
              <div className="rounded-[8px] border border-amber-200 bg-[var(--warning-bg)] p-3 text-xs sm:col-span-2">
                <div className="flex items-center gap-1.5 font-medium text-[var(--warning)]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Possible existing company found — link instead of duplicating?
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {duplicates.map((d) => (
                    <Button
                      key={d.id}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setLinkedCompanyId(d.id);
                        setCompanyName(d.name);
                        toast.info(`Linked to existing company: ${d.name}`);
                      }}
                    >
                      Link: {d.name} {d.domain ? `(${d.domain})` : ""}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="qc-website">Website</Label>
              <Input
                id="qc-website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qc-industry">Industry</Label>
              <Select
                id="qc-industry"
                value={industryId}
                onChange={(e) => setIndustryId(e.target.value)}
              >
                <option value="">Select industry…</option>
                {options.industries.map((ind) => (
                  <option key={ind.id} value={ind.id}>
                    {ind.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qc-contact">Primary contact</Label>
              <Input
                id="qc-contact"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="e.g. Tariq Hasan"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qc-phone">Phone / WhatsApp</Label>
              <Input
                id="qc-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01711-000000"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qc-email">Email</Label>
              <Input
                id="qc-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contact@company.com"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qc-source">Lead source</Label>
              <Select
                id="qc-source"
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
              >
                <option value="">Select source…</option>
                {options.sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qc-health">Health</Label>
              <Select
                id="qc-health"
                value={health}
                onChange={(e) =>
                  setHealth(e.target.value as "hot" | "warm" | "cold" | "nurture")
                }
              >
                <option value="hot">Hot</option>
                <option value="warm">Warm</option>
                <option value="cold">Cold</option>
                <option value="nurture">Nurture</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qc-value">Estimated value (BDT)</Label>
              <Input
                id="qc-value"
                type="number"
                min={0}
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
                placeholder="350000"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qc-followup">Next follow-up</Label>
              <Input
                id="qc-followup"
                type="datetime-local"
                value={nextFollowUpAt}
                onChange={(e) => setNextFollowUpAt(e.target.value)}
              />
            </div>

            {canAssign ? (
              <div className="space-y-1.5">
                <Label htmlFor="qc-owner">Owner</Label>
                <Select
                  id="qc-owner"
                  value={ownerId}
                  onChange={(e) => setOwnerId(e.target.value)}
                >
                  <option value="">Assign to me</option>
                  {options.owners.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="qc-need">Need / notes</Label>
              <Input
                id="qc-need"
                value={needSummary}
                onChange={(e) => setNeedSummary(e.target.value)}
                placeholder="e.g. Corporate website redesign + SEO"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating…
                </>
              ) : (
                "Create Lead"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
