// npm run db:test:reset — applies migrations to the TEST database only (dealpilot_ai_test).
import "dotenv/config";
import { execSync } from "node:child_process";

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl || !/_test(\?|$)/.test(new URL(testUrl).pathname + (new URL(testUrl).search || ""))) {
  console.error("TEST_DATABASE_URL must point to a database whose name ends with _test. Refusing to run.");
  process.exit(1);
}
execSync("npx prisma migrate reset --force", {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: testUrl },
});
