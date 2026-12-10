# syntax=docker/dockerfile:1.4
FROM node:22-slim AS build
WORKDIR /repo

RUN --mount=type=cache,target=/root/.cache/node/corepack corepack enable

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.json ./
COPY services/payments/package.json ./services/payments/

RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --filter @nexus/payments... --frozen-lockfile --shamefully-hoist --prefer-offline

COPY services/payments ./services/payments
WORKDIR /repo
RUN node node_modules/prisma/build/index.js generate --schema=services/payments/prisma/schema.prisma

WORKDIR /repo/services/payments
RUN ./node_modules/.bin/nest build

WORKDIR /repo
RUN pnpm --filter @nexus/payments --prod deploy /prod/payments --prefer-offline

# ─────────────────────────────────────────────────────────────
FROM node:22-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    tini \
    ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd -r app \
 && useradd -r -g app app

ENV NODE_ENV=production
ENV PORT=4006

WORKDIR /app
COPY --from=build --chown=app:app /prod/payments /app
COPY --from=build --chown=app:app /repo/services/payments/prisma ./prisma
COPY --from=build --chown=app:app /repo/services/payments/prisma.config.ts ./prisma.config.ts
COPY --from=build --chown=app:app /repo/services/payments/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN chmod +x /usr/local/bin/docker-entrypoint.sh

USER app
EXPOSE 4006

HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -fsS http://localhost:4006/health || exit 1

ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "dist/main.js"]