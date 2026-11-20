"use server";

import { revalidatePath } from "next/cache";
import { requireOrgContext } from "@/lib/org-context";
import { ok, toActionError, type ActionResult } from "@/lib/errors";
import { completeMeeting, createMeeting } from "./service";

export async function createMeetingAction(
  input: Parameters<typeof createMeeting>[1],
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const meeting = await createMeeting(ctx, input);
    revalidatePath("/meetings");
    revalidatePath("/dashboard");
    return ok({ id: meeting.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function completeMeetingAction(
  input: Parameters<typeof completeMeeting>[1],
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const res = await completeMeeting(ctx, input);
    revalidatePath("/meetings");
    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    return ok({ id: res.meeting.id });
  } catch (err) {
    return toActionError(err);
  }
}
