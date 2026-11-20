// Background worker (Phase 4 adds real jobs: reminders, overdue checks, daily brief).
// Run in a separate terminal: npm run worker
import "dotenv/config";

const INTERVAL_MS = 60_000;

function tick() {
  console.log(`[worker] ${new Date().toISOString()} heartbeat — no jobs registered yet (Phase 0)`);
}

console.log("[worker] DealPilot worker started. Press Ctrl+C to stop.");
tick();
const timer = setInterval(tick, INTERVAL_MS);

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    clearInterval(timer);
    console.log("[worker] stopped");
    process.exit(0);
  });
}
