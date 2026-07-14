# RASID — Deployment runbook

Single-VPS staging/production deployment (spec §2, §10, M10).

## 1. Provision

- Ubuntu 22.04+ VPS, 2 vCPU / 4 GB RAM minimum; Docker + Docker Compose plugin.
- DNS A records → the VPS: `owner.`, `admin.`, `api.` under your domain.
- Open ports 80/443 only (Caddy terminates TLS); keep 5432/9000/6379 internal.

## 2. Configure

```bash
git clone <repo> && cd rasid
cp .env.example .env
```

Set real values in `.env` — **secrets via env only** (spec §10):

| Variable | Notes |
|---|---|
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | long random strings, distinct |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | MinIO root credentials |
| `POSTGRES_PASSWORD` (compose) | change from the default |
| `FCM_SERVER_KEY` | optional — enables real push |
| `SMTP_URL` / `MAIL_FROM` | optional — enables real email |
| `TZ=Asia/Baghdad` | display timezone (storage is UTC) |

## 3. Run with TLS

Add Caddy in front of the stack (compose service or host install), mounting
`infra/Caddyfile` with your domains:

```yaml
  caddy:
    image: caddy:2
    ports: ["80:80", "443:443"]
    volumes:
      - ./infra/Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
```

```bash
docker compose -f infra/docker-compose.yml up -d --build
```

The `api` container applies migrations (`prisma migrate deploy`) on boot.
Health check: `curl -s https://api.<domain>/api/v1/health` → `"db":"up"`.

## 4. Seed (staging/demo only)

```bash
pnpm seed:demo   # reproducible demo world (spec §13)
```

## 5. Backups (daily, encrypted — spec §10)

```bash
# crontab -e  (02:30 Baghdad time)
30 2 * * * cd /opt/rasid && BACKUP_PASSPHRASE=... DATABASE_URL=... ./infra/backup.sh /var/backups/rasid
```

Restore:

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSPHRASE \
  -in rasid-<stamp>.sql.gz.enc | gunzip | psql "$DATABASE_URL"
```

Test a restore quarterly against a scratch database.

## 6. Smoke test after deploy

```bash
node tools/smoke/smoke.mjs https://api.<domain>/api/v1
```

Runs the critical-path suite (auth, tenant isolation, task/log lifecycle,
sync idempotency, fire-watch rule, earned value, notifications). Exit 0 = green.

## 7. Performance baseline (M10)

`GET /projects/:id/summary` measured at **p95 < 500 ms with 100k attendance
rows** (see DECISIONS.md M10 for the recorded run). If p95 regresses, check the
`attendance(projectId, date)` and `(projectId, zoneId, date)` indexes first.

## 8. Upgrades

```bash
git pull && docker compose -f infra/docker-compose.yml up -d --build
```

Migrations are roll-forward only (spec §10); never edit an applied migration.

## Service map

| Service  | URL / Port | Notes |
|---|---|---|
| caddy    | :80 / :443 | TLS termination |
| api      | api.<domain> → :3001 | Swagger at `/api/docs` |
| owner    | owner.<domain> → :3000 | |
| admin    | admin.<domain> → :3002 | |
| postgres | internal :5432 | daily encrypted backups |
| minio    | internal :9000 | pre-signed URLs ≤ 15 min |
| redis    | internal :6379 | |
