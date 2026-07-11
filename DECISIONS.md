# RASID — Decisions Log

Per RASID_BUILD_SPEC.md §14.6: when the spec is ambiguous, choose the simplest
interpretation, record it here, and continue.

## Format

`YYYY-MM-DD` — **Milestone** — decision, and why.

---

## M0 — Skeleton

- **2026-07-11** — M0 — **Monorepo tooling.** Turborepo (`turbo@^2`) + pnpm
  workspaces exactly as specced (§2). Node 22 / pnpm 10 pinned via `engines` and
  `packageManager`.
- **2026-07-11** — M0 — **TypeScript module system.** Root `tsconfig.base.json`
  uses `NodeNext`. Each app overrides as its framework requires (Next.js →
  `bundler` resolution, Expo → `react-native`/`react-jsx`). Kept a single shared
  base to avoid drift.
- **2026-07-11** — M0 — **Prisma schema location.** Lives in `apps/api/prisma/`
  (single source of truth per §2/§5). The full §5 data model is defined now in
  M0 so later milestones only add relations/fields, not restructure. Enums and
  models transcribed verbatim from §5; ambiguous scalar types resolved to the
  obvious Postgres-friendly choice (money → `Decimal`, coordinates → `Float`,
  free `Json?` fields kept as `Json?`).
- **2026-07-11** — M0 — **Shared types package.** `@rasid/types` re-exports
  Prisma-generated types plus hand-written zod DTO schemas. In M0 it ships the
  role/enum unions and a health DTO; it grows per milestone.
- **2026-07-11** — M0 — **i18n storage.** `@rasid/i18n` holds flat JSON resource
  bundles (`ar`, `en`) and a tiny helper to build an i18next resource object.
  `ar` is the default locale everywhere (§3).
- **2026-07-11** — M0 — **API base path & docs.** REST under `/api/v1`;
  OpenAPI/Swagger served at `/api/docs` (§6). A `/health` (unguarded) endpoint
  is the M0 "hello" acceptance surface.
- **2026-07-11** — M0 — **Web framework detail.** Next.js App Router for both
  `owner` and `admin`, sharing `@rasid/ui` and the Tailwind preset. Direction is
  driven by the active locale (`dir="rtl"` for `ar`) using logical CSS
  properties only (§3).
- **2026-07-11** — M0 — **Docker Compose scope.** `infra/docker-compose.yml`
  brings up `postgres`, `minio`, `redis` (infra) plus `api`, `owner`, `admin`
  (app services). The Expo `field` app is run via the Expo dev server / device,
  not Compose, since it targets mobile.
