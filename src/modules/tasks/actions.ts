"use server";

import { revalidatePath } from "next/cache";
import { requireOrgContext } from "@/lib/org-context";
import { ok, toActionError, type ActionResult } from "@/lib/errors";
import { completeTask, createTask, rescheduleTask } from "./service";
import type { CompleteTaskInput, CreateTaskInput, RescheduleTaskInput } from "./schemas";

export async function createTaskAction(
  input: CreateTaskInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const task = await createTask(ctx, input);
    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    revalidatePath("/leads");
    revalidatePath("/deals");
    return ok({ id: task.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function completeTaskAction(
  input: CompleteTaskInput,
): Promise<ActionResult<{ id: string; nextTaskId: string | null }>> {
  try {
    const ctx = await requireOrgContext();
    const res = await completeTask(ctx, input);
    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    revalidatePath("/leads");
    revalidatePath("/deals");
    return ok({ id: res.completed.id, nextTaskId: res.nextTask?.id ?? null });
  } catch (err) {
    return toActionError(err);
  }
}

export async function rescheduleTaskAction(
  input: RescheduleTaskInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const updated = await rescheduleTask(ctx, input);
    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    return ok({ id: updated.id });
  } catch (err) {
    return toActionError(err);
  }
}
