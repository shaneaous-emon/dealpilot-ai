"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireOrgContext } from "@/lib/org-context";
import { ok, toActionError, type ActionResult } from "@/lib/errors";
import {
  archiveCompany,
  archiveContact,
  archiveLead,
  bulkAssignLeads,
  commitLeadImport,
  createCompany,
  createContact,
  findDuplicateCompanies,
  quickCreateLead,
  updateCompany,
  updateContact,
  updateLead,
} from "./service";
import { applyLeadCreatedAutomation } from "@/modules/automations/service";
import type {
  CreateCompanyInput,
  CreateContactInput,
  ImportLeadRow,
  QuickCreateLeadInput,
  UpdateCompanyInput,
  UpdateContactInput,
  UpdateLeadInput,
} from "./schemas";

async function getIp() {
  const hdrs = await headers();
  return hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

export async function checkDuplicatesAction(params: {
  name?: string;
  website?: string;
  email?: string;
  phone?: string;
}) {
  try {
    const ctx = await requireOrgContext();
    const matches = await findDuplicateCompanies(ctx, params);
    return ok(matches);
  } catch (err) {
    return toActionError(err);
  }
}

export async function createCompanyAction(
  input: CreateCompanyInput,
): Promise<ActionResult<{ id: string; name: string }>> {
  try {
    const ctx = await requireOrgContext();
    const company = await createCompany(ctx, input);
    revalidatePath("/companies");
    return ok({ id: company.id, name: company.name });
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateCompanyAction(
  id: string,
  input: UpdateCompanyInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const updated = await updateCompany(ctx, id, input);
    revalidatePath("/companies");
    revalidatePath(`/companies/${id}`);
    return ok({ id: updated.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function archiveCompanyAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    await archiveCompany(ctx, id);
    revalidatePath("/companies");
    return ok({ id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function createContactAction(
  input: CreateContactInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const contact = await createContact(ctx, input);
    revalidatePath("/contacts");
    if (input.companyId) revalidatePath(`/companies/${input.companyId}`);
    return ok({ id: contact.id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateContactAction(
  id: string,
  input: UpdateContactInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    await updateContact(ctx, id, input);
    revalidatePath("/contacts");
    revalidatePath(`/contacts/${id}`);
    return ok({ id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function archiveContactAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    await archiveContact(ctx, id);
    revalidatePath("/contacts");
    return ok({ id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function quickCreateLeadAction(
  input: QuickCreateLeadInput,
): Promise<ActionResult<{ id: string; companyName: string }>> {
  try {
    const ctx = await requireOrgContext();
    const lead = await quickCreateLead(ctx, input);
    await applyLeadCreatedAutomation(ctx, lead.id);
    revalidatePath("/leads");
    revalidatePath("/companies");
    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    return ok({ id: lead.id, companyName: lead.company.name });
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateLeadAction(
  id: string,
  input: UpdateLeadInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    await updateLead(ctx, id, input, ip);
    revalidatePath("/leads");
    revalidatePath(`/leads/${id}`);
    return ok({ id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function bulkAssignLeadsAction(
  leadIds: string[],
  ownerId: string,
): Promise<ActionResult<{ updatedCount: number }>> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    const res = await bulkAssignLeads(ctx, { leadIds, ownerId }, ip);
    revalidatePath("/leads");
    return ok(res);
  } catch (err) {
    return toActionError(err);
  }
}

export async function archiveLeadAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireOrgContext();
    await archiveLead(ctx, id);
    revalidatePath("/leads");
    return ok({ id });
  } catch (err) {
    return toActionError(err);
  }
}

export async function commitLeadImportAction(params: {
  filename: string;
  rows: ImportLeadRow[];
}): Promise<
  ActionResult<{
    batchId: string;
    createdRows: number;
    skippedRows: number;
    errors: { row: number; message: string }[];
  }>
> {
  try {
    const ctx = await requireOrgContext();
    const ip = await getIp();
    const res = await commitLeadImport(ctx, params, ip);
    revalidatePath("/leads");
    revalidatePath("/companies");
    revalidatePath("/contacts");
    return ok({
      batchId: res.batch.id,
      createdRows: res.createdRows,
      skippedRows: res.skippedRows,
      errors: res.errors,
    });
  } catch (err) {
    return toActionError(err);
  }
}
