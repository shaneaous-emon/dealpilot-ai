import "server-only";
import { prisma } from "@/lib/db/client";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { requirePermission, type OrgContext } from "@/lib/permissions";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  getActiveAiProvider,
  resolveModelId,
  type AiGenerateRequest,
  type AiProvider,
} from "./provider";

export async function runAiTask<T>(
  ctx: OrgContext,
  opts: AiGenerateRequest<T> & {
    promptVersion: string;
    contextType?: string;
    contextId?: string;
    inputSummary?: string;
  },
  deps?: { provider?: AiProvider; db?: PrismaClient; now?: Date },
) {
  requirePermission(ctx, "ai.use");
  if (!ctx.organization.settings.aiEnabled) {
    throw new AppError("FORBIDDEN", "AI features are currently disabled in Workspace Settings.");
  }

  const db = deps?.db ?? prisma;
  const now = deps?.now ?? new Date();
  const provider = deps?.provider ?? getActiveAiProvider();

  if (process.env.DISABLE_RATE_LIMIT !== "true") {
    enforceRateLimit({
      key: `ai:${ctx.organizationId}:${ctx.userId}`,
      limit: 30,
      windowMs: 60 * 1000,
      now: now.getTime(),
    });
  }

  // Enforce per-user daily quota
  const dailyLimit = Number(process.env.AI_DAILY_LIMIT_PER_USER ?? "100") || 100;
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const usedToday = await db.aiUsageLog.count({
    where: {
      organizationId: ctx.organizationId,
      userId: ctx.userId,
      status: "success",
      createdAt: { gte: dayStart },
    },
  });

  if (usedToday >= dailyLimit) {
    await db.aiUsageLog.create({
      data: {
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        taskKey: opts.taskKey,
        provider: provider.name,
        model: resolveModelId(opts.tier),
        status: "quota_blocked",
        errorCode: "DAILY_LIMIT_REACHED",
      },
    });
    throw new AppError(
      "RATE_LIMITED",
      `Daily AI limit (${dailyLimit}) reached. You can continue using CRM and manual templates.`,
    );
  }

  try {
    const result = await provider.generateStructured(opts);

    await db.aiUsageLog.create({
      data: {
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        taskKey: opts.taskKey,
        provider: result.provider,
        model: result.model,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        latencyMs: result.latencyMs,
        status: "success",
      },
    });

    const generation = await db.aiGeneration.create({
      data: {
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        taskKey: opts.taskKey,
        contextType: opts.contextType ?? null,
        contextId: opts.contextId ?? null,
        inputSummary: opts.inputSummary ?? null,
        outputJson: result.data as unknown as Prisma.InputJsonValue,
        status: "draft",
        promptVersion: opts.promptVersion,
        provider: result.provider,
        model: result.model,
      },
    });

    return {
      generationId: generation.id,
      provider: result.provider,
      model: result.model,
      createdAt: generation.createdAt,
      data: result.data,
    };
  } catch (err) {
    await db.aiUsageLog.create({
      data: {
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        taskKey: opts.taskKey,
        provider: provider.name,
        model: resolveModelId(opts.tier),
        status: "error",
        errorCode: err instanceof AppError ? err.code : "PROVIDER_ERROR",
      },
    });
    throw err;
  }
}
