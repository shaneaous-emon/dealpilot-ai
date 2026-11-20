"use server";

import { revalidatePath } from "next/cache";
import { requireOrgContext } from "@/lib/org-context";
import { ok, toActionError, type ActionResult } from "@/lib/errors";
import { logActivity, type LogActivityInput } from "./service";

export async function logActivityAction(
  input: LogActivityInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const activity = await logActivity(ctx, input);
    revalidatePath(`/companies/${activity.companyId ?? ""}`);
    revalidatePath(`/leads/${input.relatedEntityId}`);
    revalidatePath(`/deals/${input.relatedEntityId}`);
    revalidatePath("/dashboard");
    return ok({ id: activity.id });
  } catch (err) {
    return toActionError(err);
  }
}
