import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { globalSearch } from "@/modules/crm/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? "";
    const results = await globalSearch(ctx, q);
    return jsonOk(results);
  } catch (err) {
    return jsonError(err);
  }
}
