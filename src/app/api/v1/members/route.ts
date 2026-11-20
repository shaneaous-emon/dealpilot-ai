import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { listMembers } from "@/modules/workspace/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const members = await listMembers(ctx);
    return jsonOk(members);
  } catch (err) {
    return jsonError(err);
  }
}
