import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { parseWorkspaceSettings, requirePermission, type OrgContext } from "@/lib/permissions";
import { safeFetchHtml } from "@/lib/fetcher/safe-fetch";
import {
  ANTI_INJECTION_SYSTEM_NOTE,
  applySensitiveDataGuard,
  wrapUntrustedContent,
} from "@/lib/ai/context-builder";
import { runAiTask } from "@/lib/ai/router";
import {
  communicationDraftOutputSchema,
  companyResearchOutputSchema,
  dailyBriefOutputSchema,
  proposalNarrativeOutputSchema,
  salesCoachOutputSchema,
  stripInventedPrices,
} from "@/lib/ai/schemas";
import { resolveModelId, type AiProvider } from "@/lib/ai/provider";
import { writeAuditLog } from "@/lib/audit";

export const communicationInputSchema = z.object({
  messageType: z.enum([
    "email",
    "whatsapp",
    "linkedin_connection",
    "linkedin_followup",
    "proposal_followup",
    "meeting_confirmation",
    "negotiation_response",
    "reconnection",
  ]),
  language: z.enum(["en", "bn", "banglish"]).default("en"),
  tone: z.enum(["professional", "friendly", "formal"]).default("professional"),
  length: z.enum(["short", "medium", "detailed"]).default("medium"),
  leadId: z.string().uuid().optional().nullable(),
  dealId: z.string().uuid().optional().nullable(),
  customNote: z.string().trim().max(1000).optional().nullable(),
});

