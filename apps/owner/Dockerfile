# RASID Owner dashboard — Next.js standalone build.
FROM node:22-slim AS base
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* .npmrc tsconfig.base.json ./
COPY packages ./packages
COPY apps/owner ./apps/owner
RUN pnpm install --frozen-lockfile || pnpm install
RUN pnpm --filter @rasid/owner build

FROM base AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/apps/owner/.next/standalone ./
COPY --from=build /app/apps/owner/.next/static ./apps/owner/.next/static
COPY --from=build /app/apps/owner/public ./apps/owner/public
EXPOSE 3000
CMD ["node", "apps/owner/server.js"]
