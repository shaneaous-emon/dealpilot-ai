"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireOrgContext } from "@/lib/org-context";
import { ok, toActionError, type ActionResult } from "@/lib/errors";
import type { AutomationConfig } from "@/lib/permissions";
import { updateAutomationConfig } from "./service";

export async function updateAutomationConfigAction(
  input: AutomationConfig,
): Promise<ActionResult<AutomationConfig>> {
  try {
    const ctx = await requireOrgContext();
    const hdrs = await headers();
    const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const saved = await updateAutomationConfig(ctx, input, ip);
    revalidatePath("/settings/automations");
    return ok(saved);
  } catch (err) {
    return toActionError(err);
  }
}
