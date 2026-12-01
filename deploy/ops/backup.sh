#!/usr/bin/env bash
# Full boks backup: database (all schemas incl. auth), roles, server files, secrets.
# Usage: /opt/boks/ops/backup.sh [label]   -> /opt/boks/backups/full-<ts>[-label]
set -euo pipefail
cd /opt/boks
ts=$(date +%Y%m%d-%H%M%S)
out=backups/full-$ts${1:+-$1}
umask 077
mkdir -p "$out"

echo "[$(date +%T)] database"
docker compose exec -T db pg_dump -U postgres -d postgres -Fc -Z6 > "$out/database.dump"
docker compose exec -T db pg_dumpall -U supabase_admin --roles-only > "$out/database-roles.sql" \
  || docker compose exec -T db pg_dumpall -U postgres --roles-only > "$out/database-roles.sql"

echo "[$(date +%T)] files"
nice -n 10 tar czf "$out/files.tar.gz" \
  --exclude=./backups --exclude=./releases --exclude=./slots \
  --exclude=./embedder/node_modules --exclude='./ops/__pycache__' \
  --exclude=./.env --exclude='./.env.*' .

cp .env "$out/server-env.secret"
cat releases/CURRENT > "$out/live-release.txt"
docker compose images --format '{{.Repository}}:{{.Tag}}' 2>/dev/null | sort -u > "$out/container-images.txt" \
  || docker compose config --images | sort -u > "$out/container-images.txt"
docker compose exec -T db psql -U postgres -d postgres -tA -c \
  "select schemaname||'.'||relname, n_live_tup from pg_stat_user_tables order by 1" > "$out/row-counts.txt"
(cd "$out" && sha256sum * > SHA256SUMS)
echo "[$(date +%T)] done $out $(du -sh "$out" | cut -f1)"
