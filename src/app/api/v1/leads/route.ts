import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { listLeads, quickCreateLead } from "@/modules/crm/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const url = new URL(request.url);
    const data = await listLeads(ctx, {
      q: url.searchParams.get("q") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      health: url.searchParams.get("health") ?? undefined,
      ownerId: url.searchParams.get("ownerId") ?? undefined,
      sourceId: url.searchParams.get("sourceId") ?? undefined,
      noNextAction: url.searchParams.get("noNextAction") === "true",
      overdue: url.searchParams.get("overdue") === "true",
    });
    return jsonOk(data);
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const body = await request.json();
    const created = await quickCreateLead(ctx, body);
    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err);
  }
}
