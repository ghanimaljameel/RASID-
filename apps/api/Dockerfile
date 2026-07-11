# RASID API — multi-stage build for the NestJS service.
FROM node:22-slim AS base
RUN corepack enable
WORKDIR /app

# ---- deps: install the whole workspace (pnpm needs the graph) ----
FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* .npmrc ./
COPY packages ./packages
COPY apps/api ./apps/api
RUN pnpm install --frozen-lockfile || pnpm install

# ---- build ----
FROM deps AS build
RUN pnpm --filter @rasid/api prisma:generate
RUN pnpm --filter @rasid/api build

# ---- runtime ----
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app ./
WORKDIR /app/apps/api
EXPOSE 3001
CMD ["sh", "-c", "pnpm prisma:deploy && node dist/main.js"]
