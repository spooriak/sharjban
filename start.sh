#!/usr/bin/env bash
# Start Sharjban with Docker.   ./start.sh          (your computer, http://localhost:3000)
#                               ./start.sh server   (server with HTTPS for your domain)
set -euo pipefail
cd "$(dirname "$0")"
MODE="${1:-local}"
command -v docker >/dev/null || { echo "[!] Docker is not installed (server: ./server-setup.sh)"; exit 1; }
docker info >/dev/null 2>&1 || { echo "[!] Docker is not running."; exit 1; }

# Settings (.env) survive moving/replacing this folder: a copy is kept in ~/.sharjban/ after each start.
SAFE_ENV="${HOME}/.sharjban/.env"
valid_env() { [ -f "$1" ] && grep -qE '^POSTGRES_PASSWORD=.+' "$1" && ! grep -q "__GENERATE__" "$1"; }
if [ ! -f .env ] && valid_env "$SAFE_ENV"; then
  cp "$SAFE_ENV" .env && chmod 600 .env
  echo "Your previous settings were restored (from $SAFE_ENV)."
fi
if [ ! -f .env ] && docker volume inspect sharjban_db_data >/dev/null 2>&1; then
  echo "=== Existing Sharjban data was found, but this folder has no settings file (.env) ==="
  echo "New secrets would lock you out of that data, so give the path of the OLD folder (or its .env file)."
  while :; do
    read -rp "Old folder: " OLD
    # Drag & drop into Terminal (macOS) adds a trailing space and escapes spaces as "\ "; quotes are also possible.
    OLD="$(printf '%s' "$OLD" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e "s/^[\"']//" -e "s/[\"']\$//" -e 's/\\\(.\)/\1/g')"; OLD="${OLD%/}"
    [ -d "$OLD" ] && OLD="$OLD/.env"
    if valid_env "$OLD"; then
      cp "$OLD" .env && chmod 600 .env
      OLDB="$(dirname "$OLD")/backups"
      if [ -d "$OLDB" ] && [ "$(cd "$OLDB" && pwd)" != "$(pwd)/backups" ]; then mkdir -p backups && cp -n "$OLDB"/* backups/ 2>/dev/null || true; fi
      echo "Settings copied."; break
    fi
    echo "No settings file (.env) there. Try again."
  done
fi
if [ ! -f .env ]; then
  cp .env.docker.example .env
  while grep -q "__GENERATE__" .env; do
    v="$(openssl rand -hex 32)"
    perl -pi -e "if (!\$d && s/__GENERATE__/$v/) { \$d = 1 }" .env
  done
  echo; echo "=== Sharjban first-time setup ==="
  read -rp "Owner mobile number (e.g. 09121234567): " MOBILE
  until [[ "$MOBILE" =~ ^09[0-9]{9}$ ]]; do read -rp "Mobile must look like 09121234567: " MOBILE; done
  read -rsp "Owner password (at least 8 characters): " PASS; echo
  until [ "${#PASS}" -ge 8 ]; do read -rsp "At least 8 characters: " PASS; echo; done
  perl -pi -e "s/^BOOTSTRAP_ADMIN_MOBILE=.*/BOOTSTRAP_ADMIN_MOBILE=$MOBILE/; s/^PLATFORM_ADMIN_MOBILES=.*/PLATFORM_ADMIN_MOBILES=$MOBILE/" .env
  P="$PASS" perl -pi -e 's/^BOOTSTRAP_ADMIN_PASSWORD=.*/BOOTSTRAP_ADMIN_PASSWORD=$ENV{P}/' .env
  if [ "$MODE" = "server" ]; then
    read -rp "Domain (e.g. sharj.tarhulu.com): " DOMAIN
    read -rp "Email for the HTTPS certificate: " EMAIL
    perl -pi -e "s#^APP_URL=.*#APP_URL=https://$DOMAIN#; s#^NEXT_PUBLIC_APP_URL=.*#NEXT_PUBLIC_APP_URL=https://$DOMAIN#; s#^DOMAIN=.*#DOMAIN=$DOMAIN#; s#^ACME_EMAIL=.*#ACME_EMAIL=$EMAIL#; s#^DEMO_DATA=.*#DEMO_DATA=false#" .env
  fi
  chmod 600 .env
  echo ".env created — keep it private (it contains your secret keys)."
fi
# Moving a local install to a server: switch the copied .env to the real domain.
if [ "$MODE" = "server" ] && ! grep -qE '^APP_URL=https://' .env; then
  echo "This .env still points to a local address. Server settings:"
  read -rp "Domain (e.g. sharj.tarhulu.com): " DOMAIN
  read -rp "Email for the HTTPS certificate: " EMAIL
  perl -pi -e "s#^APP_URL=.*#APP_URL=https://$DOMAIN#; s#^NEXT_PUBLIC_APP_URL=.*#NEXT_PUBLIC_APP_URL=https://$DOMAIN#; s#^DOMAIN=.*#DOMAIN=$DOMAIN#; s#^ACME_EMAIL=.*#ACME_EMAIL=$EMAIL#; s#^DEMO_DATA=.*#DEMO_DATA=false#; s#^APP_PORT=.*##" .env
fi
mkdir -p backups && chmod 777 backups

FILES=(-f docker-compose.yml)
[ "$MODE" = "server" ] && FILES+=(-f docker-compose.server.yml)
if [ "${UPDATE:-0}" = "1" ]; then
  if docker compose "${FILES[@]}" ps --status running --services 2>/dev/null | grep -qx db; then
    TS="$(date +%Y%m%d-%H%M)"
    echo "Backing up before the update to backups/ ..."
    docker compose "${FILES[@]}" exec -T db pg_dump -U sharjban -Fc sharjban > "backups/before-update-$TS.dump" || { echo "[!] Backup failed - update stopped so nothing is lost."; exit 1; }
    docker compose "${FILES[@]}" exec -T app tar czf - -C /data storage > "backups/before-update-files-$TS.tgz" 2>/dev/null || true
    echo "Backup done: backups/before-update-$TS.dump"
  else
    echo "No running installation to back up - continuing."
  fi
fi
APP_PORT="$(grep -E '^APP_PORT=' .env | cut -d= -f2- || true)"; APP_PORT="${APP_PORT:-3000}"
echo "Building and starting (the first time takes several minutes)..."
if [ "${SKIP_BUILD:-0}" = "1" ]; then docker compose "${FILES[@]}" up -d; else docker compose "${FILES[@]}" up -d --build; fi
echo -n "Waiting for the application"
for _ in $(seq 1 90); do
  if HEALTH="$(curl -fs "http://127.0.0.1:${APP_PORT}/api/health" 2>/dev/null)"; then
    echo; URL="$(grep -E '^APP_URL=' .env | cut -d= -f2-)"
    mkdir -p "$(dirname "$SAFE_ENV")" && chmod 700 "$(dirname "$SAFE_ENV")" && cp .env "$SAFE_ENV" && chmod 600 "$SAFE_ENV"
    echo "Version: $(echo "$HEALTH" | sed -n 's/.*"version":"\([^"]*\)".*/\1/p')"
    echo "Ready: ${URL}/login"; exit 0
  fi
  echo -n "."; sleep 2
done
echo; echo "[!] The app did not answer yet. Check: docker compose logs --tail 200 app"
exit 1
