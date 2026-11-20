import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { inviteMember, listInvitations } from "@/modules/workspace/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const invitations = await listInvitations(ctx);
    return jsonOk(invitations);
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const body = await request.json();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const result = await inviteMember(ctx, body, ip);
    return jsonOk(
      {
        id: result.invitation.id,
        email: result.invitation.email,
        role: result.invitation.role,
        expiresAt: result.invitation.expiresAt,
        inviteUrl: result.inviteUrl,
      },
      201,
    );
  } catch (err) {
    return jsonError(err);
  }
}
