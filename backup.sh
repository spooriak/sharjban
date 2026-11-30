#!/usr/bin/env bash
# Backup database + uploaded files into ./backups (copy both files and .env to move to a server).
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p backups && chmod 777 backups
TS="$(date +%Y%m%d-%H%M)"
docker compose exec -T db pg_dump -U sharjban -Fc -f "/backups/db-$TS.dump" sharjban
docker compose exec -T app sh -c "tar czf /backups/files-$TS.tgz -C /data storage"
echo "Done: backups/db-$TS.dump  backups/files-$TS.tgz"
