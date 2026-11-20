import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { createMeeting, listMeetings } from "@/modules/meetings/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const items = await listMeetings(ctx);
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
    const created = await createMeeting(ctx, body);
    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err);
  }
}
