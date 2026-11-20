import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { updateDealStage } from "@/modules/sales/service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const { id } = await context.params;
    const body = await request.json();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const updated = await updateDealStage(ctx, { ...body, dealId: id }, ip);
    return jsonOk(updated);
  } catch (err) {
    return jsonError(err);
  }
}
