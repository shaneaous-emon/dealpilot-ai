# DealPilot AI — Production Deployment Guide (Ubuntu VPS)

This guide walks through deploying DealPilot AI on an Ubuntu 22.04/24.04 VPS (minimum 2 vCPU, 4 GB RAM).

---

## 1. Server Prerequisites
```bash
sudo apt update && sudo apt upgrade -y
# Install Node.js 22+ LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs git mysql-server nginx
sudo npm install -g pm2
```

If using Playwright Chromium PDF export on Linux, install OS libraries:
```bash
npx playwright install chromium --with-deps
```

---

## 2. MySQL 8 Setup
Create the production database and a least-privilege user:
```sql
CREATE DATABASE dealpilot_ai CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'dealpilot_user'@'127.0.0.1' IDENTIFIED BY 'STRONG_RANDOM_PASSWORD';
GRANT ALL PRIVILEGES ON dealpilot_ai.* TO 'dealpilot_user'@'127.0.0.1';
FLUSH PRIVILEGES;
```

---

## 3. Environment Configuration (`.env`)
Clone your private repository to `/var/www/dealpilot-ai`, copy `.env.example` to `.env`, and set production values:
- `DATABASE_URL="mysql://dealpilot_user:STRONG_RANDOM_PASSWORD@127.0.0.1:3306/dealpilot_ai"`
- `BETTER_AUTH_SECRET` (32+ random bytes)
- `APP_ENCRYPTION_KEY` (32-byte base64 key)
- `BETTER_AUTH_URL="https://dealpilot.dcastalia.com"`
- `NEXT_PUBLIC_APP_URL="https://dealpilot.dcastalia.com"`
- `GEMINI_API_KEY`, `AI_MODEL_FAST`, `AI_MODEL_DEFAULT`, `AI_MODEL_REASONING`
- `STORAGE_LOCAL_PATH="/var/www/dealpilot-ai/storage"`

Never commit `.env` to Git.

---

## 4. Install, Migrate & Build
```bash
npm ci
npx prisma migrate deploy
npm run db:seed
npm run build
```

---

## 5. Run App + Worker with PM2
```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```
Verify both `dealpilot-web` and `dealpilot-worker` are `online` with `pm2 status`.

---

## 6. Reverse Proxy & HTTPS (Caddy or Nginx)
Example Caddyfile (`/etc/caddy/Caddyfile`):
```
dealpilot.dcastalia.com {
    reverse_proxy 127.0.0.1:3000
}
```
Or Nginx site config forwarding `proxy_pass http://127.0.0.1:3000` with Certbot SSL (`sudo certbot --nginx -d dealpilot.dcastalia.com`).

---

## 7. Automated Daily Backups & Restore Test
Add a daily cron (`crontab -e`) at 02:30 AM Asia/Dhaka:
```bash
30 2 * * * cd /var/www/dealpilot-ai && npm run db:backup >> /var/log/dealpilot-backup.log 2>&1
```
Monthly restore check (into a scratch DB):
```bash
mysql -u dealpilot_user -p dealpilot_ai_test < backups/dealpilot_ai_<timestamp>.sql
```

---

## 8. Release Checklist (Phase 9)
- [x] Tenant isolation & RBAC verified across all modules (`vitest` integration tests)
- [x] SSRF guard & prompt-injection delimiters verified (`ssrf-guard.test.ts`, `ai-engine.test.ts`)
- [x] CSV formula injection escaping verified (`crm-normalize.test.ts`)
- [x] Proposal Decimal math & approval/DRAFT watermark rules verified (`proposal-math.test.ts`, `proposals.test.ts`)
- [x] PWA `manifest.ts` & offline connection banner active
- [x] Production `npm run build` scanned for leaked server secrets
