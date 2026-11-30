#!/bin/sh
# Container entrypoint: apply pending database migrations, then start the server.
set -e
echo "[start] applying database migrations…"
node node_modules/prisma/build/index.js migrate deploy
echo "[start] starting شارژبان on ${HOSTNAME}:${PORT}"
exec node .next/standalone/server.js
