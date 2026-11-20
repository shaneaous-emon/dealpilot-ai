import { z } from "zod";

export const LEAD_STATUSES = [
  "new",
  "contacted",
  "discovery",
  "qualified",
  "nurture",
  "disqualified",
  "converted",
] as const;

export const LEAD_HEALTHS = ["hot", "warm", "cold", "nurture"] as const;

export const PREFERRED_CHANNELS = ["email", "phone", "whatsapp", "linkedin"] as const;

export const createCompanySchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(191),
  website: z.string().trim().max(255).optional().nullable(),
  industryId: z.string().uuid().optional().nullable(),
  sizeBand: z.string().trim().max(64).optional().nullable(),
  country: z.string().trim().max(64).optional().nullable(),
  city: z.string().trim().max(128).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  linkedinUrl: z.string().trim().max(255).optional().nullable(),
  facebookUrl: z.string().trim().max(255).optional().nullable(),
  phone: z.string().trim().max(64).optional().nullable(),
  email: z.string().trim().email().or(z.literal("")).optional().nullable(),
  ownerId: z.string().optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
});

export const updateCompanySchema = createCompanySchema.partial();

export const createContactSchema = z.object({
  companyId: z.string().uuid().optional().nullable(),
  firstName: z.string().trim().min(1, "First name is required").max(128),
  lastName: z.string().trim().max(128).optional().nullable(),
  designation: z.string().trim().max(128).optional().nullable(),
  email: z.string().trim().email().or(z.literal("")).optional().nullable(),
  phone: z.string().trim().max(64).optional().nullable(),
  whatsapp: z.string().trim().max(64).optional().nullable(),
  linkedinUrl: z.string().trim().max(255).optional().nullable(),
  preferredChannel: z.enum(PREFERRED_CHANNELS).optional().nullable(),
  ownerId: z.string().optional().nullable(),
  consentNotes: z.string().trim().max(1000).optional().nullable(),
});

export const updateContactSchema = createContactSchema.partial();

export const quickCreateLeadSchema = z.object({
  companyId: z.string().uuid().optional().nullable(),
  companyName: z.string().trim().min(1, "Company name is required").max(191),
  website: z.string().trim().max(255).optional().nullable(),
  industryId: z.string().uuid().optional().nullable(),
  contactName: z.string().trim().max(191).optional().nullable(),
  designation: z.string().trim().max(128).optional().nullable(),
  phone: z.string().trim().max(64).optional().nullable(),
  email: z.string().trim().email().or(z.literal("")).optional().nullable(),
  sourceId: z.string().uuid().optional().nullable(),
  ownerId: z.string().optional().nullable(),
  health: z.enum(LEAD_HEALTHS).default("warm"),
  estimatedValue: z.coerce.number().min(0).optional().nullable(),
  serviceInterests: z.array(z.string()).optional(),
  nextFollowUpAt: z.string().optional().nullable(),
  needSummary: z.string().trim().max(2000).optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
});

export const updateLeadSchema = z.object({
  status: z.enum(LEAD_STATUSES).optional(),
  health: z.enum(LEAD_HEALTHS).optional(),
  ownerId: z.string().optional(),
  sourceId: z.string().uuid().optional().nullable(),
  primaryContactId: z.string().uuid().optional().nullable(),
  estimatedValue: z.coerce.number().min(0).optional().nullable(),
  serviceInterests: z.array(z.string()).optional(),
  needSummary: z.string().trim().max(2000).optional().nullable(),
  budgetRange: z.string().trim().max(128).optional().nullable(),
  timeline: z.string().trim().max(128).optional().nullable(),
  decisionProcess: z.string().trim().max(2000).optional().nullable(),
  nextFollowUpAt: z.string().optional().nullable(),
  disqualifyReason: z.string().trim().max(1000).optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
});

export const bulkAssignLeadsSchema = z.object({
  leadIds: z.array(z.string().uuid()).min(1, "Select at least one lead"),
  ownerId: z.string().min(1, "Owner is required"),
});

export const importRowSchema = z.object({
  companyName: z.string().trim().min(1, "Company name is required"),
  website: z.string().trim().optional().default(""),
  industry: z.string().trim().optional().default(""),
  contactName: z.string().trim().optional().default(""),
  designation: z.string().trim().optional().default(""),
  phone: z.string().trim().optional().default(""),
  email: z.string().trim().optional().default(""),
  source: z.string().trim().optional().default(""),
  status: z.string().trim().optional().default("new"),
  estimatedValue: z.string().trim().optional().default(""),
  notes: z.string().trim().optional().default(""),
});

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
export type QuickCreateLeadInput = z.infer<typeof quickCreateLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type ImportLeadRow = z.infer<typeof importRowSchema>;
