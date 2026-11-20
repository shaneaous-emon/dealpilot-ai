"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireOrgContext } from "@/lib/org-context";
import { ok, toActionError, type ActionResult } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  acceptInvitation,
  changeMemberRole,
  deactivateMember,
  inviteMember,
  reactivateMember,
  resendInvitation,
  revokeInvitation,
  updateWorkspace,
} from "./service";
import type {
  AcceptInviteInput,
  ChangeMemberRoleInput,
  InviteMemberInput,
  UpdateWorkspaceInput,
} from "./schemas";

async function getRequestIp(): Promise<string> {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "local";
  return hdrs.get("x-real-ip") ?? "local";
}

export async function updateWorkspaceAction(
  input: UpdateWorkspaceInput,
): Promise<ActionResult<{ id: string; name: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getRequestIp();
    const updated = await updateWorkspace(ctx, input, ip);
    revalidatePath("/settings/workspace");
    revalidatePath("/dashboard");
    return ok({ id: updated.id, name: updated.name });
  } catch (err) {
    return toActionError(err);
  }
}

export async function inviteMemberAction(
  input: InviteMemberInput,
): Promise<ActionResult<{ id: string; email: string; inviteUrl: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getRequestIp();
    if (process.env.DISABLE_RATE_LIMIT !== "true") {
      enforceRateLimit({
        key: `invite:${ctx.organizationId}:${ctx.userId}`,
        limit: 15,
        windowMs: 15 * 60 * 1000,
      });
    }
    const result = await inviteMember(ctx, input, ip);
    revalidatePath("/settings/members");
    revalidatePath("/settings/audit");
    return ok({
      id: result.invitation.id,
      email: result.invitation.email,
      inviteUrl: result.inviteUrl,
    });
  } catch (err) {
    return toActionError(err);
  }
}

export async function resendInvitationAction(
  invitationId: string,
): Promise<ActionResult<{ id: string; inviteUrl: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getRequestIp();
    const result = await resendInvitation(ctx, invitationId, ip);
    revalidatePath("/settings/members");
    return ok({ id: result.invitation.id, inviteUrl: result.inviteUrl });
  } catch (err) {
    return toActionError(err);
  }
}

export async function revokeInvitationAction(
  invitationId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getRequestIp();
    const result = await revokeInvitation(ctx, invitationId, ip);
    revalidatePath("/settings/members");
    return ok({ id: result.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function acceptInvitationAction(
  input: AcceptInviteInput,
): Promise<ActionResult<{ email: string; organizationName: string }>> {
  try {
    const ip = await getRequestIp();
    if (process.env.DISABLE_RATE_LIMIT !== "true") {
      enforceRateLimit({
        key: `accept-invite:${ip}`,
        limit: 10,
        windowMs: 15 * 60 * 1000,
      });
    }
    const result = await acceptInvitation(input, ip);
    return ok({ email: result.email, organizationName: result.organizationName });
  } catch (err) {
    return toActionError(err);
  }
}

export async function changeMemberRoleAction(
  input: ChangeMemberRoleInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getRequestIp();
    const updated = await changeMemberRole(ctx, input, ip);
    revalidatePath("/settings/members");
    revalidatePath("/settings/audit");
    return ok({ id: updated.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function deactivateMemberAction(
  memberId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getRequestIp();
    const updated = await deactivateMember(ctx, memberId, ip);
    revalidatePath("/settings/members");
    revalidatePath("/settings/audit");
    return ok({ id: updated.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function reactivateMemberAction(
  memberId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getRequestIp();
    const updated = await reactivateMember(ctx, memberId, ip);
    revalidatePath("/settings/members");
    revalidatePath("/settings/audit");
    return ok({ id: updated.id });
  } catch (err) {
    return toActionError(err);
  }
}