export async function generateCommunicationDraft(
  ctx: OrgContext,
  rawInput: z.input<typeof communicationInputSchema>,
  deps?: { provider?: AiProvider; db?: PrismaClient },
) {
  const input = communicationInputSchema.parse(rawInput);
  const db = deps?.db ?? prisma;

  let companyName = "Prospect";
  let industryName = "";
  let contactName = "";
  let contactEmail = "";
  let contactPhone = "";
  let dealContext = "";

  if (input.leadId) {
    const lead = await db.lead.findFirst({
      where: { id: input.leadId, organizationId: ctx.organizationId, deletedAt: null },
      include: {
        company: { include: { industry: true } },
        primaryContact: true,
      },
    });
    if (lead) {
      companyName = lead.company.name;
      industryName = lead.company.industry?.name ?? "";
      contactName = lead.primaryContact
        ? `${lead.primaryContact.firstName} ${lead.primaryContact.lastName ?? ""}`.trim()
        : "";
      contactEmail = lead.primaryContact?.email ?? "";
      contactPhone = lead.primaryContact?.phone ?? "";
      dealContext = lead.needSummary ?? "";
    }
  } else if (input.dealId) {
    const deal = await db.deal.findFirst({
      where: { id: input.dealId, organizationId: ctx.organizationId, deletedAt: null },
      include: { company: { include: { industry: true } }, primaryContact: true, stage: true },
    });
    if (deal) {
      companyName = deal.company.name;
      industryName = deal.company.industry?.name ?? "";
      contactName = deal.primaryContact
        ? `${deal.primaryContact.firstName} ${deal.primaryContact.lastName ?? ""}`.trim()
        : "";
      dealContext = `Deal: ${deal.name} (Stage: ${deal.stage.name})`;
    }
  }

  const guarded = applySensitiveDataGuard(
    {
      companyName,
      industry: industryName,
      contactName,
      contactEmail,
      contactPhone,
      notes: input.customNote,
    },
    ctx.organization.settings.sensitiveDataGuard,
  );

  const kbDocs = await db.knowledgeDocument.findMany({
    where: { organizationId: ctx.organizationId, status: "approved" },
    take: 3,
    select: { title: true, content: true },
  });

  const prompt = [
    `Create a ${input.length} ${input.tone} ${input.messageType} message in language "${input.language}".`,
    input.messageType === "linkedin_connection" ? "CRITICAL: Keep body <= 300 characters." : "",
    `CRM Context: ${JSON.stringify(guarded)}`,
    dealContext ? `Opportunity context: ${dealContext}` : "",
    kbDocs.length > 0
      ? `Approved agency context: ${kbDocs.map((d) => `${d.title}: ${d.content.slice(0, 400)}`).join(" | ")}`
      : "",
    'Return JSON: { "subject": string?, "body": string, "channel": string, "language": "en"|"bn"|"banglish", "suggestedNextStep": string }',
  ]
    .filter(Boolean)
    .join("\n\n");

  const result = await runAiTask(
    ctx,
    {
      taskKey: "communication_draft",
      tier: "fast",
      systemInstruction: `You are a senior B2B business development assistant in Dhaka, Bangladesh.\n${ANTI_INJECTION_SYSTEM_NOTE}`,
      prompt,
      schema: communicationDraftOutputSchema,
      promptVersion: "v1",
      contextType: input.dealId ? "deal" : input.leadId ? "lead" : undefined,
      contextId: input.dealId ?? input.leadId ?? undefined,
      inputSummary: `${input.messageType} (${input.language}) for ${companyName}`,
      fallbackResult: () => {
        const greeting =
          input.language === "bn"
            ? `আসসালামু আলাইকুম${contactName ? ` ${contactName}` : ""},`
            : input.language === "banglish"
              ? `Assalamu Alaikum${contactName ? ` ${contactName}` : ""},`
              : `Hello${contactName ? ` ${contactName}` : ""},`;
        const bodyEn = `${greeting}\n\nI hope you are doing well. Reaching out from ${ctx.organization.name} regarding ${companyName}${dealContext ? ` (${dealContext})` : ""}. We would love to schedule a brief 15-minute call this week to understand your goals and share relevant portfolio work.\n\nBest regards,\n${ctx.user.name}`;
        const bodyBn = `${greeting}\n\nআশা করি ভালো আছেন। ${ctx.organization.name} থেকে ${companyName}-এর ডিজিটাল প্রজেক্ট নিয়ে কথা বলার জন্য যোগাযোগ করছি। এই সপ্তাহে ১৫ মিনিটের একটি সংক্ষিপ্ত মিটিংয়ে বসতে পারলে ভালো হতো।\n\nধন্যবাদ,\n${ctx.user.name}`;
        const rawBody = input.language === "bn" ? bodyBn : bodyEn;
        return {
          subject:
            input.messageType === "email"
              ? `Quick follow-up regarding ${companyName}`
              : undefined,
          body:
            input.messageType === "linkedin_connection" ? rawBody.slice(0, 290) : rawBody,
          channel: input.messageType,
          language: input.language,
          suggestedNextStep: "Log message and schedule a follow-up task in 2 days.",
        };
      },
    },
    { provider: deps?.provider, db },
  );

  if (input.messageType === "linkedin_connection" && result.data.body.length > 300) {
    result.data.body = result.data.body.slice(0, 297) + "...";
  }

  return result;
}

export const researchInputSchema = z.object({
  companyId: z.string().uuid(),
  websiteUrl: z.string().url(),
  notes: z.string().trim().max(1000).optional(),
});

