import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import {
  changeMemberRole,
  deactivateMember,
  reactivateMember,
} from "@/modules/workspace/service";
import { AppError } from "@/lib/errors";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const { id } = await context.params;
    const body = (await request.json()) as {
      action?: "change_role" | "deactivate" | "reactivate";
      roleKey?: string;
    };
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

    if (body.action === "deactivate") {
      const updated = await deactivateMember(ctx, id, ip);
      return jsonOk(updated);
    }
    if (body.action === "reactivate") {
      const updated = await reactivateMember(ctx, id, ip);
      return jsonOk(updated);
    }
    if (body.action === "change_role" && body.roleKey) {
      const updated = await changeMemberRole(
        ctx,
        { memberId: id, roleKey: body.roleKey as Parameters<typeof changeMemberRole>[1]["roleKey"] },
        ip,
      );
      return jsonOk(updated);
    }
    throw new AppError("VALIDATION_ERROR", "Unsupported member action");
  } catch (err) {
    return jsonError(err);
  }
}
