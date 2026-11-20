import { connection } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError, jsonOk } from "@/lib/http";
import { createTask, listTasks } from "@/modules/tasks/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const view = (new URL(request.url).searchParams.get("view") ?? "my") as
      | "my"
      | "team"
      | "overdue"
      | "completed";
    const tasks = await listTasks(ctx, view);
    return jsonOk(tasks);
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const body = await request.json();
    const created = await createTask(ctx, body);
    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err);
  }
}