export async function runCompanyResearch(
  ctx: OrgContext,
  rawInput: z.input<typeof researchInputSchema>,
  deps?: { provider?: AiProvider; db?: PrismaClient },
) {
  const input = researchInputSchema.parse(rawInput);
  const db = deps?.db ?? prisma;

  const company = await db.company.findFirst({
    where: { id: input.companyId, organizationId: ctx.organizationId, deletedAt: null },
    include: { industry: true },
  });
  if (!company) throw new AppError("NOT_FOUND", "Company not found");

  const homePage = await safeFetchHtml(input.websiteUrl);
  const pages = [homePage];

  // Bounded fetch of up to 4 relevant internal pages (about/services/contact/projects)
  const candidateLinks = homePage.links
    .filter((u) => /about|service|product|project|solution|portfolio|contact/i.test(u))
    .slice(0, 4);

  for (const link of candidateLinks) {
    try {
      const p = await safeFetchHtml(link);
      pages.push(p);
    } catch {
      // Ignore individual subpage fetch failures
    }
  }

  const untrustedBlocks = pages
    .map((p) => wrapUntrustedContent(p.url, `Title: ${p.title}\n${p.text}`))
    .join("\n\n");

  const prompt = [
    `Analyze company "${company.name}" (Industry: ${company.industry?.name ?? "Unknown"}).`,
    input.notes ? `BD Notes: ${input.notes}` : "",
    untrustedBlocks,
    'Return JSON: { "overview": string, "productsAndServices": string[], "verifiedFacts": [{ "fact": string, "sourceUrl": string }], "hypotheses": string[], "dcastaliaOpportunities": string[], "discoveryQuestions": string[], "outreachAngle": string }',
  ]
    .filter(Boolean)
    .join("\n\n");

  const aiRes = await runAiTask(
    ctx,
    {
      taskKey: "company_research",
      tier: "default",
      systemInstruction: `You are a B2B company research analyst. Separate verified facts (must cite exact sourceUrl from fetched pages) from hypotheses.\n${ANTI_INJECTION_SYSTEM_NOTE}`,
      prompt,
      schema: companyResearchOutputSchema,
      promptVersion: "v1",
      contextType: "company",
      contextId: company.id,
      inputSummary: `Research ${company.name} (${input.websiteUrl})`,
      fallbackResult: () => ({
        overview: `${company.name} operates online at ${homePage.url}. Page title: "${homePage.title}".`,
        productsAndServices: ["Verify core offerings directly from fetched pages"],
        verifiedFacts: pages.map((p) => ({
          fact: `Fetched page "${p.title}" (${p.text.slice(0, 140)}...)`,
          sourceUrl: p.url,
        })),
        hypotheses: [
          "Potential opportunity to modernize digital presence, UX speed, and lead conversion.",
        ],
        dcastaliaOpportunities: ["Corporate Website Redesign", "SEO & Performance Optimization"],
        discoveryQuestions: [
          "What are your top goals for your website and digital inquiries over the next 6 months?",
          "Are there manual lead or customer workflows you want automated?",
        ],
        outreachAngle: `Share a tailored portfolio relevant to ${company.industry?.name ?? "their sector"} and offer a brief UX & digital growth review.`,
      }),
    },
    { provider: deps?.provider, db },
  );

  // Persist as draft ResearchReport with source URLs
  const report = await db.researchReport.create({
    data: {
      organizationId: ctx.organizationId,
      companyId: company.id,
      createdById: ctx.userId,
      websiteUrl: homePage.url,
      reportJson: aiRes.data as unknown as Prisma.InputJsonValue,
      status: "draft",
      sources: {
        create: pages.map((p) => ({
          sourceUrl: p.url,
          title: p.title,
          excerptHash: crypto.createHash("sha256").update(p.text).digest("hex"),
        })),
      },
    },
    include: { sources: true },
  });

  return { ...aiRes, reportId: report.id, sources: report.sources };
}

export async function approveResearchReport(
  ctx: OrgContext,
  reportId: string,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "ai.use");
  const report = await db.researchReport.findFirst({
    where: { id: reportId, organizationId: ctx.organizationId },
  });
  if (!report) throw new AppError("NOT_FOUND", "Research report not found");

  return db.$transaction(async (tx) => {
    const updated = await tx.researchReport.update({
      where: { id: report.id },
      data: { status: "approved" },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        activityType: "research",
        relatedEntityType: "company",
        relatedEntityId: report.companyId,
        companyId: report.companyId,
        subject: `Saved AI company research (${report.websiteUrl})`,
      },
    });

    return updated;
  });
}

