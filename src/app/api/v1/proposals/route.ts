import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { createProposalFromDeal, listProposals } from "@/modules/proposals/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const items = await listProposals(ctx);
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
    const created = await createProposalFromDeal(ctx, body);
    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err);
  }
}
