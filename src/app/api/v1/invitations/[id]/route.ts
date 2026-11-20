import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { revokeInvitation } from "@/modules/workspace/service";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const { id } = await context.params;
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const revoked = await revokeInvitation(ctx, id, ip);
    return jsonOk(revoked);
  } catch (err) {
    return jsonError(err);
  }
}
