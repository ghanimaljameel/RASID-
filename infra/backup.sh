#!/usr/bin/env bash
# RASID daily encrypted DB backup (spec §10).
# Usage: BACKUP_PASSPHRASE=... ./backup.sh [output-dir]
# Restore: openssl enc -d -aes-256-cbc -pbkdf2 -in FILE.sql.gz.enc | gunzip | psql $DATABASE_URL
set -euo pipefail

DATABASE_URL="${DATABASE_URL:-postgresql://rasid:rasid@localhost:5432/rasid}"
OUT_DIR="${1:-/var/backups/rasid}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
  echo "BACKUP_PASSPHRASE is required (backups must be encrypted)" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
FILE="$OUT_DIR/rasid-$STAMP.sql.gz.enc"

pg_dump --no-owner --no-privileges "$DATABASE_URL" \
  | gzip \
  | openssl enc -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSPHRASE -out "$FILE"

# Drop backups older than the retention window.
find "$OUT_DIR" -name 'rasid-*.sql.gz.enc' -mtime "+$RETENTION_DAYS" -delete

echo "backup written: $FILE ($(du -h "$FILE" | cut -f1))"
