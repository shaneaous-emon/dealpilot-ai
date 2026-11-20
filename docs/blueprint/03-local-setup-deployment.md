# 03 · Local Setup (XAMPP + Next.js) & Deployment

## Prerequisites (একবার ইনস্টল)
- Windows 11 (তোমার 32 GB RAM মেশিন যথেষ্ট)।
- Node.js LTS (nodejs.org) — ইনস্টলের পর terminal-এ node -v ও npm -v চেক করো।
- Git (git-scm.com) এবং একটি private GitHub repository (dealpilot-ai)।
- XAMPP — শুধু MySQL ও phpMyAdmin লাগবে।
- VS Code (optional, code দেখার জন্য)।
- Claude Code — ইনস্টল ও login করা (Claude Pro plan)।
- Google AI Studio থেকে Gemini API key (aistudio.google.com)।

## MySQL Database তৈরি (phpMyAdmin)
- XAMPP Control Panel → MySQL Start (phpMyAdmin-এর জন্য Apache Start)।
- http://localhost/phpmyadmin খোলো।
- New → Database name: dealpilot_ai · Collation: utf8mb4_unicode_ci।
- আরেকটি database: dealpilot_ai_test (automated test-এর জন্য, আলাদা রাখা বাধ্যতামূলক)।
- আরেকটি database: dealpilot_ai_shadow (Prisma migrate-এর shadow DB)।
- User accounts → Add user: dealpilot_user, host localhost, শক্ত password → শুধু এই তিনটি database-এ ALL PRIVILEGES।
> root user দিয়ে app চালাবে না। Password কোথাও share বা commit করবে না।

## প্রজেক্ট ফোল্ডার
- Recommended: C:\projects\dealpilot-ai (htdocs-এর ভেতরে রাখার দরকার নেই, কারণ Apache Next.js চালায় না)।
- Path-এ space বা বাংলা অক্ষর রাখবে না।
- প্রজেক্ট তৈরি Claude Code নিজেই করবে (Phase 0 prompt)। তুমি শুধু খালি ফোল্ডার খুলে সেখানে claude চালাবে।

## Environment Variables (.env.local — কখনো commit নয়)
```
DATABASE_URL="mysql://dealpilot_user:YOUR_PASSWORD@127.0.0.1:3306/dealpilot_ai"
SHADOW_DATABASE_URL="mysql://dealpilot_user:YOUR_PASSWORD@127.0.0.1:3306/dealpilot_ai_shadow"
TEST_DATABASE_URL="mysql://dealpilot_user:YOUR_PASSWORD@127.0.0.1:3306/dealpilot_ai_test"
BETTER_AUTH_SECRET="long-random-string-32+chars"
BETTER_AUTH_URL="http://localhost:3000"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
APP_ENCRYPTION_KEY="32-byte-base64-key-for-oauth-token-encryption"
AI_DEFAULT_PROVIDER="gemini"
GEMINI_API_KEY="server-side-only"
AI_MODEL_FAST="(AI Studio থেকে বর্তমান Flash-Lite model id)"
AI_MODEL_DEFAULT="(বর্তমান Flash model id)"
AI_MODEL_REASONING="(বর্তমান Pro/reasoning model id)"
AI_DAILY_LIMIT_PER_USER="100"
PAGESPEED_API_KEY="(optional, P1)"
STORAGE_DRIVER="local"
STORAGE_LOCAL_PATH="./storage"
DEFAULT_TIMEZONE="Asia/Dhaka"
DEFAULT_CURRENCY="BDT"
```
> Model নাম কোডে hardcode হবে না। Google প্রায়ই model নাম বদলায়, তাই AI Studio-তে গিয়ে বর্তমান model id দেখে .env-এ বসাবে।

## প্রতিদিন চালানোর নিয়ম
- XAMPP → MySQL Start।
- Terminal 1: npm run dev → http://localhost:3000
- Terminal 2: npm run worker → reminder, overdue, daily brief job চালাবে।
- Database দেখতে: phpMyAdmin বা npx prisma studio।
- Schema পরিবর্তন সবসময় Prisma migration দিয়ে (npx prisma migrate dev --name xyz)। phpMyAdmin-এ হাতে table বদলাবে না।

## Backup (লোকাল)
- সপ্তাহে অন্তত একবার, এবং যেকোনো বড় migration-এর আগে: mysqldump দিয়ে dealpilot_ai export (Claude Code একটি npm run db:backup script বানিয়ে দেবে → backups/ ফোল্ডারে তারিখসহ .sql)।
- Real data (তোমার 900+ lead sheet) import করার আগে Phase 1-এর tenant isolation test পাস হতে হবে।

## Common Problems
- MySQL connection refused → XAMPP-এ MySQL চালু নেই বা port 3306 অন্য কেউ ব্যবহার করছে।
- Access denied → user/password বা privilege ভুল; DATABASE_URL মিলিয়ে দেখো।
- Port 3000 in use → পুরনো node process বন্ধ করো বা অন্য port।
- Prisma migrate fail → shadow database permission আছে কি না দেখো।
- Gemini error 429 → free tier quota শেষ; পরদিন reset বা paid tier।
- বাংলা লেখা ? ? দেখায় → database/table collation utf8mb4 কি না দেখো।

## Production Deployment (Phase 9)
- Hosting অপশন A (Recommended): ছোট Linux VPS (2 vCPU / 4 GB RAM) — Node.js LTS + PM2 (app ও worker দুটো process) + Nginx/Caddy (HTTPS) + MySQL 8 (বা managed MySQL)।
- Hosting অপশন B: Managed Node platform + managed MySQL — তবে worker/cron ও Playwright PDF support যাচাই করতে হবে।
- Shared hosting (cPanel PHP hosting) এই app-এর জন্য উপযুক্ত নয় — persistent Node process, worker, webhook চলে না।
- Deployment checklist: server ও Node runtime → production MySQL + least-privilege user → environment secrets → domain + HTTPS → build + controlled migration (prisma migrate deploy) → storage folder permission → worker (PM2) → smoke test (login, isolation, CRM CRUD, AI, PDF) → monitoring + automated encrypted daily backup + restore test → rollback plan।
- Subdomain প্রস্তাব: dealpilot.dcastalia.com বা crm.dcastalia.com (Management অনুমোদন সাপেক্ষে)।

## খরচ (প্রাথমিক)
- Claude Code: তোমার বর্তমান Claude Pro subscription।
- Gemini API: Free tier দিয়ে শুরু (quota সীমিত; free tier-এর data Google product improvement-এ ব্যবহার হতে পারে)।
- XAMPP/Node/Prisma/Better Auth: বিনামূল্যে।
- Production VPS: আনুমানিক মাসিক ছোট খরচ (provider অনুযায়ী) — Phase 9-এর আগে বাজেট অনুমোদন নিতে হবে।
- Domain: Dcastalia-র বিদ্যমান domain-এর subdomain হলে অতিরিক্ত খরচ নেই।
