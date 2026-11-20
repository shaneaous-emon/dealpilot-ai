import "server-only";
import { prisma } from "@/lib/db/client";

export type DbHealth = { ok: true; latencyMs: number } | { ok: false; error: string };

export async function checkDatabase(): Promise<DbHealth> {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, latencyMs: Date.now() - started };
  } catch (err) {
    // Never leak connection strings or credentials in the response.
    const message = err instanceof Error ? err.message.split("\n")[0] : "Unknown error";
    return { ok: false, error: message.replace(/mysql:\/\/[^\s]+/g, "mysql://***") };
  }
}
