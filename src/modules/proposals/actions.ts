"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireOrgContext } from "@/lib/org-context";
import { ok, toActionError, type ActionResult } from "@/lib/errors";
import {
  createProposalFromDeal,
  decideProposalApproval,
  generateProposalSectionWithAi,
  markProposalSent,
  submitProposalForApproval,
  updateProposal,
} from "./service";

async function getIp() {
  const hdrs = await headers();
  return hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

export async function createProposalFromDealAction(input: {
  dealId: string;
  templateId?: string | null;
  title?: string;
}): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const created = await createProposalFromDeal(ctx, input);
    revalidatePath("/proposals");
    revalidatePath(`/deals/${input.dealId}`);
    return ok({ id: created.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateProposalAction(
  input: Parameters<typeof updateProposal>[1],
): Promise<ActionResult<{ id: string; version: number; createdNewVersion: boolean }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    const updated = await updateProposal(ctx, input, ip);
    revalidatePath("/proposals");
    revalidatePath(`/proposals/${updated.id}`);
    return ok({
      id: updated.id,
      version: updated.version,
      createdNewVersion: updated.id !== input.proposalId,
    });
  } catch (err) {
    return toActionError(err);
  }
}

export async function generateProposalSectionAction(
  proposalId: string,
  sectionKey: string,
) {
  try {
    const ctx = await requireOrgContext();
    const res = await generateProposalSectionWithAi(ctx, proposalId, sectionKey);
    return ok(res);
  } catch (err) {
    return toActionError(err);
  }
}

export async function submitProposalAction(
  proposalId: string,
): Promise<ActionResult<{ status: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    const res = await submitProposalForApproval(ctx, proposalId, ip);
    revalidatePath("/proposals");
    revalidatePath(`/proposals/${proposalId}`);
    return ok({ status: res.status });
  } catch (err) {
    return toActionError(err);
  }
}

export async function decideProposalApprovalAction(input: {
  proposalId: string;
  decision: "approved" | "rejected";
  comment?: string | null;
}): Promise<ActionResult<{ status: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    const res = await decideProposalApproval(ctx, input, ip);
    revalidatePath("/proposals");
    revalidatePath(`/proposals/${input.proposalId}`);
    return ok({ status: res.status });
  } catch (err) {
    return toActionError(err);
  }
}

export async function markProposalSentAction(
  proposalId: string,
): Promise<ActionResult<{ status: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    const res = await markProposalSent(ctx, proposalId, ip);
    revalidatePath("/proposals");
    revalidatePath(`/proposals/${proposalId}`);
    revalidatePath("/tasks");
    return ok({ status: res.status });
  } catch (err) {
    return toActionError(err);
  }
}
