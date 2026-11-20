import { connection, NextResponse } from "next/server";
import { checkDatabase } from "@/lib/db/health";

// GET /api/health — used to confirm the app can reach MySQL (XAMPP locally).
export async function GET() {
  await connection(); // always run at request time (Cache Components)
  const db = await checkDatabase();
  const ok = db.ok;
  return NextResponse.json(
    { ok, app: "dealpilot-ai", time: new Date().toISOString(), db },
    { status: ok ? 200 : 503 },
  );
}
