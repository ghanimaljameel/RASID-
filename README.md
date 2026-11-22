# RASID (راصد)

Construction site monitoring, safety, and project intelligence platform for
Iraq — built by Raqib (رقيب). Phase 1 is software-only: a foreman mobile field
app, an owner web dashboard, an admin panel, a document management system, and
an automated reporting engine.

> Full product & build specification: [`RASID_BUILD_SPEC.md`](./RASID_BUILD_SPEC.md).
> Decisions log: [`DECISIONS.md`](./DECISIONS.md).

## Monorepo layout

```
apps/
  api/     NestJS REST API (+ Prisma, OpenAPI at /api/docs)
  field/   Expo React Native — foreman field app (Arabic-first, RTL, offline)
  owner/   Next.js — owner dashboard
  admin/   Next.js — internal admin panel
packages/
  ui/      Shared React components + design tokens (web)
  types/   Shared TypeScript types (Prisma + zod)
  i18n/    Translation bundles (ar default, en)
  config/  eslint / tsconfig / tailwind presets
infra/     docker-compose + deploy runbook
seed/      demo data seed scripts
```

## i-BoQ — bills of quantities

An implementation of *i-BoQ* (Martínez-Rojas, Marín & Vila, Expert Systems
with Applications 63, 2016) inside RASID. Owner dashboard → **جداول الكميات**
(`/boq`).

- **Acquisition:** upload a BoQ as `.xlsx`, `.csv` or `.xml` in any layout
  or language (English and Arabic, with Spanish keywords too). The layout is
  detected automatically, or you give a schema (header row, column letters, XML
  item tag). Every work item is classified into one reference structure:
  project → chapter → sub-chapter → item.
- **Edition:** chapters and sub-chapters with totals; each item is coloured
  from red to green by how reliable its placement is; move or confirm it in one
  click; "why?" shows the I_f / I_p / I_e / OWA breakdown. Corrections retrain
  the classifier for your organisation.
- **Retrieval:** search every project's items by text, chapter, unit, quantity
  and rate, with rate statistics per unit; export to XLSX, CSV or XML.

```bash
pnpm --filter @rasid/api boq:eval      # classifier accuracy on the held-out set
pnpm --filter @rasid/api boq:samples   # write 5 sample BoQs to tools/boq-samples/
```

API: `POST /projects/:id/boq/preview`, `POST /projects/:id/boq`,
`GET /boq/documents/:id`, `PATCH /boq/items/:id`, `GET /boq/search`,
`GET /boq/documents/:id/export?format=xlsx|csv|xml` (all under `/api/v1`, see
`/api/docs`). Design notes: [`DECISIONS.md`](./DECISIONS.md#i-boq--integrated-bill-of-quantities-repository).

## Prerequisites

- Node **>= 22**, pnpm **>= 10**
- Docker + Docker Compose (for postgres / minio / redis)

## Quick start

```bash
cp .env.example .env
pnpm install

# bring up infra + services
docker compose -f infra/docker-compose.yml up -d

# or run apps in dev against local infra
pnpm dev
```

- API:   http://localhost:3001/api/v1  (docs: http://localhost:3001/api/docs)
- Owner: http://localhost:3000
- Admin: http://localhost:3002
- Field: `pnpm --filter @rasid/field start` (Expo)

## Common scripts

| Command | Description |
|---|---|
| `pnpm build` | Build all apps/packages (Turbo) |
| `pnpm dev` | Run all dev servers |
| `pnpm lint` | Lint everything |
| `pnpm typecheck` | Type-check everything |
| `pnpm test` | Run unit tests |
| `pnpm seed:demo` | Seed the demo world (Karbala Grand Development) |

## Build milestones

Built strictly in sequence per the spec (§11). **All milestones M0–M10 are
complete**: auth & tenancy, project core, daily logs & photos, offline sync,
permits & safety (HW-118 fire-watch rule), attendance/progress/earned value,
DMS & RFIs, the monthly reporting engine, notifications & dark mode, and
hardening (rate-limited auth, encrypted backups, TLS runbook, CI smoke suite,
100k-row load test: summary p95 8 ms).

Per-milestone rationale lives in [`DECISIONS.md`](./DECISIONS.md); deployment
in [`infra/deploy.md`](./infra/deploy.md); post-deploy verification via
`node tools/smoke/smoke.mjs <api-url>`.
