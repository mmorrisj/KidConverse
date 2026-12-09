#!/usr/bin/env bash
# Nightly Postgres backup for StudyBuddy on the Pi.
# Dumps through the running container (no password needed on the host),
# keeps the newest 14 dumps, and prunes the rest.
# Installed in cron: 0 2 * * * /home/mmorrisj/KidConverse/scripts/backup-db.sh
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/studybuddy}"
COMPOSE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
KEEP=14

mkdir -p "$BACKUP_DIR"
stamp="$(date +%Y%m%d-%H%M%S)"
out="$BACKUP_DIR/studybuddy-$stamp.sql.gz"

cd "$COMPOSE_DIR"
docker compose exec -T postgres pg_dump -U user --clean --if-exists studybuddy | gzip > "$out"

# A dump this small being empty means pg_dump failed silently - fail loudly.
[ -s "$out" ] || { echo "backup is empty: $out" >&2; rm -f "$out"; exit 1; }

# Prune: keep the newest $KEEP dumps.
ls -1t "$BACKUP_DIR"/studybuddy-*.sql.gz 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f

echo "backup ok: $out ($(du -h "$out" | cut -f1))"
