"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireOrgContext } from "@/lib/org-context";
import { ok, toActionError, type ActionResult } from "@/lib/errors";
import {
  approveResearchReport,
  createKnowledgeDocument,
  generateCommunicationDraft,
  generateSalesCoach,
  runCompanyResearch,
  toggleKnowledgeDocumentStatus,
  updateAiSettings,
} from "./service";

async function getIp() {
  const hdrs = await headers();
  return hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

export async function generateCommunicationDraftAction(
  input: Parameters<typeof generateCommunicationDraft>[1],
) {
  try {
    const ctx = await requireOrgContext();
    const res = await generateCommunicationDraft(ctx, input);
    return ok(res);
  } catch (err) {
    return toActionError(err);
  }
}

export async function runCompanyResearchAction(
  input: Parameters<typeof runCompanyResearch>[1],
) {
  try {
    const ctx = await requireOrgContext();
    const res = await runCompanyResearch(ctx, input);
    revalidatePath(`/companies/${input.companyId}`);
    return ok(res);
  } catch (err) {
    return toActionError(err);
  }
}

export async function approveResearchReportAction(reportId: string): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const res = await approveResearchReport(ctx, reportId);
    revalidatePath(`/companies/${res.companyId}`);
    return ok({ id: res.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function generateSalesCoachAction(
  input: Parameters<typeof generateSalesCoach>[1],
) {
  try {
    const ctx = await requireOrgContext();
    const res = await generateSalesCoach(ctx, input);
    return ok(res);
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateAiSettingsAction(input: {
  aiEnabled: boolean;
  sensitiveDataGuard: boolean;
}): Promise<ActionResult<{ saved: boolean }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    await updateAiSettings(ctx, input, ip);
    revalidatePath("/settings/ai");
    return ok({ saved: true });
  } catch (err) {
    return toActionError(err);
  }
}

export async function createKnowledgeDocumentAction(input: {
  title: string;
  category: string;
  content: string;
  approveImmediately?: boolean;
}): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const doc = await createKnowledgeDocument(ctx, input);
    revalidatePath("/settings/knowledge");
    return ok({ id: doc.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function toggleKnowledgeStatusAction(
  id: string,
  status: "draft" | "approved",
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    await toggleKnowledgeDocumentStatus(ctx, id, status);
    revalidatePath("/settings/knowledge");
    return ok({ id });
  } catch (err) {
    return toActionError(err);
  }
}
