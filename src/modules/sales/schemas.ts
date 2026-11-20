import { z } from "zod";

export const LOSS_REASONS = [
  "Price",
  "Timeline",
  "Chose competitor",
  "No budget",
  "No response",
  "Requirement changed",
  "Other",
] as const;

export const createDealSchema = z.object({
  name: z.string().trim().min(2, "Deal name is required").max(191),
  companyId: z.string().uuid("Company is required"),
  primaryContactId: z.string().uuid().optional().nullable(),
  ownerId: z.string().optional().nullable(),
  stageId: z.string().uuid().optional().nullable(),
  amount: z.coerce.number().min(0, "Amount cannot be negative").default(0),
  probability: z.coerce.number().int().min(0).max(100).optional(),
  expectedCloseDate: z.string().optional().nullable(),
  serviceCategoryId: z.string().uuid().optional().nullable(),
  nextAction: z.string().trim().max(255).optional().nullable(),
  nextActionAt: z.string().optional().nullable(),
  requirements: z
    .object({
      problem: z.string().optional(),
      scope: z.string().optional(),
      technical: z.string().optional(),
      budget: z.string().optional(),
      timeline: z.string().optional(),
      decisionCriteria: z.string().optional(),
    })
    .optional(),
});

export const updateDealSchema = createDealSchema.partial().extend({
  expectedVersion: z.number().int().optional(),
});

export const convertLeadToDealSchema = z.object({
  leadId: z.string().uuid(),
  dealName: z.string().trim().min(2).max(191).optional(),
  amount: z.coerce.number().min(0).optional(),
  expectedCloseDate: z.string().optional().nullable(),
});

export const updateDealStageSchema = z.object({
  dealId: z.string().uuid(),
  toStageId: z.string().uuid(),
  finalAmount: z.coerce.number().min(0).optional().nullable(),
  closedAt: z.string().optional().nullable(),
  lossReason: z.string().trim().max(1000).optional().nullable(),
});

export const upsertCommercialsSchema = z.object({
  dealId: z.string().uuid(),
  approvedAmount: z.coerce.number().min(0).optional().nullable(),
  discount: z.coerce.number().min(0).optional().nullable(),
  internalCost: z.coerce.number().min(0).optional().nullable(),
  marginNote: z.string().trim().max(2000).optional().nullable(),
});

export const upsertTargetSchema = z.object({
  userId: z.string().optional().nullable(), // null = team target
  periodType: z.enum(["month", "quarter"]).default("month"),
  periodStart: z.string(),
  periodEnd: z.string(),
  targetAmount: z.coerce.number().min(0),
  targetMeetings: z.coerce.number().int().min(0).default(0),
  targetProposals: z.coerce.number().int().min(0).default(0),
});

export const updateStageSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(128),
  probabilityDefault: z.coerce.number().int().min(0).max(100),
  sortOrder: z.coerce.number().int().min(1),
});

export type CreateDealInput = z.infer<typeof createDealSchema>;
export type UpdateDealInput = z.infer<typeof updateDealSchema>;
export type ConvertLeadToDealInput = z.infer<typeof convertLeadToDealSchema>;
export type UpdateDealStageInput = z.infer<typeof updateDealStageSchema>;
export type UpsertCommercialsInput = z.infer<typeof upsertCommercialsSchema>;
export type UpsertTargetInput = z.infer<typeof upsertTargetSchema>;
