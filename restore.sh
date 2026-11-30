#!/usr/bin/env bash
# Restore the newest backups (or: ./restore.sh db-XXXX.dump files-XXXX.tgz). Replaces current data.
set -euo pipefail
cd "$(dirname "$0")"
DB="${1:-$(ls -t backups/db-*.dump 2>/dev/null | head -1 | xargs -r basename)}"
FILES="${2:-$(ls -t backups/files-*.tgz 2>/dev/null | head -1 | xargs -r basename)}"
[ -n "$DB" ] || { echo "[!] No backups/db-*.dump found"; exit 1; }
read -rp "This REPLACES all current data with $DB ${FILES}. Type YES: " OK
[ "$OK" = "YES" ] || exit 0
COMPOSE=(docker compose -f docker-compose.yml); [ -f docker-compose.server.yml ] && grep -q '^DOMAIN=' .env && [ "$(grep -E '^APP_URL=' .env | cut -d= -f2- | cut -c1-8)" = "https://" ] && COMPOSE+=(-f docker-compose.server.yml)
"${COMPOSE[@]}" up -d db
"${COMPOSE[@]}" stop app || true
"${COMPOSE[@]}" exec -T db pg_restore -U sharjban -d sharjban --clean --if-exists --no-owner "/backups/$DB" || echo "[i] pg_restore reported warnings (usually harmless)"
[ -n "$FILES" ] && "${COMPOSE[@]}" run --rm --no-deps app sh -c "rm -rf /data/storage && tar xzf /backups/$FILES -C /data"
"${COMPOSE[@]}" up -d
echo "Restore finished."
