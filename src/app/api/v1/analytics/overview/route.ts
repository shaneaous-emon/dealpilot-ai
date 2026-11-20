import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { getMetricsOverview } from "@/modules/analytics/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const url = new URL(request.url);
    const scope = url.searchParams.get("scope") === "personal" ? "personal" : "team";
    const period = (url.searchParams.get("period") ?? "this_month") as
      | "this_month"
      | "last_month"
      | "this_quarter"
      | "all";
    const overview = await getMetricsOverview(ctx, { scope, period });
    return jsonOk(overview);
  } catch (err) {
    return jsonError(err);
  }
}
