"use server";

import { revalidatePath } from "next/cache";
import { requireOrgContext } from "@/lib/org-context";
import { ok, toActionError, type ActionResult } from "@/lib/errors";
import { markAllNotificationsRead } from "./service";

export async function markAllNotificationsReadAction(): Promise<ActionResult<{ ok: true }>> {
  try {
    const ctx = await requireOrgContext();
    await markAllNotificationsRead(ctx);
    revalidatePath("/dashboard");
    return ok({ ok: true });
  } catch (err) {
    return toActionError(err);
  }
}
