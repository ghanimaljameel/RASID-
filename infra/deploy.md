# RASID — Deployment runbook

> M0 baseline. Expanded with backups, TLS and load-test notes in M10.

## Local / single-VPS stack (Docker Compose)

```bash
cp .env.example .env          # adjust secrets before anything real
docker compose -f infra/docker-compose.yml up -d --build
```

Services:

| Service  | URL / Port                     | Notes                          |
|----------|--------------------------------|--------------------------------|
| api      | http://localhost:3001/api/v1   | Swagger at `/api/docs`         |
| owner    | http://localhost:3000          | Owner dashboard                |
| admin    | http://localhost:3002          | Admin panel                    |
| postgres | localhost:5432                 | user/pass/db = `rasid`         |
| minio    | http://localhost:9000 (S3), :9001 (console) | root `rasid`/`rasidsecret` |
| redis    | localhost:6379                 |                                |

The `api` container runs `prisma migrate deploy` on start, then boots.

## Database migrations

```bash
pnpm --filter @rasid/api prisma:migrate     # dev: create + apply a migration
pnpm --filter @rasid/api prisma:deploy      # prod: apply committed migrations
```

## Seed the demo world

```bash
pnpm seed:demo
```

## Health check

```bash
curl -s http://localhost:3001/api/v1/health | jq
# { "status": "ok", "service": "rasid-api", "db": "up", ... }
```

## Production notes (grows in M10)

- Put the API and web apps behind a TLS-terminating reverse proxy (Caddy/Nginx).
- Pre-signed upload URLs must expire ≤15 min (spec §10) — enforced by the API.
- Daily encrypted Postgres backups; secrets via environment only.
- Store timestamps in UTC, display in `Asia/Baghdad`.
