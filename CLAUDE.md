# CLAUDE.md — working in the RASID repo

RASID (راصد) is a construction-site monitoring, safety, and project-intelligence
platform (Iraq, Arabic-first). Phase 1 (M0–M10) is fully built and merged.

**Read `RASID_BUILD_SPEC.md` before changing anything** — it is the product
contract (§14.1). Record every judgment call in `DECISIONS.md` (§14.6), which
also explains why the code is the way it is, milestone by milestone.

## Commands

```bash
pnpm install                     # Node ≥22, pnpm ≥10 (version from packageManager)
pnpm --filter @rasid/api prisma:generate   # required after schema changes / fresh clone
pnpm test | typecheck | lint | build       # turbo, all workspaces
pnpm seed:demo                   # reproducible demo world (spec §13)
node tools/smoke/smoke.mjs <api> # 12-check critical-path e2e (needs seeded DB)
```

Local verification without Docker: start Postgres 16 (`/usr/lib/postgresql/16/bin`
runs as the `postgres` user, not root), `prisma db push`, seed, `pnpm --filter
@rasid/api build && node dist/main.js` with `JWT_*` env set. S3 flows accept any
S3-compatible endpoint (tests used `s3rver`). Deployment: `infra/deploy.md`.

## Layout

- `apps/api` — NestJS, REST under `/api/v1`, Swagger at `/api/docs`. One module
  per §6 bullet. Prisma schema = single source of truth (`apps/api/prisma`).
- `apps/field` — Expo RN foreman app (Arabic default, forced RTL, offline-first).
- `apps/owner`, `apps/admin` — Next.js 14 App Router, client-side API calls,
  Tailwind preset from `packages/config`.
- `packages/sync` — platform-free offline engine; the §9 airplane-mode matrix
  is unit-tested here. Field app plugs in `expo-sqlite` + HTTP adapters.
- `packages/i18n` — `ar` (default) + `en`; a test enforces key parity.

## Non-negotiable conventions

1. **All model access via `prisma.db`** (the audited `$extends` client), never
   bare `this.prisma.<model>` — the audit trail is a product feature (§5).
2. **Tenant checks on every resource**: child entities authorize through
   `ProjectsService.assertAccess`; cross-tenant reads throw **404** (no
   existence leak), cross-org writes 403. Write tests for this.
3. **Every user-facing string** goes through i18n with both `ar` and `en`.
4. **Field-app writes go through the sync outbox** (client-generated ids,
   idempotent server upserts); SOS is always pushed first.
5. **Pluggable providers** behind DI tokens (`STT_PROVIDER`, `PUSH_PROVIDER`,
   `INSIGHT_PROVIDER`, `PROGRESS_VERIFIER`, `WEATHER_PROVIDER`, `PDF_CONVERTER`)
   — extend by swapping bindings, not by editing consumers.
6. Boring, maintainable code over clever code (§14.5). Tests ship with the
   feature, not after.

## Demo credentials (seed)

`admin@raqib.iq`/`raqib1234` (super), `owner@karbala.iq`/`owner1234` (org admin),
`hse@karbala.iq`/`hse12345`, `viewer@karbala.iq`/`viewer12`; foreman أبو علي
`+9647701111111` PIN `123456`; fire watch كريم `+9647702222222` PIN `222222`
(no attendance — keeps the HW-118 violation story reproducible).
