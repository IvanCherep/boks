#!/usr/bin/env bash
# Release boks to the server with no downtime. Run from the repository root
# on a machine with the `boks-app` SSH alias. The values the build needs are
# read from the server's /opt/boks/.env over SSH; nothing secret is kept locally.
#
#   npm run deploy                      check, build, upload and switch the committed HEAD
#   bash deploy/release.sh --list       releases on the server, which one is live
#   bash deploy/release.sh --rollback   back to the release that was live before
#   bash deploy/release.sh --rollback <id>
#
# deploy/ops/, deploy/curtain/curtain.mjs and the facet labeller
# (deploy/embedder/facets.mjs + its bundled library) are copied with every release. Other server
# configuration (compose.yml, Caddyfile, mailer/) is not part of a release: it
# changes rarely and is copied by hand (docs/hosting.md -> Deploy).
# Migrations are not part of it either: deploy/migrate.sh, before the release.
#
# Refuses a commit that does not contain everything on GitHub's main branch:
# a release replaces what is live, and older code would take shipped work off
# the site.
#
# Environment: ALLOW_DIRTY=1 releases uncommitted changes (the release id says
# "-dirty"); ALLOW_BEHIND=1 releases a commit behind main; SKIP_CHECKS=1 skips
# lint, typecheck and tests; SKIP_PREVIEWS=1 releases without looking at the
# link previews (deploy/previews.mjs); BOKS_HOST overrides the SSH alias.
set -euo pipefail
cd "$(dirname "$0")/.."

HOST=${BOKS_HOST:-boks-app}
ORIGIN=https://tryboks.com
REMOTE=/opt/boks
remote() { ssh -o LogLevel=ERROR "$HOST" "cd $REMOTE && $*"; }
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }

case "${1:-}" in
  --list)
    remote 'echo "live: $(cat releases/CURRENT 2>/dev/null)  previous: $(cat releases/PREVIOUS 2>/dev/null)"; ls -1 releases | grep -v -e CURRENT -e PREVIOUS'
    exit 0 ;;
  --rollback)
    target=${2:-$(remote 'cat releases/PREVIOUS')}
    [ -n "$target" ] || { echo "No previous release recorded; pass an id from --list." >&2; exit 1; }
    say "Rolling back to $target"
    remote "ops/switch.sh $target"
    exit 0 ;;
  "") ;;
  *) echo "usage: deploy/release.sh [--list | --rollback [id]]" >&2; exit 2 ;;
esac

remote true || { echo "Cannot reach $HOST over SSH. docs/onboarding.md has how to get access." >&2; exit 1; }
sha=$(git rev-parse --short HEAD)
if [ -n "$(git status --porcelain)" ]; then
  [ "${ALLOW_DIRTY:-}" = 1 ] || { git status --short; echo "Uncommitted changes. Commit first, or ALLOW_DIRTY=1." >&2; exit 1; }
  sha="$sha-dirty"
fi
id="$(date +%Y%m%d-%H%M%S)-$sha"

# A release replaces what is live. Code that lacks a commit already on the
# shared main branch would silently take someone's shipped work off the site.
gh_remote=$(git remote -v | awk '/IvanCherep\/boks(\.git)? \(fetch\)/{print $1; exit}')
if [ -n "$gh_remote" ]; then
  git fetch -q "$gh_remote" main
  if ! git merge-base --is-ancestor "$gh_remote/main" HEAD; then
    [ "${ALLOW_BEHIND:-}" = 1 ] || {
      echo "This commit is missing work that is on $gh_remote/main:" >&2
      git log --oneline "HEAD..$gh_remote/main" | head -10 >&2
      echo "Merge or rebase onto $gh_remote/main first (ALLOW_BEHIND=1 overrides, for a deliberate rollback of code)." >&2
      exit 1
    }
  fi
else
  echo "warning: no remote for IvanCherep/boks; cannot check that this commit contains main" >&2
fi

