import "server-only";
import { prisma } from "@/lib/db/client";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { hasPermission, requirePermission, type OrgContext } from "@/lib/permissions";
import {
  completeTaskSchema,
  createTaskSchema,
  rescheduleTaskSchema,
  type CompleteTaskInput,
  type CreateTaskInput,
  type RescheduleTaskInput,
} from "./schemas";

type DbTx = Prisma.TransactionClient | PrismaClient;

export async function syncNextFollowUp(
  db: DbTx,
  organizationId: string,
  relatedEntityType?: string | null,
  relatedEntityId?: string | null,
) {
  if (!relatedEntityType || !relatedEntityId) return;
  if (relatedEntityType !== "lead" && relatedEntityType !== "deal") return;

  const earliest = await db.task.findFirst({
    where: {
      organizationId,
      relatedEntityType,
      relatedEntityId,
      status: { in: ["open", "in_progress"] },
    },
    orderBy: { dueAt: "asc" },
  });

  if (relatedEntityType === "lead") {
    await db.lead.updateMany({
      where: { id: relatedEntityId, organizationId },
      data: { nextFollowUpAt: earliest?.dueAt ?? null },
    });
  } else {
    await db.deal.updateMany({
      where: { id: relatedEntityId, organizationId },
      data: {
        nextAction: earliest?.title ?? null,
        nextActionAt: earliest?.dueAt ?? null,
      },
    });
  }
}

export async function listTasks(
  ctx: OrgContext,
  view: "my" | "team" | "overdue" | "completed" = "my",
  db: PrismaClient = prisma,
  now = new Date(),
) {
  const canTeam = hasPermission(ctx, "tasks.read_team");
  const baseWhere: Prisma.TaskWhereInput = {
    organizationId: ctx.organizationId,
    ...(view === "team" && canTeam ? {} : { assignedToId: ctx.userId }),
  };

  if (view === "overdue") {
    baseWhere.status = { in: ["open", "in_progress"] };
    baseWhere.dueAt = { lt: now };
  } else if (view === "completed") {
    baseWhere.status = "completed";
  } else {
    baseWhere.status = { in: ["open", "in_progress"] };
  }

  return db.task.findMany({
    where: baseWhere,
    include: {
      assignedTo: { select: { id: true, name: true } },
    },
    orderBy: [{ dueAt: view === "completed" ? "desc" : "asc" }],
    take: 200,
  });
}

export async function createTask(
  ctx: OrgContext,
  rawInput: CreateTaskInput,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "tasks.write");
  const input = createTaskSchema.parse(rawInput);

  const assigneeId =
    input.assignedToId && hasPermission(ctx, "tasks.read_team")
      ? input.assignedToId
      : ctx.userId;

  let resolvedCompanyId = input.companyId ?? null;
  if (!resolvedCompanyId && input.relatedEntityType && input.relatedEntityId) {
    if (input.relatedEntityType === "company") resolvedCompanyId = input.relatedEntityId;
    else if (input.relatedEntityType === "lead") {
      const l = await db.lead.findFirst({
        where: { id: input.relatedEntityId, organizationId: ctx.organizationId },
        select: { companyId: true },
      });
      resolvedCompanyId = l?.companyId ?? null;
    } else if (input.relatedEntityType === "deal") {
      const d = await db.deal.findFirst({
        where: { id: input.relatedEntityId, organizationId: ctx.organizationId },
        select: { companyId: true },
      });
      resolvedCompanyId = d?.companyId ?? null;
    }
  }

  return db.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        organizationId: ctx.organizationId,
        title: input.title,
        description: input.description || null,
        type: input.type,
        assignedToId: assigneeId,
        createdById: ctx.userId,
        dueAt: new Date(input.dueAt),
        reminderAt: input.reminderAt ? new Date(input.reminderAt) : null,
        priority: input.priority,
        relatedEntityType: input.relatedEntityType || null,
        relatedEntityId: input.relatedEntityId || null,
        companyId: resolvedCompanyId,
        source: "manual",
      },
    });

    await syncNextFollowUp(
      tx,
      ctx.organizationId,
      task.relatedEntityType,
      task.relatedEntityId,
    );

    return task;
  });
}

export async function completeTask(
  ctx: OrgContext,
  rawInput: CompleteTaskInput,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "tasks.write");
  const input = completeTaskSchema.parse(rawInput);

  const task = await db.task.findFirst({
    where: { id: input.taskId, organizationId: ctx.organizationId },
  });
  if (!task) throw new AppError("NOT_FOUND", "Task not found");

  if (task.assignedToId !== ctx.userId && !hasPermission(ctx, "tasks.read_team")) {
    throw new AppError("FORBIDDEN", "You can only complete your own tasks");
  }

  const now = new Date();

  return db.$transaction(async (tx) => {
    const completed = await tx.task.update({
      where: { id: task.id },
      data: { status: "completed", completedAt: now },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        activityType: "task_update",
        relatedEntityType: task.relatedEntityType ?? "company",
        relatedEntityId: task.relatedEntityId ?? task.id,
        companyId: task.companyId,
        subject: `Completed task: ${task.title}`,
        body: input.outcomeNote || null,
        occurredAt: now,
      },
    });

    if (task.relatedEntityType === "lead" && task.relatedEntityId) {
      await tx.lead.updateMany({
        where: { id: task.relatedEntityId, organizationId: ctx.organizationId },
        data: { lastActivityAt: now },
      });
    } else if (task.relatedEntityType === "deal" && task.relatedEntityId) {
      await tx.deal.updateMany({
        where: { id: task.relatedEntityId, organizationId: ctx.organizationId },
        data: { lastActivityAt: now },
      });
    }

    let nextTask = null;
    if (input.nextFollowUpDueAt) {
      nextTask = await tx.task.create({
        data: {
          organizationId: ctx.organizationId,
          title: input.nextFollowUpTitle?.trim() || `Follow-up: ${task.title}`,
          type: task.type,
          assignedToId: task.assignedToId,
          createdById: ctx.userId,
          dueAt: new Date(input.nextFollowUpDueAt),
          priority: task.priority,
          relatedEntityType: task.relatedEntityType,
          relatedEntityId: task.relatedEntityId,
          companyId: task.companyId,
          source: "manual",
        },
      });
    }

    await syncNextFollowUp(
      tx,
      ctx.organizationId,
      task.relatedEntityType,
      task.relatedEntityId,
    );

    return { completed, nextTask };
  });
}

export async function rescheduleTask(
  ctx: OrgContext,
  rawInput: RescheduleTaskInput,
  db: PrismaClient = prisma,
) {
  requirePermission(ctx, "tasks.write");
  const input = rescheduleTaskSchema.parse(rawInput);

  const task = await db.task.findFirst({
    where: { id: input.taskId, organizationId: ctx.organizationId },
  });
  if (!task) throw new AppError("NOT_FOUND", "Task not found");

  return db.$transaction(async (tx) => {
    const updated = await tx.task.update({
      where: { id: task.id },
      data: { dueAt: new Date(input.dueAt) },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        activityType: "task_update",
        relatedEntityType: task.relatedEntityType ?? "company",
        relatedEntityId: task.relatedEntityId ?? task.id,
        companyId: task.companyId,
        subject: `Rescheduled task: ${task.title}`,
      },
    });

    await syncNextFollowUp(
      tx,
      ctx.organizationId,
      task.relatedEntityType,
      task.relatedEntityId,
    );

    return updated;
  });
}
