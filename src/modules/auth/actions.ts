"use server";

import { getDevResetLink } from "@/lib/auth/server";
import { ok, type ActionResult } from "@/lib/errors";

export async function fetchDevResetLinkAction(
  email: string,
): Promise<ActionResult<{ url: string | null }>> {
  if (process.env.NODE_ENV === "production") {
    return ok({ url: null });
  }
  return ok({ url: getDevResetLink(email) });
}
