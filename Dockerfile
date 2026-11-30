# syntax=docker/dockerfile:1
# Production image for شارژبان (Next.js standalone + Prisma migrations).
# Works on Docker-based PaaS (e.g. Liara, Hamravesh/Darkube) and on any server with Docker.

# ---------- build ----------
FROM node:22-bookworm AS build
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
# Placeholder so `prisma generate` can load prisma.config.ts at build time (no DB access happens).
ENV DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build
# Optional npm mirror (e.g. when registry.npmjs.org is slow from your network).
ARG NPM_REGISTRY=
RUN if [ -n "$NPM_REGISTRY" ]; then npm config set registry "$NPM_REGISTRY"; fi
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# Optional extra CA (only for builds behind a TLS-intercepting proxy; never stored in the image).
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi; \
    npm ci --no-audit --no-fund
COPY . .
RUN npm run build \
 && cp -r public .next/standalone/ \
 && cp -r .next/static .next/standalone/.next/
# Minimal toolset for running migrations at startup (Prisma CLI + dotenv for prisma.config.ts).
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi; \
    if [ -n "$NPM_REGISTRY" ]; then npm config set registry "$NPM_REGISTRY"; fi; \
    mkdir /tools && cd /tools && echo '{"private":true}' > package.json \
 && npm install --no-audit --no-fund --omit=dev \
      prisma@$(node -p "require('/app/package.json').dependencies.prisma") \
      dotenv@$(node -p "require('/app/package.json').dependencies.dotenv")
# OpenSSL + CA certificates for the slim runtime (architecture-independent copy).
RUN cd / && mkdir -p /sslroot \
 && cp -a --parents /usr/lib/*-linux-gnu/libssl.so.3 /usr/lib/*-linux-gnu/libcrypto.so.3 /sslroot/ \
 && cp -a --parents /etc/ssl /usr/share/ca-certificates /sslroot/

# ---------- runtime ----------
FROM node:22-bookworm-slim AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 TZ=Asia/Tehran \
    HOSTNAME=0.0.0.0 PORT=3000 STORAGE_DIR=/data/storage
WORKDIR /app
COPY --from=build /sslroot/ /
RUN mkdir -p /data/storage && chown -R node:node /data /app
COPY --from=build --chown=node:node /tools/node_modules ./node_modules
COPY --from=build --chown=node:node /app/prisma.config.ts ./
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/.next/standalone ./.next/standalone
COPY --chown=node:node docker/start.sh ./start.sh
USER node
EXPOSE 3000
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "./start.sh"]
