// Background worker (reminders, overdue tasks, stale deals).
// Run in a separate terminal: npm run worker
import "dotenv/config";
import cron from "node-cron";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";
import { runWorkerCycle } from "../lib/jobs/worker-cycle";

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) });

async function executeCycle() {
  try {
    const summary = await runWorkerCycle(prisma, new Date());
    console.log(
      `[worker] ${new Date().toISOString()} cycle ok — dueSoon=${summary.dueSoonNotified}, overdue=${summary.overdueNotified}, staleDeals=${summary.staleDealsNotified}`,
    );
  } catch (err) {
    console.error("[worker] cycle error:", err);
  }
}

console.log("[worker] DealPilot worker started (every 5 minutes). Press Ctrl+C to stop.");
void executeCycle();

const job = cron.schedule("*/5 * * * *", () => {
  void executeCycle();
});

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, async () => {
    job.stop();
    await prisma.$disconnect();
    console.log("[worker] stopped");
    process.exit(0);
  });
}
