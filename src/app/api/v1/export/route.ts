import { connection, NextResponse } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError } from "@/lib/http";
import { exportLeadsCsv } from "@/modules/crm/service";

export async function GET(request: Request) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const url = new URL(request.url);
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const csv = await exportLeadsCsv(
      ctx,
      {
        status: url.searchParams.get("status") ?? undefined,
        health: url.searchParams.get("health") ?? undefined,
        q: url.searchParams.get("q") ?? undefined,
      },
      ip,
    );

    const filename = `dealpilot-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
