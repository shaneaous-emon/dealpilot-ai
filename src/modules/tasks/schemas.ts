import { z } from "zod";

export const TASK_TYPES = [
  "follow_up",
  "call",
  "email",
  "whatsapp",
  "meeting",
  "proposal_prep",
  "proposal_submission",
  "internal",
  "requirement_collection",
  "other",
] as const;

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, "Task title is required").max(255),
  description: z.string().trim().max(2000).optional().nullable(),
  type: z.enum(TASK_TYPES).default("follow_up"),
  assignedToId: z.string().optional().nullable(),
  dueAt: z.string(),
  reminderAt: z.string().optional().nullable(),
  priority: z.enum(["high", "medium", "low"]).default("medium"),
  relatedEntityType: z.enum(["company", "contact", "lead", "deal"]).optional().nullable(),
  relatedEntityId: z.string().uuid().optional().nullable(),
  companyId: z.string().uuid().optional().nullable(),
});

export const completeTaskSchema = z.object({
  taskId: z.string().uuid(),
  outcomeNote: z.string().trim().max(2000).optional().nullable(),
  nextFollowUpTitle: z.string().trim().max(255).optional().nullable(),
  nextFollowUpDueAt: z.string().optional().nullable(),
});

export const rescheduleTaskSchema = z.object({
  taskId: z.string().uuid(),
  dueAt: z.string(),
});

export type CreateTaskInput = z.input<typeof createTaskSchema>;
export type CompleteTaskInput = z.input<typeof completeTaskSchema>;
export type RescheduleTaskInput = z.input<typeof rescheduleTaskSchema>;
