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
- **2026-07-11** — M0 — **Prisma initial-connect is non-fatal.** The API logs a
  warning and boots even if the DB is briefly unreachable; `/health` reports
  `db: down`. Avoids crash-loops; queries reconnect lazily.

## M1 — Auth & tenancy

- **2026-07-11** — M1 — **Password/PIN hashing uses `bcryptjs`** (pure JS) rather
  than native `bcrypt`, to avoid native-build friction in CI/containers. Same
  bcrypt algorithm and hash format; spec §2's intent ("bcrypt") is preserved.
- **2026-07-11** — M1 — **Refresh-token invalidation via `User.tokenVersion`.**
  Access + refresh are stateless JWTs (separate secrets). Refresh tokens embed
  `tv`; logout and PIN-reset increment `tokenVersion`, so outstanding refresh
  tokens stop validating. Simpler than a server-side token store for Phase 1.
- **2026-07-11** — M1 — **Audit via Prisma client extension, not `$use`.** Prisma
  6 removed middleware (`$use`); `PrismaService.db` is a `$extends` client that
  writes an `AuditLog` row after each mutation. Actor/org come from an
  AsyncLocalStorage request context seeded by `RequestContextInterceptor`.
  Audit rows are written through the *base* client so they are never
  self-audited and cannot recurse. Application code uses `prisma.db.*`.
- **2026-07-11** — M1 — **Audit scope in M1.** `before`-images are not captured
  yet (`after` holds the result for single-record ops); `*Many` ops record
  `entityId="(many)"`. Unattributed mutations (seeds/system jobs, no request
  context) are not audited. Richer capture can follow when needed.
- **2026-07-11** — M1 — **Cross-tenant reads return 404, not 403** (`assertTenantAccess`)
  so resource existence is never leaked across orgs. SUPER_ADMIN bypasses all
  tenant + role checks (Raqib staff, §4).
- **2026-07-11** — M1 — **User deletion is a soft delete** (`isActive=false`) to
  preserve audit/history integrity. Secrets (`pinHash`/`passwordHash`) are never
  returned by user endpoints (explicit safe `select`).

## M2 — Project core

- **2026-07-11** — M2 — **Child-resource authorization via the parent project.**
  Zones/crew/tasks are authorized by loading their project and running
  `assertTenantAccess` on its `orgId` (`ProjectsService.assertAccess`, exported
  and reused). Cross-tenant access → 404, consistent with M1.
- **2026-07-11** — M2 — **Added a real `Task.zone` relation** (+ `Zone.tasks`
  back-ref), revising the M0 "zone refs stay scalar" default for tasks only:
  the field-app Home and admin lists need zone names, so tasks `include` zone.
  Other models keep scalar `zoneId` until a milestone needs the relation.
- **2026-07-11** — M2 — **Task state machine** `OPEN → DONE → VERIFIED`.
  `complete` allowed for the assignee or a task manager (ORG_ADMIN / PM / SE /
  SUPER); `verify` restricted to task managers; illegal transitions → 400.
- **2026-07-11** — M2 — **Route shapes.** Child collections are nested
  (`/projects/:id/zones|crew|tasks`); item operations are flat
  (`/zones/:id`, `/tasks/:id`, …). `/tasks/mine` powers the field-app Home and
  is declared before `/tasks/:id` so it isn't captured as an id.
- **2026-07-11** — M2 — **Field app navigation** is a simple auth-gated screen
  switch (Login ↔ Home), no navigation library yet — keeps M2 dependencies
  minimal; a navigator arrives when more screens land (M3+). Online-only per the
  milestone; offline sync is M4.
- **2026-07-11** — M2 — **Admin is a client-rendered SPA-style panel** (App
  Router client components) calling the API with a bearer token from
  `localStorage`. Server components / SSR data fetching can come later; this
  keeps auth and CRUD simple for the internal tool.
