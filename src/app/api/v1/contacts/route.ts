import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { createContact, listContacts } from "@/modules/crm/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const url = new URL(request.url);
    const data = await listContacts(ctx, {
      q: url.searchParams.get("q") ?? undefined,
      companyId: url.searchParams.get("companyId") ?? undefined,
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
    const created = await createContact(ctx, body);
    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err);
  }
}
