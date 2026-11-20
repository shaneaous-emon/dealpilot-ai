import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { getServerEnv } from "@/lib/env";
import { createVercelMemoryPrismaClient } from "./vercel-memory-client";

// One PrismaClient per server process (avoid exhausting connections during dev hot-reload).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function isLocalhostDbUrl(url: string): boolean {
  return /(@|\/\/)(127\.0\.0\.1|localhost)(:|\/)/.test(url);
}

function createClient(): PrismaClient {
  const dbUrl = getServerEnv().DATABASE_URL;
  if (Boolean(process.env.VERCEL) && isLocalhostDbUrl(dbUrl)) {
    return createVercelMemoryPrismaClient();
  }
  const adapter = new PrismaMariaDb(dbUrl);
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
