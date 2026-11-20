import { z } from "zod";

export const roleKeySchema = z.enum([
  "owner",
  "sales_manager",
  "bd_executive",
  "presales",
  "viewer",
]);

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(2, "Workspace name must be at least 2 characters").max(191),
  timezone: z.string().trim().min(2).max(64),
  defaultCurrency: z
    .string()
    .trim()
    .length(3, "Currency must be a 3-letter ISO code (e.g. BDT)")
    .transform((v) => v.toUpperCase()),
  locale: z.enum(["en", "bn"]).default("en"),
  industry: z.string().trim().max(128).optional().nullable(),
  aiEnabled: z.boolean(),
  bdVisibility: z.enum(["own", "all"]),
  vatPercent: z.coerce.number().min(0).max(100),
  proposalPrefix: z.string().trim().min(2).max(24),
  staleDealDays: z.coerce.number().int().min(1).max(365),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
  roleKey: roleKeySchema,
});

export const acceptInviteSchema = z.object({
  token: z.string().trim().min(16, "Invalid invitation token"),
  name: z.string().trim().min(2, "Please enter your full name").max(191),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const changeMemberRoleSchema = z.object({
  memberId: z.string().uuid("Invalid member ID"),
  roleKey: roleKeySchema,
});

export const memberIdSchema = z.object({
  memberId: z.string().uuid("Invalid member ID"),
});

export const invitationIdSchema = z.object({
  invitationId: z.string().uuid("Invalid invitation ID"),
});

export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
export type ChangeMemberRoleInput = z.infer<typeof changeMemberRoleSchema>;
