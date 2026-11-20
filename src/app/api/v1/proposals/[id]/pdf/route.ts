import { connection, NextResponse } from "next/server";
import { requireOrgContext } from "@/lib/org-context";
import { jsonError } from "@/lib/http";
import { exportProposalPdf } from "@/modules/proposals/service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  try {
    const ctx = await requireOrgContext(request);
    const { id } = await context.params;
    const { buffer, filename } = await exportProposalPdf(ctx, id);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
