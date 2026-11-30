#!/usr/bin/env bash
# One-time preparation of an Ubuntu/Debian server, then start with HTTPS.
#   1) Point the DNS A record of your domain (e.g. sharj.tarhulu.com) to this server's IP.
#   2) Copy this folder to the server (e.g. /opt/sharjban) and run:  sudo ./server-setup.sh
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v docker >/dev/null; then
  echo "Installing Docker..."
  curl -fsSL https://get.docker.com | sh || { echo "[!] Docker install failed. Install Docker Engine manually (see docs/deployment/DOCKER-FA.md) and re-run."; exit 1; }
fi
command -v ufw >/dev/null && { ufw allow 22/tcp || true; ufw allow 80/tcp || true; ufw allow 443/tcp || true; }
chmod +x start.sh stop.sh backup.sh restore.sh
./start.sh server
# Daily automatic backup at 03:30 (keeps 14 days)
( crontab -l 2>/dev/null | grep -v sharjban-backup ; echo "30 3 * * * cd $(pwd) && ./backup.sh >/dev/null 2>&1 && find backups -type f -mtime +14 -delete # sharjban-backup" ) | crontab -
echo "Daily backup scheduled (03:30)."
