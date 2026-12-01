#!/usr/bin/env bash
# Golden frames of every Series against this checkout (docs/series-golden.md).
#
#   scripts/series-golden/run.sh <name>                  capture into runs/<name>
#   scripts/series-golden/run.sh <name> --against <base> capture, then compare with runs/<base>
#   ONLY=<token,...> scripts/series-golden/run.sh ...    a few pieces only
#
# GOLDEN (default ~/boks-secrets/series-golden) holds link-only/ - a copy of
# the server's /opt/boks/link-only, plus classic_* folders made from
# public/poetry here - and runs/. Authors' frames never go into this public
# repository.
set -euo pipefail
cd "$(dirname "$0")/../.."
name=${1:?run name}; against=""
[ "${2:-}" = "--against" ] && against=${3:?baseline name}
G=${GOLDEN:-$HOME/boks-secrets/series-golden}
tool=scripts/series-golden
[ -d "$G/link-only" ] || { echo "No $G/link-only: rsync -a boks-app:/opt/boks/link-only/ $G/link-only/" >&2; exit 1; }
[ -d $tool/node_modules ] || (cd $tool && npm install --no-audit --no-fund && npx playwright-core install chromium)

# Classics from this checkout, as link-only folders, so one player route opens everything.
for d in public/poetry/*/; do
  s=$(basename "$d"); [ -f "$d/manifest.json" ] || continue
  t="classic_${s}_xxxxxxxxxxxxxxxxxxxxxx"; t=${t:0:40}
  mkdir -p "$G/link-only/$t" && cp "$d/manifest.json" "$G/link-only/$t/"
done

# The production build, as deploy/release.sh makes it.
mv wrangler.jsonc wrangler.jsonc.golden-off
trap 'mv wrangler.jsonc.golden-off wrangler.jsonc 2>/dev/null || true; kill $(jobs -p) 2>/dev/null || true' EXIT
rm -rf dist
BOKS_PLATFORM=node VITE_CONFIG_NATIVE_IGNORE_WARNING=true \
  VITE_SUPABASE_URL=http://127.0.0.1:5190 VITE_SUPABASE_PUBLISHABLE_KEY=local npx vinext build > /tmp/series-golden-build.log 2>&1
mv wrangler.jsonc.golden-off wrangler.jsonc

(cd "$G/link-only" && exec python3 -m http.server 8899 --bind 127.0.0.1 > /dev/null 2>&1) &
(cd dist/standalone && PORT=5190 HOST=127.0.0.1 BOKS_LINK_ONLY_BASE_URL=http://127.0.0.1:8899 exec node server.js > /tmp/series-golden-app.log 2>&1) &
for _ in $(seq 60); do curl -sf -o /dev/null http://127.0.0.1:5190/ && break; sleep 1; done

GOLDEN=$G node $tool/capture.mjs "$G/runs/$name" --parallel 4 ${ONLY:+--only "$ONLY"}
[ -z "$against" ] || node $tool/compare.mjs "$G/runs/$against" "$G/runs/$name" ${ONLY:+--subset}
