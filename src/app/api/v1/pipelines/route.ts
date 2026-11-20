import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { ensureDefaultPipeline, getPipelineBoard } from "@/modules/sales/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const url = new URL(request.url);
    if (url.searchParams.get("board") === "true") {
      const board = await getPipelineBoard(ctx, {
        ownerId: url.searchParams.get("ownerId") ?? undefined,
        q: url.searchParams.get("q") ?? undefined,
      });
      return jsonOk(board);
    }
    const pipeline = await ensureDefaultPipeline(ctx);
    return jsonOk(pipeline);
  } catch (err) {
    return jsonError(err);
  }
}
