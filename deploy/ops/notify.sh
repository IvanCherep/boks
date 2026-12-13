#!/usr/bin/env bash
# Send one message to the team Telegram group through the Cloudflare relay
# (deploy/telegram-relay). Usage: notify.sh "<html text>" [silent]
# Fails (non-zero) when no relay address took the message: ops/inbox.py then
# keeps the event and tries again next minute.
set -euo pipefail
cd "$(dirname "$0")/.."
TG_RELAY_KEY=$(grep -E '^TG_RELAY_KEY=' .env | cut -d= -f2-)
RELAY_URL=$(grep -E '^TG_RELAY_URL=' .env | cut -d= -f2- || true)
# tg.tryboks.com first: Russia blocks *.workers.dev by name at the TLS handshake
# (seen 2026-12-13), our own Cloudflare hostnames pass. workers.dev stays as the
# fallback. Both together stay under inbox.py's 60 s.
RELAY_URL=${RELAY_URL:-https://tg.tryboks.com/send}
FALLBACK_URL=https://boks-telegram.tryboks.workers.dev/send
silent=${2:-}
payload=$(python3 -c 'import json,sys; print(json.dumps({"text": sys.argv[1], "silent": sys.argv[2] == "silent"}))' "$1" "$silent")
send() {
  curl -fsS "$@" -X POST -H "Authorization: Bearer $TG_RELAY_KEY" -H "Content-Type: application/json" \
    -d "$payload" >/dev/null
}
send -m 15 --retry 1 --retry-delay 3 "$RELAY_URL" && exit 0
[ "$RELAY_URL" = "$FALLBACK_URL" ] && exit 1
send -m 15 "$FALLBACK_URL"
