# Deployment (Linux VPS, Nginx + Node.js + PostgreSQL)

Architecture: `Internet → Nginx (TLS) → Next.js on 127.0.0.1:3000 → PostgreSQL`. All three can run on one
VPS. Tested build: Node.js 22 LTS, PostgreSQL 16, Nginx (any maintained mainline/stable, e.g. 1.27+/1.29).

## 1. System packages (Ubuntu 24.04 example)

```bash
sudo apt update && sudo apt install -y nginx postgresql certbot python3-certbot-nginx
```

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
```

## 2. Database

```bash
sudo -u postgres psql -c "CREATE ROLE building_finance LOGIN PASSWORD 'CHANGE_ME';"
```

```bash
sudo -u postgres createdb -O building_finance building_finance
```

Keep PostgreSQL listening on localhost only (default). Schedule backups, e.g. daily
`pg_dump -Fc building_finance > /var/backups/bf-$(date +%F).dump` (financial data — test restores).

## 3. Application user, code and storage

```bash
sudo useradd --system --create-home --home-dir /srv/building-finance bfapp
```

```bash
sudo mkdir -p /var/lib/building-finance/storage && sudo chown -R bfapp:bfapp /var/lib/building-finance && sudo chmod 750 /var/lib/building-finance
```

Copy the project to `/srv/building-finance` (git clone or rsync), then as `bfapp`:

```bash
cd /srv/building-finance && cp .env.example .env && chmod 600 .env
```

Edit `.env` (APP_URL, DATABASE_URL, STORAGE_DIR, secrets — generate each with `openssl rand -hex 32`).

```bash
npm ci && npx prisma migrate deploy && npm run build
```

`next.config.ts` uses `output: "standalone"`; copy static assets next to the standalone server:

```bash
cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/
```

Do **not** run `npm run db:seed` in production (it refuses when `NODE_ENV=production`).

## 4. Process manager (systemd)

```bash
sudo cp deploy/building-finance.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now building-finance
```

Daily jobs (recurring charges, WordPress reconciliation, cleanup):

```bash
sudo cp deploy/building-finance-jobs.service deploy/building-finance-jobs.timer /etc/systemd/system/ && sudo systemctl enable --now building-finance-jobs.timer
```

## 5. Nginx and TLS

See `NGINX.md` and `SSL.md`.

## 6. First administrator

* Production: a manager is created automatically when WordPress sends `subscription.activated`; they log in
  with the website button (SSO).
* Platform admin (support/ops): set `is_platform_admin = true` for a user in the `users` table; `/admin` then
  shows workspaces, webhook log and tickets and can create trial accounts.

## 7. Updates

```bash
cd /srv/building-finance && git pull && npm ci && npx prisma migrate deploy && npm run build && cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/ && sudo systemctl restart building-finance
```

Users with the installed PWA get an "نسخه جدید" prompt (new service worker) on their next visit.

## 8. Health checks

* `curl -I https://my.yourdomain.com/login` → 200
* `journalctl -u building-finance -f` for application logs (no secrets, tokens or passwords are logged).

## Alternative: Docker / PaaS (recommended for non-technical owners)

The repository contains a production `Dockerfile` (Next.js standalone, ~800 MB image):

* On start it runs `prisma migrate deploy` automatically, then starts the server on `$PORT` (3000).
* Persistent files live in `/data/storage` → attach a persistent disk/volume at **`/data`**.
* Health check: `GET /api/health` (checks the database).
* Daily jobs (recurring charges, WordPress reconciliation, cleanup) run **inside the server** at ~02:00
  Tehran time — no cron needed (`ENABLE_SCHEDULER=false` to disable, `JOBS_HOUR` to change).
* Platform admins: `PLATFORM_ADMIN_MOBILES=0912…` (no database editing needed).

Local test: `docker build -t sharjban .` then
`docker run -p 3000:3000 -v sharjban-data:/data --env-file .env sharjban`.
Step-by-step Persian guide: `docs/deployment/GUIDE-FA.md`.
