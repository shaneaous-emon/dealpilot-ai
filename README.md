# DealPilot AI

AI Sales Operating System for Dcastalia's business development team.
Stack: Next.js 16 · TypeScript · Tailwind · Prisma 7 · MySQL/MariaDB (XAMPP) · Better Auth · Gemini.

Full plan: `docs/blueprint/` (also in the Google Doc). Current status: `docs/PROGRESS.md`.

## First-time setup on Windows

1. **Install** Node.js LTS (22 or newer), Git, and XAMPP. Check: `node -v`, `git --version`.
2. **Start MySQL** in the XAMPP Control Panel. Start Apache too if you want phpMyAdmin.
3. **Create the databases.** Open http://localhost/phpmyadmin → SQL tab → run:
   ```sql
   CREATE DATABASE dealpilot_ai CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE dealpilot_ai_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE dealpilot_ai_shadow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'dealpilot_user'@'localhost' IDENTIFIED BY 'CHOOSE_A_STRONG_PASSWORD';
   CREATE USER 'dealpilot_user'@'127.0.0.1' IDENTIFIED BY 'CHOOSE_A_STRONG_PASSWORD';
   GRANT ALL ON dealpilot_ai.* TO 'dealpilot_user'@'localhost';
   GRANT ALL ON dealpilot_ai_test.* TO 'dealpilot_user'@'localhost';
   GRANT ALL ON dealpilot_ai_shadow.* TO 'dealpilot_user'@'localhost';
   GRANT ALL ON dealpilot_ai.* TO 'dealpilot_user'@'127.0.0.1';
   GRANT ALL ON dealpilot_ai_test.* TO 'dealpilot_user'@'127.0.0.1';
   GRANT ALL ON dealpilot_ai_shadow.* TO 'dealpilot_user'@'127.0.0.1';
   FLUSH PRIVILEGES;
   ```
4. **Unzip the project** to `C:\dev\dealpilot-ai`, then open a terminal there.
5. **Create `.env`:** `copy .env.example .env`, then put your password into the three `DATABASE_URL` lines.
6. **Install and migrate:**
   ```
   npm install
   npm run db:migrate
   npm run db:seed
   ```
7. **Run it:** `npm run dev`, then open http://localhost:3000. You should see **Database (MySQL): Connected**.

## Everyday commands
| Command | What it does |
|---|---|
| `npm run dev` | Start the app at http://localhost:3000 |
| `npm run worker` | Background jobs (second terminal) |
| `npm run lint` / `npm run typecheck` / `npm run test` | Quality checks |
| `npx playwright install chromium` then `npm run test:e2e` | Browser tests (first time: install browser) |
| `npm run db:migrate` | Apply/create migrations (never edit tables by hand in phpMyAdmin) |
| `npm run db:studio` | Browse data |
| `npm run db:backup` | Dump the database to `backups/` |
| `npm run db:test:reset` | Reset the **test** database only |

## Troubleshooting
- **Database: Not connected** — Is MySQL started in XAMPP? Is the password in `.env` right? Port 3306 free?
- **Access denied** — Re-run the GRANT lines above for both `localhost` and `127.0.0.1`.
- **Port 3000 in use** — Close the old terminal, or run `npm run dev -- -p 3001`.
- **Bangla shows as `???`** — The database must use `utf8mb4` (step 3).
- **Prisma reports drift on first migrate** — The database is still empty, so accept the reset.

## Working with Claude Code
Open this folder in a terminal and run `claude`. It reads `CLAUDE.md` automatically.
Phase prompts are in `docs/blueprint/17-claude-code-prompts.md`.
