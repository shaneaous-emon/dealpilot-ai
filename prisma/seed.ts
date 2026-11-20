// Seed script (Phase 1 will add roles, permissions, default pipeline, first workspace).
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) });

async function main() {
  await prisma.appMeta.upsert({
    where: { key: "schema_phase" },
    create: { key: "schema_phase", value: "0" },
    update: { value: "0" },
  });
  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
