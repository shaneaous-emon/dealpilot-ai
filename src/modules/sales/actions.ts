"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireOrgContext } from "@/lib/org-context";
import { ok, toActionError, type ActionResult } from "@/lib/errors";
import {
  convertLeadToDeal,
  createDeal,
  updateDeal,
  updateDealStage,
  updatePipelineStages,
  upsertDealCommercials,
  upsertSalesTarget,
} from "./service";
import type {
  ConvertLeadToDealInput,
  CreateDealInput,
  UpdateDealInput,
  UpdateDealStageInput,
  UpsertCommercialsInput,
  UpsertTargetInput,
} from "./schemas";

async function getIp() {
  const hdrs = await headers();
  return hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

export async function createDealAction(
  input: CreateDealInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    const deal = await createDeal(ctx, input, ip);
    revalidatePath("/pipeline");
    revalidatePath("/deals");
    revalidatePath("/dashboard");
    return ok({ id: deal.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function convertLeadToDealAction(
  input: ConvertLeadToDealInput,
): Promise<ActionResult<{ dealId: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    const deal = await convertLeadToDeal(ctx, input, ip);
    revalidatePath("/leads");
    revalidatePath(`/leads/${input.leadId}`);
    revalidatePath("/pipeline");
    revalidatePath("/deals");
    revalidatePath("/dashboard");
    return ok({ dealId: deal.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateDealAction(
  id: string,
  input: UpdateDealInput,
): Promise<ActionResult<{ id: string; version: number }>> {
  try {
    const ctx = await requireOrgContext();
    const updated = await updateDeal(ctx, id, input);
    revalidatePath("/pipeline");
    revalidatePath("/deals");
    revalidatePath(`/deals/${id}`);
    return ok({ id: updated.id, version: updated.version });
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateDealStageAction(
  input: UpdateDealStageInput,
): Promise<ActionResult<{ id: string; status: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    const updated = await updateDealStage(ctx, input, ip);
    revalidatePath("/pipeline");
    revalidatePath("/deals");
    revalidatePath(`/deals/${input.dealId}`);
    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    return ok({ id: updated.id, status: updated.status });
  } catch (err) {
    return toActionError(err);
  }
}

export async function upsertDealCommercialsAction(
  input: UpsertCommercialsInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    const res = await upsertDealCommercials(ctx, input, ip);
    revalidatePath(`/deals/${input.dealId}`);
    return ok({ id: res.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function updatePipelineStagesAction(
  stages: { id: string; name: string; probabilityDefault: number; sortOrder: number }[],
): Promise<ActionResult<{ saved: boolean }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    await updatePipelineStages(ctx, stages, ip);
    revalidatePath("/pipeline");
    revalidatePath("/settings/pipeline");
    return ok({ saved: true });
  } catch (err) {
    return toActionError(err);
  }
}

export async function upsertSalesTargetAction(
  input: UpsertTargetInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const target = await upsertSalesTarget(ctx, input);
    revalidatePath("/targets");
    revalidatePath("/dashboard");
    return ok({ id: target.id });
  } catch (err) {
    return toActionError(err);
  }
}
