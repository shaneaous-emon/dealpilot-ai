"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Globe, Loader2, MessageSquare, ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  approveResearchReportAction,
  generateCommunicationDraftAction,
  generateSalesCoachAction,
  runCompanyResearchAction,
} from "@/modules/ai/actions";
import { logActivityAction } from "@/modules/activities/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/shared/status-chip";

export function AiStudioClient({
  leads,
  deals,
  companies,
  aiEnabled,
}: {
  leads: { id: string; label: string }[];
  deals: { id: string; label: string }[];
  companies: { id: string; name: string; website: string | null }[];
  aiEnabled: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"communication" | "research" | "coach">("communication");

  // Communication Studio state
  const [messageType, setMessageType] = React.useState<
    "email" | "whatsapp" | "linkedin_connection" | "proposal_followup"
  >("email");
  const [language, setLanguage] = React.useState<"en" | "bn" | "banglish">("en");
  const [tone, setTone] = React.useState<"professional" | "friendly" | "formal">("professional");
  const [contextChoice, setContextChoice] = React.useState("");
  const [customNote, setCustomNote] = React.useState("");
  const [commResult, setCommResult] = React.useState<{
    subject?: string;
    body: string;
    suggestedNextStep?: string;
    provider: string;
    model: string;
  } | null>(null);
  const [copied, setCopied] = React.useState(false);

  // Company Research state
  const [companyId, setCompanyId] = React.useState(companies[0]?.id ?? "");
  const [websiteUrl, setWebsiteUrl] = React.useState(companies[0]?.website ?? "");
  const [researchResult, setResearchResult] = React.useState<{
    reportId: string;
    overview: string;
    verifiedFacts: { fact: string; sourceUrl: string }[];
    hypotheses: string[];
    dcastaliaOpportunities: string[];
    discoveryQuestions: string[];
    outreachAngle: string;
    provider: string;
    model: string;
  } | null>(null);

  // Sales Coach state
  const [objection, setObjection] = React.useState("Your quote is higher than another agency.");
  const [coachLang, setCoachLang] = React.useState<"en" | "bn">("en");
  const [coachResult, setCoachResult] = React.useState<{
    objectionAnalysis: string;
    recommendedResponse: string;
    valueAngle: string;
    nextQuestion: string;
    provider: string;
    model: string;
  } | null>(null);

  const [loading, setLoading] = React.useState(false);

  async function handleGenerateComm(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const leadId = contextChoice.startsWith("lead:") ? contextChoice.slice(5) : null;
    const dealId = contextChoice.startsWith("deal:") ? contextChoice.slice(5) : null;
    const res = await generateCommunicationDraftAction({
      messageType,
      language,
      tone,
      length: "medium",
      leadId,
      dealId,
      customNote: customNote || null,
    });
    setLoading(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    setCommResult({
      ...res.data.data,
      provider: res.data.provider,
      model: res.data.model,
    });
  }

  async function handleLogCommAsActivity() {
    if (!commResult || !contextChoice) {
      toast.info("Select a Lead or Deal first to log as activity.");
      return;
    }
    const entityType = contextChoice.startsWith("lead:") ? "lead" : "deal";
    const entityId = contextChoice.slice(5);
    const res = await logActivityAction({
      activityType: messageType === "whatsapp" ? "whatsapp" : messageType === "email" ? "email" : "linkedin",
      relatedEntityType: entityType,
      relatedEntityId: entityId,
      direction: "outbound",
      subject: commResult.subject ?? `Drafted ${messageType}`,
      body: commResult.body,
    });
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Logged to record activity timeline");
  }

  async function handleRunResearch(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !websiteUrl) return;
    setLoading(true);
    const res = await runCompanyResearchAction({ companyId, websiteUrl });
    setLoading(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    setResearchResult({
      reportId: res.data.reportId,
      ...res.data.data,
      provider: res.data.provider,
      model: res.data.model,
    });
    toast.success("Website research draft ready for review");
  }

  async function handleApproveResearch() {
    if (!researchResult) return;
    const res = await approveResearchReportAction(researchResult.reportId);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Research report saved to company profile");
    router.refresh();
  }

  async function handleRunCoach(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await generateSalesCoachAction({ objection, language: coachLang });
    setLoading(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    setCoachResult({
      ...res.data.data,
      provider: res.data.provider,
      model: res.data.model,
    });
  }

  if (!aiEnabled) {
    return (
      <Card className="p-6 text-center">
        <ShieldAlert className="mx-auto mb-2 h-8 w-8 text-[var(--warning)]" />
        <p className="font-semibold">AI features are disabled in Workspace Settings</p>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Enable AI in Settings → AI Settings to generate drafts and website research.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button
          variant={tab === "communication" ? "default" : "outline"}
          size="sm"
          onClick={() => setTab("communication")}
        >
          <MessageSquare className="h-4 w-4" />
          Communication Studio
        </Button>
        <Button
          variant={tab === "research" ? "default" : "outline"}
          size="sm"
          onClick={() => setTab("research")}
        >
          <Globe className="h-4 w-4" />
          Company Research
        </Button>
        <Button
          variant={tab === "coach" ? "default" : "outline"}
          size="sm"
          onClick={() => setTab("coach")}
        >
          <Sparkles className="h-4 w-4" />
          Sales Coach
        </Button>
      </div>

      {tab === "communication" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Draft Context</CardTitle>
              <CardDescription>
                AI drafts messages for your review — nothing is ever sent automatically.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerateComm} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="ai-msg-type">Channel / Type</Label>
                    <Select
                      id="ai-msg-type"
                      value={messageType}
                      onChange={(e) => setMessageType(e.target.value as typeof messageType)}
                    >
                      <option value="email">Email Outreach</option>
                      <option value="whatsapp">WhatsApp Message</option>
                      <option value="linkedin_connection">LinkedIn Connection (≤300 chars)</option>
                      <option value="proposal_followup">Proposal Follow-up</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ai-lang">Output Language</Label>
                    <Select
                      id="ai-lang"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as typeof language)}
                    >
                      <option value="en">English</option>
                      <option value="bn">বাংলা (Bengali)</option>
                      <option value="banglish">Banglish</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ai-tone">Tone</Label>
                    <Select
                      id="ai-tone"
                      value={tone}
                      onChange={(e) => setTone(e.target.value as typeof tone)}
                    >
                      <option value="professional">Professional</option>
                      <option value="friendly">Friendly</option>
                      <option value="formal">Formal</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ai-ctx">Lead / Deal Context</Label>
                    <Select
                      id="ai-ctx"
                      value={contextChoice}
                      onChange={(e) => setContextChoice(e.target.value)}
                    >
                      <option value="">General</option>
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
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ai-note">Extra instruction (optional)</Label>
                  <Input
                    id="ai-note"
                    value={customNote}
                    onChange={(e) => setCustomNote(e.target.value)}
                    placeholder="e.g. Mention our real estate portfolio work"
                  />
                </div>
                <Button type="submit" disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  Generate Draft
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Draft Output</CardTitle>
                <StatusChip label="AI draft — review before use" tone="warning" />
              </div>
              {commResult ? (
                <CardDescription>
                  Provider: {commResult.provider} · Model: {commResult.model}
                </CardDescription>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-3">
              {!commResult ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  Choose channel, language, and click Generate Draft.
                </p>
              ) : (
                <>
                  {commResult.subject ? (
                    <Input
                      aria-label="Draft subject"
                      value={commResult.subject}
                      onChange={(e) => setCommResult({ ...commResult, subject: e.target.value })}
                    />
                  ) : null}
                  <textarea
                    aria-label="Draft message body"
                    rows={8}
                    value={commResult.body}
                    onChange={(e) => setCommResult({ ...commResult, body: e.target.value })}
                    className="w-full rounded-[8px] border border-[var(--border-strong)] p-3 text-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          commResult.subject
                            ? `${commResult.subject}\n\n${commResult.body}`
                            : commResult.body,
                        );
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      Copy
                    </Button>
                    <Button size="sm" onClick={handleLogCommAsActivity}>
                      Log as Activity
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === "research" ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>SSRF-Protected Website Company Research</CardTitle>
              <CardDescription>
                Safely inspects up to 5 public pages and separates cited facts from AI hypotheses.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRunResearch} className="grid gap-3 sm:grid-cols-3">
                <Select
                  aria-label="Company"
                  value={companyId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setCompanyId(id);
                    const found = companies.find((c) => c.id === id);
                    if (found?.website) setWebsiteUrl(found.website);
                  }}
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Input
                  type="url"
                  required
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://company-website.com"
                />
                <Button type="submit" disabled={loading || !companyId}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
                  Research Website
                </Button>
              </form>
            </CardContent>
          </Card>

          {researchResult ? (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>Research Report Draft</CardTitle>
                  <div className="flex items-center gap-2">
                    <StatusChip label="AI draft — review before use" tone="warning" />
                    <Button size="sm" onClick={handleApproveResearch}>
                      Approve &amp; Save to Company
                    </Button>
                  </div>
                </div>
                <CardDescription>
                  Provider: {researchResult.provider} · Model: {researchResult.model}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div>
                  <h4 className="font-semibold">Overview</h4>
                  <p className="mt-1 text-[var(--text-secondary)]">{researchResult.overview}</p>
                </div>
                <div>
                  <h4 className="font-semibold">Verified Facts (with Source URLs)</h4>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
                    {researchResult.verifiedFacts.map((vf, i) => (
                      <li key={i}>
                        {vf.fact}{" "}
                        <span className="text-[var(--info)]">({vf.sourceUrl})</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold">AI Hypotheses (Verify with Client)</h4>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[var(--text-secondary)]">
                    {researchResult.hypotheses.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold">Suggested Discovery Questions</h4>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
                    {researchResult.discoveryQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {tab === "coach" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Objection Handling &amp; Sales Coach</CardTitle>
              <CardDescription>Get structured responses tailored to your playbooks.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRunCoach} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="coach-obj">Client objection</Label>
                  <textarea
                    id="coach-obj"
                    required
                    rows={3}
                    value={objection}
                    onChange={(e) => setObjection(e.target.value)}
                    className="w-full rounded-[8px] border border-[var(--border-strong)] p-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="coach-lang">Language</Label>
                  <Select
                    id="coach-lang"
                    value={coachLang}
                    onChange={(e) => setCoachLang(e.target.value as "en" | "bn")}
                  >
                    <option value="en">English</option>
                    <option value="bn">বাংলা (Bengali)</option>
                  </Select>
                </div>
                <Button type="submit" disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Coach Me"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Coaching Guidance</CardTitle>
                <StatusChip label="AI draft — review before use" tone="warning" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {!coachResult ? (
                <p className="text-[var(--text-secondary)]">Enter an objection and click Coach Me.</p>
              ) : (
                <>
                  <div>
                    <p className="text-xs font-semibold uppercase text-[var(--text-muted)]">Analysis</p>
                    <p>{coachResult.objectionAnalysis}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase text-[var(--text-muted)]">Recommended Response</p>
                    <p className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                      {coachResult.recommendedResponse}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase text-[var(--text-muted)]">Next Question</p>
                    <p>{coachResult.nextQuestion}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
