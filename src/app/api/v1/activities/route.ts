import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { listTimeline, logActivity } from "@/modules/activities/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const url = new URL(request.url);
    const entityType = (url.searchParams.get("entityType") ?? "company") as
      | "company"
      | "contact"
      | "lead"
      | "deal";
    const entityId = url.searchParams.get("entityId") ?? "";
    const items = await listTimeline(ctx, { entityType, entityId });
    return jsonOk(items);
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const body = await request.json();
    const created = await logActivity(ctx, body);
    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err);
  }
}