# The Series registry as the site serves it, into the build
# (components/boks/series/registry-snapshot.ts): first paint and link previews
# know every Series without waiting. Taken before the checks, which read it.
say "Series registry snapshot"
ANON_KEY=$(remote 'sed -n "s/^ANON_KEY=//p" .env')
[ -n "$ANON_KEY" ] || { echo "No ANON_KEY in $REMOTE/.env on $HOST" >&2; exit 1; }
BOKS_REGISTRY_ORIGIN=$ORIGIN BOKS_ANON_KEY="$ANON_KEY" npx tsx --tsconfig tsconfig.json scripts/series-registry/snapshot.mts

if [ "${SKIP_CHECKS:-}" != 1 ]; then
  say "Checks: lint, typecheck, tests"
  npm run check
  # Every registered poem, the living authors' ones too: those live in
  # link-only storage, outside the tests, and are read from production here.
  # Upload a fixed manifest before releasing, not after.
  say "Series poems: every stanza above the player"
  npm run --silent check:poems
fi

say "Build $id"
[ -s components/boks/series/registry-snapshot.json ] || { echo "No Series registry snapshot" >&2; exit 1; }
# vinext builds a Cloudflare Worker whenever wrangler.jsonc exists; hide it.
mv wrangler.jsonc wrangler.jsonc.release-off
trap 'mv wrangler.jsonc.release-off wrangler.jsonc 2>/dev/null || true' EXIT
rm -rf dist
BOKS_PLATFORM=node VITE_CONFIG_NATIVE_IGNORE_WARNING=true \
  VITE_SUPABASE_URL=$ORIGIN VITE_SUPABASE_PUBLISHABLE_KEY="$ANON_KEY" npx vinext build
mv wrangler.jsonc.release-off wrangler.jsonc
out=dist/standalone
BOKS_BACKEND=$ORIGIN node scripts/check-deploy-target.mjs $out/dist/client $out/dist/server
node deploy/precompress.mjs $out/dist/client
# The facet labeller's library: the rubric and the model calls from lib/, one file.
npx esbuild lib/boks/facets/job.ts --bundle --platform=node --format=esm --target=node22 --log-level=warning --outfile=dist/embedder/facets-lib.mjs
# The Series recorder's worker, one file: it imports the app's TypeScript (lib/).
npx esbuild scripts/series-worker.mts --bundle --platform=node --format=esm --target=node22 --log-level=warning --outfile=dist/series/worker.mjs
# The daily letters' sender, one file, run inside the mailer (it holds the Resend key) by ops/digest.sh.
npx esbuild scripts/notifications/digest-job.mts --bundle --platform=node --format=esm --target=node22 --log-level=warning --outfile=dist/notifications/digest.mjs
cp deploy/app/serve.mjs $out/serve.mjs
printf '{"id":"%s","commit":"%s","built":"%s"}\n' "$id" "$(git rev-parse HEAD)" "$(date -u +%FT%TZ)" > $out/release.json

# Link previews this release changes for many boks at once (new covers, a new
# template) are drawn here and uploaded before the switch, so the server never
# has to draw them all itself: that closed the site on 2026-12-26. Fails the
# release if they cannot be made. SKIP_PREVIEWS=1 only for an urgent fix.
if [ "${SKIP_PREVIEWS:-}" != 1 ]; then
  say "Link previews"
  BOKS_ANON_KEY="$ANON_KEY" BOKS_HOST="$HOST" node deploy/previews.mjs
fi

say "Upload"
live=$(remote 'cat releases/CURRENT 2>/dev/null' || true)
# Files with the same content as in the live release become hard links. A
# fresh build gives every file a new time, so compare content (--checksum) and
# do not keep times (no -t): --link-dest links only files equal in every kept
# attribute.
link=(); [ -n "$live" ] && link=(--checksum --link-dest="$REMOTE/releases/$live")
rsync -rlpz ${link[@]+"${link[@]}"} "$out/" "$HOST:$REMOTE/releases/$id/" -e "ssh -o LogLevel=ERROR"

