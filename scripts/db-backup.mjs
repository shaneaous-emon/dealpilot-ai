// npm run db:backup — dumps the dev database to backups/<db>_<timestamp>.sql
// On Windows set MYSQLDUMP_PATH in .env (default XAMPP path below).
import "dotenv/config";
import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync, existsSync } from "node:fs";
import path from "node:path";

const url = new URL(process.env.DATABASE_URL ?? "");
const db = url.pathname.replace(/^\//, "");
const defaultDump = process.platform === "win32" ? "C:\\xampp\\mysql\\bin\\mysqldump.exe" : "mysqldump";
const dumpBin = process.env.MYSQLDUMP_PATH || defaultDump;
if (process.platform === "win32" && !existsSync(dumpBin)) {
  console.error(`mysqldump not found at ${dumpBin}. Set MYSQLDUMP_PATH in .env`);
  process.exit(1);
}
mkdirSync("backups", { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const outFile = path.join("backups", `${db}_${stamp}.sql`);
const args = [
  `--host=${url.hostname}`,
  `--port=${url.port || "3306"}`,
  `--user=${decodeURIComponent(url.username)}`,
  "--single-transaction",
  "--routines",
  "--default-character-set=utf8mb4",
  db,
];
const child = spawn(dumpBin, args, {
  env: { ...process.env, MYSQL_PWD: decodeURIComponent(url.password) },
});
child.stdout.pipe(createWriteStream(outFile));
child.stderr.on("data", (d) => process.stderr.write(d));
child.on("close", (code) => {
  if (code === 0) console.log(`Backup written: ${outFile}`);
  else {
    console.error(`mysqldump exited with code ${code}`);
    process.exit(code ?? 1);
  }
});
