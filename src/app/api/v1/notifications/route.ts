import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { listMyNotifications, markAllNotificationsRead } from "@/modules/notifications/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const data = await listMyNotifications(ctx);
    return jsonOk(data);
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    await markAllNotificationsRead(ctx);
    return jsonOk({ markedRead: true });
  } catch (err) {
    return jsonError(err);
  }
}
