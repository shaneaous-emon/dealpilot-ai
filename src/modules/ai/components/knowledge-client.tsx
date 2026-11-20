"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  createKnowledgeDocumentAction,
  toggleKnowledgeStatusAction,
} from "@/modules/ai/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/shared/status-chip";

export function KnowledgeClient({
  docs,
}: {
  docs: {
    id: string;
    title: string;
    category: string;
    status: string;
    content: string;
    uploadedByName: string;
  }[];
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState("playbook");
  const [content, setContent] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await createKnowledgeDocumentAction({
      title,
      category,
      content,
      approveImmediately: true,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Knowledge document saved");
    setTitle("");
    setContent("");
    router.refresh();
  }

  async function handleToggle(id: string, nextStatus: "draft" | "approved") {
    const res = await toggleKnowledgeStatusAction(id, nextStatus);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success(`Document marked ${nextStatus}`);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Add Knowledge Base Document</CardTitle>
          <CardDescription>
            Only documents marked &quot;Approved&quot; are referenced by AI Studio and Proposal Drafting.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="kb-title">Title *</Label>
                <Input
                  id="kb-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Real Estate Web Portfolio Case Study"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="kb-cat">Category</Label>
                <Select id="kb-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="company_profile">Company Profile</option>
                  <option value="service">Service</option>
                  <option value="portfolio">Portfolio / Case Study</option>
                  <option value="playbook">Sales Playbook</option>
                  <option value="proposal_clause">Proposal Clause</option>
                  <option value="faq">FAQ</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="kb-body">Content *</Label>
              <textarea
                id="kb-body"
                required
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded-[8px] border border-[var(--border-strong)] p-3 text-sm"
                placeholder="Approved capabilities, discovery questions, warranty terms…"
              />
            </div>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add &amp; Approve
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {docs.map((d) => (
          <Card key={d.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{d.title}</span>
                  <StatusChip label={d.category} tone="neutral" />
                  <StatusChip
                    label={d.status}
                    tone={d.status === "approved" ? "success" : "warning"}
                  />
                </div>
                <p className="mt-2 whitespace-pre-wrap text-xs text-[var(--text-secondary)]">
                  {d.content}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleToggle(d.id, d.status === "approved" ? "draft" : "approved")}
              >
                <Check className="h-3.5 w-3.5" />
                {d.status === "approved" ? "Move to Draft" : "Approve"}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