export async function generateSalesCoach(
  ctx: OrgContext,
  input: { objection: string; dealId?: string | null; language?: "en" | "bn" },
  deps?: { provider?: AiProvider; db?: PrismaClient },
) {
  const db = deps?.db ?? prisma;
  const lang = input.language ?? "en";

  const kbDocs = await db.knowledgeDocument.findMany({
    where: { organizationId: ctx.organizationId, status: "approved" },
    take: 3,
    select: { title: true, content: true },
  });

  const prompt = [
    `Client objection: "${input.objection}"`,
    `Language for response: ${lang}`,
    kbDocs.length > 0
      ? `Playbooks: ${kbDocs.map((d) => `${d.title}: ${d.content.slice(0, 400)}`).join(" | ")}`
      : "",
    'Return JSON: { "objectionAnalysis": string, "recommendedResponse": string, "valueAngle": string, "nextQuestion": string }',
  ]
    .filter(Boolean)
    .join("\n\n");

  return runAiTask(
    ctx,
    {
      taskKey: "sales_coach",
      tier: "reasoning",
      systemInstruction: `You are an experienced enterprise B2B sales coach.\n${ANTI_INJECTION_SYSTEM_NOTE}`,
      prompt,
      schema: salesCoachOutputSchema,
      promptVersion: "v1",
      contextType: input.dealId ? "deal" : undefined,
      contextId: input.dealId ?? undefined,
      inputSummary: `Objection: ${input.objection.slice(0, 120)}`,
      fallbackResult: () => ({
        objectionAnalysis:
          "The prospect is testing ROI and total cost of ownership before committing budget.",
        recommendedResponse:
          lang === "bn"
            ? "আপনার উদ্বেগটি সম্পূর্ণ যৌক্তিক। আমরা কেবল একটি ওয়েবসাইট নয়, বরং দীর্ঘমেয়াদী নিরাপত্তা, দ্রুত লোডিং ও কনভার্সন-কেন্দ্রিক সিস্টেম দিচ্ছি — আমরা চাইলে কাজটি ২টি ধাপে ভাগ করে শুরু করতে পারি।"
            : "That is a fair point. Rather than comparing upfront cost alone, we structure delivery around measurable lead conversion, speed, and 90-day warranty. We can also phase the scope so you get live value early.",
        valueAngle: "Phased ROI delivery + long-term maintainability vs low-cost rework risk.",
        nextQuestion:
          "Which specific outcome matters most for your team in Phase 1 so we can prioritize scope accordingly?",
      }),
    },
    { provider: deps?.provider, db },
  );
}

export async function generateProposalNarrative(
  ctx: OrgContext,
  input: {
    proposalId: string;
    sectionTitle: string;
    companyName: string;
    dealScope: string;
  },
  deps?: { provider?: AiProvider; db?: PrismaClient },
) {
  const res = await runAiTask(
    ctx,
    {
      taskKey: "proposal_narrative",
      tier: "default",
      systemInstruction: [
        "Write clear, professional B2B proposal section prose.",
        "CRITICAL: NEVER include prices, costs, discounts, VAT, currencies, Taka, BDT, $, or fee numbers.",
        ANTI_INJECTION_SYSTEM_NOTE,
      ].join("\n"),
      prompt: `Section: "${input.sectionTitle}" for client "${input.companyName}". Context: ${input.dealScope}. Return JSON: { "sectionTitle": string, "narrative": string }`,
      schema: proposalNarrativeOutputSchema,
      promptVersion: "v1",
      contextType: "proposal",
      contextId: input.proposalId,
      inputSummary: `Proposal section: ${input.sectionTitle}`,
      fallbackResult: () => ({
        sectionTitle: input.sectionTitle,
        narrative: `Prepared for ${input.companyName}: This ${input.sectionTitle} outlines our structured approach to delivering ${input.dealScope || "your digital solution"} with mobile-first responsiveness, clean architecture, and dedicated post-launch support.`,
      }),
    },
    { provider: deps?.provider, db: deps?.db },
  );

  // Zero-price-invention post-guard
  res.data.narrative = stripInventedPrices(res.data.narrative);
  return res;
}

