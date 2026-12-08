# syntax=docker/dockerfile:1.4
# ─────────────────────────────────────────────────────────────
# Stage 1: build
# ─────────────────────────────────────────────────────────────
FROM node:22-slim AS build
WORKDIR /repo

RUN --mount=type=cache,target=/root/.cache/node/corepack corepack enable

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.json ./
COPY services/orders/package.json ./services/orders/

RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --filter @nexus/orders... --frozen-lockfile --shamefully-hoist --prefer-offline

COPY services/orders ./services/orders
WORKDIR /repo
RUN node node_modules/prisma/build/index.js generate --schema=services/orders/prisma/schema.prisma

WORKDIR /repo/services/orders
RUN ./node_modules/.bin/nest build

WORKDIR /repo
RUN pnpm --filter @nexus/orders --prod deploy /prod/orders --prefer-offline

# ─────────────────────────────────────────────────────────────
# Stage 2: runtime (Debian-based to provide glibc for Temporal)
# ─────────────────────────────────────────────────────────────
FROM node:22-slim AS runtime

# Debian's apt-get instead of Alpine's apk
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    tini \
    ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd -r app \
 && useradd -r -g app app

ENV NODE_ENV=production

WORKDIR /app
COPY --from=build --chown=app:app /prod/orders /app

COPY --from=build --chown=app:app /repo/services/orders/prisma ./prisma
COPY --from=build --chown=app:app /repo/services/orders/prisma.config.ts ./prisma.config.ts
COPY --from=build --chown=app:app /repo/services/orders/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN chmod +x /usr/local/bin/docker-entrypoint.sh

USER app

EXPOSE 4005

HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -fsS http://localhost:4005/health || exit 1

ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "dist/main.js"]