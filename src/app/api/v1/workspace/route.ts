import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { getWorkspace, updateWorkspace } from "@/modules/workspace/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const workspace = await getWorkspace(ctx);
    return jsonOk(workspace);
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const body = await request.json();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const updated = await updateWorkspace(ctx, body, ip);
    return jsonOk(updated);
  } catch (err) {
    return jsonError(err);
  }
}