export async function generateDailyBrief(
  ctx: OrgContext,
  summary: {
    overdueTasks: number;
    dueTodayTasks: number;
    staleDeals: number;
    openLeads: number;
    activeDeals: number;
  },
  deps?: { provider?: AiProvider; db?: PrismaClient },
) {
  return runAiTask(
    ctx,
    {
      taskKey: "daily_brief",
      tier: "fast",
      systemInstruction:
        "Format a concise morning BD brief using ONLY the exact numbers provided. Never invent numbers.",
      prompt: `Numbers: ${JSON.stringify(summary)}. Return JSON: { "headline": string, "bullets": [{ "priority": "high"|"medium"|"low", "summary": string, "link": string }] }`,
      schema: dailyBriefOutputSchema,
      promptVersion: "v1",
      inputSummary: "Morning Daily Brief",
      fallbackResult: () => ({
        headline: `Good morning, ${ctx.user.name} — here is your focus for today`,
        bullets: [
          {
            priority: summary.overdueTasks > 0 ? "high" : "low",
            summary: `${summary.overdueTasks} overdue task(s) and ${summary.dueTodayTasks} follow-up(s) due today.`,
            link: "/tasks",
          },
          {
            priority: summary.staleDeals > 0 ? "high" : "medium",
            summary: `${summary.staleDeals} stale open deal(s) need activity across ${summary.activeDeals} active deals.`,
            link: "/pipeline",
          },
          {
            priority: "medium",
            summary: `${summary.openLeads} open lead(s) awaiting qualification or outreach.`,
            link: "/leads",
          },
        ],
      }),
    },
    { provider: deps?.provider, db: deps?.db },
  );
}

export async function getAiSettingsData(ctx: OrgContext, db: PrismaClient = prisma) {
  requirePermission(ctx, "ai.settings");
  const usageLogs = await db.aiUsageLog.findMany({
    where: { organizationId: ctx.organizationId },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return {
    settings: ctx.organization.settings,
    models: {
      fast: resolveModelId("fast"),
      default: resolveModelId("default"),
      reasoning: resolveModelId("reasoning"),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      dailyLimitPerUser: Number(process.env.AI_DAILY_LIMIT_PER_USER ?? "100") || 100,
    },
    usageLogs,
  };
}

export async function updateAiSettings(
  ctx: OrgContext,
  input: { aiEnabled: boolean; sensitiveDataGuard: boolean },
  ip?: string | null,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "ai.settings");
  const org = await db.organization.findUnique({ where: { id: ctx.organizationId } });
  if (!org) throw new AppError("NOT_FOUND", "Organization not found");
  const current = parseWorkspaceSettings(org.settingsJson);
  const next = {
    ...current,
    aiEnabled: input.aiEnabled,
    sensitiveDataGuard: input.sensitiveDataGuard,
  };

  return db.$transaction(async (tx) => {
    const updated = await tx.organization.update({
      where: { id: org.id },
      data: { settingsJson: next as unknown as Prisma.InputJsonValue },
    });
    await writeAuditLog(tx, {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "ai.settings_updated",
      entityType: "organization",
      entityId: org.id,
      metadata: input,
      ip,
    });
    return updated;
  });
}

// ============================================================================
// Knowledge Base (Approved content only used by AI)
// ============================================================================

export async function listKnowledgeDocuments(ctx: OrgContext, db: PrismaClient = prisma) {
  requirePermission(ctx, "settings.manage");
  return db.knowledgeDocument.findMany({
    where: { organizationId: ctx.organizationId },
    include: { uploadedBy: { select: { name: true } } },
    orderBy: { updatedAt: "desc" },
  });
}

export async function createKnowledgeDocument(
  ctx: OrgContext,
  input: { title: string; category: string; content: string; approveImmediately?: boolean },
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "settings.manage");
  return db.knowledgeDocument.create({
    data: {
      organizationId: ctx.organizationId,
      title: input.title.trim(),
      category: input.category,
      content: input.content.trim(),
      status: input.approveImmediately ? "approved" : "draft",
      uploadedById: ctx.userId,
    },
  });
}

export async function toggleKnowledgeDocumentStatus(
  ctx: OrgContext,
  id: string,
  status: "draft" | "approved",
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "settings.manage");
  const doc = await db.knowledgeDocument.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!doc) throw new AppError("NOT_FOUND", "Knowledge document not found");
  return db.knowledgeDocument.update({ where: { id: doc.id }, data: { status } });
}