# The server's scripts (switch.sh among them) travel with the release, so the
# switch below is always the one this commit expects. Each file is replaced
# whole (written aside, then renamed), so a script running from cron finishes
# on the version it started with.
say "Server scripts"
rsync -rlpz --checksum --itemize-changes deploy/ops/ "$HOST:$REMOTE/ops/" -e "ssh -o LogLevel=ERROR" \
  | sed -n 's/^[<>]f[^ ]* /  updated ops\//p'
# The curtain job's script is mounted into its container, read on each run.
rsync -lpz --checksum --itemize-changes deploy/curtain/curtain.mjs "$HOST:$REMOTE/curtain/curtain.mjs" -e "ssh -o LogLevel=ERROR" \
  | sed -n 's/^[<>]f[^ ]* /  updated curtain\//p'
# The ribbon job (code, fonts, logo, its compose file); its container mounts it.
rsync -rlpz --checksum --itemize-changes --exclude node_modules deploy/ribbon/ "$HOST:$REMOTE/ribbon/" -e "ssh -o LogLevel=ERROR" \
  | sed -n 's/^[<>]f[^ ]* /  updated ribbon\//p'
# The book flight job (code, the designer's motion, its compose file); its container mounts it.
rsync -rlpz --checksum --itemize-changes --exclude node_modules deploy/book-flight/ "$HOST:$REMOTE/book-flight/" -e "ssh -o LogLevel=ERROR" \
  | sed -n 's/^[<>]f[^ ]* /  updated book-flight\//p'

# The daily letters' sender, in the mailer's mounted folder (read on each run).
rsync -lpz --checksum --itemize-changes dist/notifications/digest.mjs "$HOST:$REMOTE/mailer/digest.mjs" -e "ssh -o LogLevel=ERROR" \
  | sed -n 's/^[<>]f[^ ]* /  updated mailer\//p'

# The facet labeller (run by ops/embed.sh in the embedder's folder, which
# keeps its node_modules): its script and the library bundled above.
rsync -lpz --checksum --itemize-changes deploy/embedder/facets.mjs dist/embedder/facets-lib.mjs "$HOST:$REMOTE/embedder/" -e "ssh -o LogLevel=ERROR" \
  | sed -n 's/^[<>]f[^ ]* /  updated embedder\//p'

remote 'mkdir -p series series-drafts'
# The Series recorder's worker: its Dockerfile, and the bundled worker it mounts.
# A changed worker is restarted (a build it was in the middle of is queued again).
series_changed=$( { rsync -lpz --checksum --itemize-changes deploy/series/Dockerfile "$HOST:$REMOTE/series/Dockerfile" -e "ssh -o LogLevel=ERROR";
  rsync -lpz --checksum --itemize-changes dist/series/worker.mjs "$HOST:$REMOTE/series/worker.mjs" -e "ssh -o LogLevel=ERROR"; } | sed -n 's/^[<>]f[^ ]* /  updated series\//p')
if [ -n "$series_changed" ]; then
  echo "$series_changed"
  remote 'docker compose ps --services --status running | grep -qx series && docker compose restart series >/dev/null && echo "  restarted series" || true'
fi

say "Switch"
remote "ops/switch.sh $id"

say "Check $ORIGIN"
# From outside, through Caddy. Three tries per page, so a blip on this
# machine's network does not undo a good release; a page that keeps failing
# puts the previous release back.
for path in / /series /api/geo; do
  for try in 1 2 3; do
    code=$(curl -s -o /dev/null -m 15 -w '%{http_code}' "$ORIGIN$path" || true)
    [ "$code" = 200 ] && break
    sleep 3
  done
  echo "$path $code"
  if [ "$code" != 200 ]; then
    if [ -n "$live" ] && [ "$live" != "$id" ]; then
      echo "$path answers $code. Putting $live back." >&2
      remote "ops/switch.sh $live" || echo "Rollback failed too. Look at the server." >&2
    else
      echo "$path answers $code, and there is no earlier release to go back to." >&2
    fi
    exit 1
  fi
done
say "Live: $id"
