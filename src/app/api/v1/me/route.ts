import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    return jsonOk({
      user: ctx.user,
      organization: ctx.organization,
      role: { key: ctx.roleKey, name: ctx.roleName },
      permissions: Array.from(ctx.permissions),
    });
  } catch (err) {
    return jsonError(err);
  }
}
