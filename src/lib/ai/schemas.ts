import { z } from "zod";

export const communicationDraftOutputSchema = z.object({
  subject: z.string().optional(),
  body: z.string().min(1),
  channel: z.string(),
  language: z.enum(["en", "bn", "banglish"]),
  suggestedNextStep: z.string().optional(),
});

export const companyResearchOutputSchema = z.object({
  overview: z.string().min(1),
  productsAndServices: z.array(z.string()),
  verifiedFacts: z.array(
    z.object({
      fact: z.string().min(1),
      sourceUrl: z.string().min(1),
    }),
  ),
  hypotheses: z.array(z.string()),
  dcastaliaOpportunities: z.array(z.string()),
  discoveryQuestions: z.array(z.string()),
  outreachAngle: z.string().min(1),
});

export const salesCoachOutputSchema = z.object({
  objectionAnalysis: z.string().min(1),
  recommendedResponse: z.string().min(1),
  valueAngle: z.string().min(1),
  nextQuestion: z.string().min(1),
});

export const followupRecommendationOutputSchema = z.object({
  reasoning: z.string().min(1),
  suggestedTiming: z.string().min(1),
  draftMessage: z.string().min(1),
});

export const proposalNarrativeOutputSchema = z.object({
  sectionTitle: z.string().min(1),
  narrative: z.string().min(1),
});

export const dailyBriefOutputSchema = z.object({
  headline: z.string().min(1),
  bullets: z.array(
    z.object({
      priority: z.enum(["high", "medium", "low"]),
      summary: z.string().min(1),
      link: z.string().min(1),
    }),
  ),
});

/**
 * Ensures AI proposal narratives never invent prices, fees, or currency amounts.
 */
export function stripInventedPrices(text: string): string {
  return text
    .replace(/৳\s?[\d,]+(?:\.\d+)?(?:\s?(?:L|Cr|K|lac|lakh|crore))?/gi, "[pricing in Investment section]")
    .replace(/\b(?:BDT|USD|TK|Taka)\s?[\d,]+(?:\.\d+)?/gi, "[pricing in Investment section]")
    .replace(/\$\s?[\d,]+(?:\.\d+)?/g, "[pricing in Investment section]");
}

export type CommunicationDraftOutput = z.infer<typeof communicationDraftOutputSchema>;
export type CompanyResearchOutput = z.infer<typeof companyResearchOutputSchema>;
export type SalesCoachOutput = z.infer<typeof salesCoachOutputSchema>;
export type FollowupRecommendationOutput = z.infer<typeof followupRecommendationOutputSchema>;
export type ProposalNarrativeOutput = z.infer<typeof proposalNarrativeOutputSchema>;
export type DailyBriefOutput = z.infer<typeof dailyBriefOutputSchema>;
