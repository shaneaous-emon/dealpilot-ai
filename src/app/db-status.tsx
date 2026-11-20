import { connection } from "next/server";
import { checkDatabase } from "@/lib/db/health";

// Request-time database check (rendered inside <Suspense> on the home page).
export async function DbStatus() {
  await connection();
  const db = await checkDatabase();
  return db.ok ? (
    <span className="font-medium text-green-700">Connected · {db.latencyMs} ms</span>
  ) : (
    <span className="font-medium text-red-700">Not connected — {db.error}</span>
  );
}
