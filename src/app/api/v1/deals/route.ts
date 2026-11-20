import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { createDeal, listDeals } from "@/modules/sales/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const url = new URL(request.url);
    const deals = await listDeals(ctx, {
      q: url.searchParams.get("q") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      stageId: url.searchParams.get("stageId") ?? undefined,
      ownerId: url.searchParams.get("ownerId") ?? undefined,
    });
    return jsonOk(deals);
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const body = await request.json();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const created = await createDeal(ctx, body, ip);
    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err);
  }
}
