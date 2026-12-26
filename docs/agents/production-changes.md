# Changing production without readers noticing

The playbook for an agent asked to change `https://tryboks.com`: release code,
add boks, add a series piece, fix data, change the server. Each kind of change
has one route below. Follow it as written; when a task fits none of them,
stop and ask the user rather than improvising on the live server.

How the machinery itself works (two app copies, Caddy, the switch, rollback)
is in `docs/hosting.md`. This page is what to do, in order.

## The promise, and what keeps it

A reader in the middle of a poem must not see an error, a blank page or a
reload because we shipped something. What makes that true:

- **Two app copies** (`app-blue`, `app-green`) behind Caddy. A release replaces
  one at a time; the other answers everything meanwhile.
- **Warm-up and self-check.** A new copy requests its own main pages, a bok
  page and its preview image before it takes traffic. A 5xx there stops the
  release before the second copy is touched, and both go back to the live
  release (`deploy/app/serve.mjs`, `deploy/ops/switch.sh`).
- **Automatic rollback.** After the switch `npm run deploy` checks the site
  from outside; a page that keeps failing puts the previous release back.
- **Old tabs keep working.** A tab opened before the release runs the old
  client for hours or days: its scripts are kept for two days, and the
  database and API must still answer it. This is the rule most changes trip
  over (below, "Compatibility").
- **Data needs no release at all.** Boks live in the database; a new bok is in
  the feed as soon as it is published. Its embedding (feed ranking) and its
  link-preview card and loop arrive by themselves within 15 minutes (the
  `embedder` and `curtain` jobs).

## Before anything

```bash
git fetch github && git rebase github/main      # never work on a stale main
bash deploy/release.sh --list                   # what is live, what is previous
```

If `package.json` says `"deploy": "... wrangler deploy ..."`, the checkout is
out of date: stop and update (AGENTS.md, the box at the top).

**Every production command targets the server through the SSH alias
`boks-app`.** Any command with `--linked` (`supabase db push --linked`,
`supabase db query --linked`, `supabase storage cp ... --linked`) goes to the
old Supabase Cloud project, which is only a backup since 2026-11-07: it
reports success and changes nothing on tryboks.com. Older docs may still show
such commands; the routes on this page replace them.

## Never load production to check it

On 2026-12-26 a check closed the site for five minutes: it asked production for
191 link-preview pictures that were not stored yet, and the server drew them
all. Nobody else was needed for that. So:

- **Production is checked with two or three pages**, never with a loop over the
  catalogue. To know that many files arrived, compare names and sizes over SSH
  (`stat`), which costs the server nothing.
- **A check runs only after the step it checks succeeded.** Chain with `&&` or
  `set -euo pipefail`; a pipe into `grep` hides the failure of what is before it.
- **Heavy work is done on the laptop** and uploaded finished: pictures, loops,
  covers. Upload with a limit (`rsync --bwlimit=4000`).
- **Many previews change at once** (new covers, a new template): nothing special
  to do. The release itself counts what the server lacks, draws more than ten
  here and uploads them before the switch (`deploy/previews.mjs`; needs
  `ffmpeg`). It stops the release if it cannot. To look first:
  `node deploy/previews.mjs --check` after a build.
- If the waiting page does come up: stop what you started, then look at
  `tail /var/lib/boks-ops/load.log` (time, CPU %, answer ms) on the server. The
  page goes by itself after about two calm minutes.

What protects the site when somebody forgets this: the app draws one picture at
a time and rests as long after it, so drawing takes at most half of the server,
and draws nothing on an overloaded one (`lib/boks/render-queue.ts`).

## Which route

| The change | Route | Release? | Readers notice? |
|---|---|---|---|
| Code, styles, texts of the interface, images in `public/` | [Code](#code) | yes | no |
| New boks from a curated batch (public domain) | [Boks](#new-boks) | no | no |
| A few boks by hand, or an author's batch of files | `/admin` -> Catalogue | no | no |
| Fix a title or text, hide or restore a bok | [Data fix](#a-data-fix) | no | no |
| A new series piece (cinema or immersive poem) | [Series piece](#a-series-piece), whole route in `docs/agents/new-series.md` | only for files in `public/` or code | no |
| A living author's piece | [Author-held piece](#a-living-authors-piece) | no | no |
| A new table, column, RPC, policy | [Schema](#schema) | migration, then release | no |
| `deploy/ops/*`, `deploy/curtain/curtain.mjs` | travel with every release | yes | no |
| `deploy/Caddyfile` | [Server config](#server-configuration) | no | no |
| `deploy/compose.yml` (app copies only) | [Server config](#server-configuration) | the next release applies it | no |
| Restarting `db`, `rest`, `auth`, `caddy`, `mailer`; a new service; server size | **ask the user first** | - | yes, seconds |
| Change the algorithm split | `/admin` -> Recommendation lab | no | no |

### Code

```bash
npm run check                         # lint, types, tests: the release runs it too
npm run deploy                        # build, upload, switch, check
git push github HEAD:main             # right after: the next release is built from main
```

Read the release output, it says what happened:

- `switch: app-blue warm-up: {"ok":true, ...}`: each page with its status and
  time. A page slower than a second here is worth a look before it bites.
- `/ 200`, `/series 200`, `/api/geo 200` and `Live: <id>`: done.
- `failed on <id>` or `Putting <live> back`: nothing reached readers, or it
  was taken back. Read the lines before it, fix, release again.

`npm run deploy` refuses a commit that lacks anything on `github/main`; rebase,
never `ALLOW_BEHIND=1` unless the user asked for a deliberate rollback of code.

### New boks

The database does the work; nothing is released. For a curated batch
(`docs/catalogue-import.md` §4b has the file format, the licence rule and the
three duplicate guards):

```bash
node scripts/build-catalogue-sql.mjs /tmp/add.sql work/<batch>/ru.jsonl work/<batch>/en.jsonl
bash deploy/sql.sh /tmp/add.sql            # dry run: prints the counts, rolls back
bash deploy/sql.sh /tmp/add.sql --apply    # writes it
```

Then the publication-date re-spread from `docs/catalogue-import.md` §4b, the
same way (a file, dry run, `--apply`). Nothing else: within 15 minutes each new
bok has its embedding and its curtain card. Check one:
`https://tryboks.com/b/<id>` and its preview in a messenger (Telegram through
`go.tryboks.com/b/<id>`, see `docs/hosting.md`).

`deploy/sql.sh` runs the file in **one transaction** on the server, with a
60-second statement limit and a 5-second lock limit: a mistake fails whole
instead of half-applying or holding a table readers need. Always run the dry
run first and read what it printed.

### A data fix

Prefer `/admin` (Content: edit, delete, restore) when the user can do it there.
From SQL, the admin functions check `auth.uid()`; act as the `@boks` admin
inside the file:

```sql
select set_config('request.jwt.claims', '{"sub":"c990a7fc-1114-4a01-984b-e6ced9eeaa74","role":"authenticated"}', true);
select public.archive_bok('<bok id>', 'Why, and when it may come back.');
-- select public.restore_archived_bok('<bok id>');
```

```bash
bash deploy/sql.sh /tmp/fix.sql && bash deploy/sql.sh /tmp/fix.sql --apply
```

A plain `update public.reels set title = ... where id = ...` is fine for a
typo. Never `delete` a bok: archive it; deletion is the admin console's
two-step `delete_archived_bok`.

### A series piece

**The whole route is `docs/agents/new-series.md`**: which of four cases
applies, what to produce, the rules, the checks. Here is only how each case
touches production.

- The Series registry (`public.series`) is the only list of Series. A
  registry row shows on the next page load, with no release. A release is
  needed only for code or for files in `public/`.
- **A living author's piece, through their page** (the usual case): upload the
  folder, attach it to the page's work in Studio. The registry row writes
  itself when the work is published. No release, no hand-made row.
- **A classic with files in `public/poetry/<slug>/`**: release the files
  first ([Code](#code)), then add its registry row through `deploy/sql.sh`
  (`docs/series-registry.md`, "Registering a Series by hand"). A row that
  points at files not yet served puts a piece on the shelf that does not open.
- **Cinema** still needs its scenes and narration in `components/boks/cinema/`,
  so it is code first, row second, as for a classic.
- Check: `npx tsx --tsconfig tsconfig.json scripts/series-registry/backfill.mts --check`
  and `npm run check:poems` (it reads link-only manifests from production;
  the release runs it too and stops on a failure).

Files under `public/` are served from disk by Caddy and cached for an hour.
**Do not replace a file that a live page already uses with different content
under the same name**; give the new version a new name. Old tabs and caches
keep asking for the old one.

### A living author's piece

The repository is public. A living author's text, recording and photos never
go into git, even with permission to publish on boks. They live in the
server's link-only folder; `docs/link-only-pieces.md` has the whole procedure.
The production parts:

```bash
rsync -a <scratch folder>/ boks-app:/opt/boks/link-only/<token>/   # the files
bash deploy/sql.sh <scratch>/bok.sql                                # only if the team makes the bok itself: dry run
bash deploy/sql.sh <scratch>/bok.sql --apply
```

Through the author's page no SQL is needed: the author publishes, and the
registry follows (`docs/agents/new-series.md`, route A). The SQL file, when
there is one, stays in the scratch folder: it holds the author's text.

### Schema

A migration must be survivable by the code already live **and** by old tabs,
because it is applied before the release and both keep running after it.

1. Write a new file in `supabase/migrations/` (never edit an applied one),
   additive only: new tables, new nullable columns or columns with defaults,
   new RPCs, new versions of RPCs under the same signature that still return
   what the old client reads. Grants in the same file (`docs/adr/0011-explicit-data-api-grants.md`).
2. `npm run verify:schema` (a throwaway Postgres).
3. `bash deploy/migrate.sh` (dry run: lists what production lacks), then
   `bash deploy/migrate.sh --apply`.
4. Release the code that uses it ([Code](#code)).
5. Removing or renaming something old is a **later** migration, after a
   release has stopped using it and old tabs have had two days.

A migration that rewrites a big table or takes a long lock is a short outage
for readers: ask the user, and plan it for the quiet hours (night, Moscow
time).

### Server configuration

These are not in a release; change them deliberately.

- **Caddyfile.** Validate by reading the diff, then copy without replacing the
  file (the container's bind mount would keep the old one) and reload, which
  drops no connection:

  ```bash
  ssh boks-app 'cd /opt/boks && diff Caddyfile -' < deploy/Caddyfile
  rsync --inplace deploy/Caddyfile boks-app:/opt/boks/Caddyfile
  ssh boks-app 'cd /opt/boks && docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile'
  ```

- **compose.yml.** Diff first: the server's copy may hold a change that is not
  in git, and copying over it loses it. A change to the app copies takes
  effect at the next release (the switch recreates them); never `docker
  compose up` them by hand. A change to any other service needs `docker
  compose up -d <service>`, a few seconds of outage: ask the user.
- **deploy/ops/, deploy/curtain/curtain.mjs.** Copied by every release. A
  change to `deploy/curtain/Dockerfile` needs `docker compose --profile jobs
  build curtain` on the server.

## Compatibility: the rules that keep old tabs alive

- An RPC or view the browser calls keeps its name, its arguments and the
  fields it returns until a later release; add, never change in place.
- A route (`/b/<id>`, `/series`, `/@handle`, `/api/...`) never disappears in
  one step; redirect the old one.
- Static files under `public/` keep their content under their name (see the
  series section); built scripts under `/_next/static/` are hashed and safe.
- Every visible string goes through `defineMessages` in all interface
  languages (AGENTS.md); a release that forgets one shows the key to readers.

## After a change

```bash
bash deploy/release.sh --list                     # what is live
ssh boks-app 'journalctl -t boks-app --since "-1h" -o cat | grep -iE "error|fail|unhandled" | sort | uniq -c | sort -rn | head'
```

The app logs only its start, stop and errors, so an empty answer means no
errors. Alerts (a service down, the overload page, disk, mail) go to Telegram
by themselves (`deploy/ops/alerts.sh`, `overload.sh`).

## When it goes wrong

| What | Do |
|---|---|
| A release misbehaves after `Live:` | `bash deploy/release.sh --rollback` (no downtime; only to a release that works with the current schema) |
| A rollback refused by the self-check while the database itself is down | on the server: `cd /opt/boks && NO_SELF_CHECK=1 ops/switch.sh <id>` |
| A data change was wrong | write the reverse SQL and run it the same way; there is no undo button |
| The overload page is on (`flags/busy.on`) | it switches itself off after about 2 calm minutes; do not release into it. Check its rules on real samples with `ops/overload.sh --replay <load.log>` |
| Anything you do not understand on the server | stop, show the user what you saw |

## Never

- `wrangler deploy`, or anything with `--linked`, for production.
- `supabase config push`: it clears the mail password and stops every sign-in email.
- `docker compose restart` / `up` of the app copies by hand; `restart caddy`
  for a Caddyfile change.
- Editing an applied migration; `delete` on `reels`.
- A living author's text, recording or photo in git.
- Releasing without pushing to `github/main` right after.

## What the server does differently from your laptop

Each of these passed every local check and then broke on production.

- **Outbound traffic from Russia is filtered per service, and per method.**
  Telegram is unreachable; ElevenLabs answers `GET` (models, subscription)
  normally but answers every `POST` with an "Access restricted" HTML page and
  **HTTP 200**. A reachability probe is not proof: from the server, send the
  exact request the feature makes (method, path, body shape) and look at the
  status, the `content-type` and the first bytes. Yandex Cloud works directly.
- **The way round is a Cloudflare Worker relay** with a shared key, one per
  service, allowing only the paths the feature uses: `deploy/telegram-relay`
  (`boks-telegram`), `deploy/elevenlabs-relay` (`boks-elevenlabs`). The real
  API key stays on the server and travels in its usual header.
- **Deploy a relay with `npx wrangler deploy -c wrangler.toml` from its own
  folder, and pass `-c wrangler.toml` to `wrangler secret` too.** Without it,
  wrangler follows `.wrangler/deploy/config.json` at the repository root to the
  retired `read` Worker: a secret lands there and the relay answers 404. After
  a deploy, call the relay without the key and expect 403, not 404.
- **Treat a 200 that is not JSON as the service failing**, never parse it
  blindly: a block page, a captcha or a proxy error all come as 200 HTML.
- **Each Docker bind mount is its own filesystem.** `rename()` from one mount
  to another fails with `EXDEV` (on the laptop both folders are on one disk and
  it works). Copy into a temporary name beside the target, inside the target
  mount, then rename there.
- **`compose.yml` and `.env` on the server are not in a release.** Change them
  by hand, keep a backup (`cp compose.yml compose.yml.bak-<what>`), check with
  `docker compose config -q`, mirror the change in `deploy/compose.yml` in git,
  then `docker compose up -d <service>` for that service (never the app
  copies). A container sees a changed `.env` only after it is recreated.
- **Secrets never pass through your output.** Generate and store a key in one
  pipeline (`K=$(openssl rand -hex 32); printf %s "$K" | npx wrangler secret put
  RELAY_KEY -c wrangler.toml; printf 'X=%s\n' "$K" | ssh boks-app 'cat >> /opt/boks/.env'`),
  and check it arrived by counting lines (`grep -c '^X=' .env`), never by
  printing it. Do not read the user's key files; the user adds those keys.
- **Read-only questions to the production database**: put the `select` in a
  file and run `bash deploy/sql.sh <file>` (it rolls back). Piping SQL into
  `docker compose exec -T db psql` over SSH returned nothing at all.
- **Background workers report through log lines.** The Series worker logs
  `series: ALERT …` for failures that are ours (a service out of money or
  blocked, an unexpected error); `deploy/ops/alerts.sh` forwards new ones to
  Telegram each minute. A new worker that can fail for reasons the user cannot
  fix should log the same way and say on screen that the team already knows.
- **Git remotes:** `origin` in some checkouts is not GitHub. Push with
  `git push github HEAD:main`, then `git log github/main -1` to confirm.
- **SSH sometimes times out once** (`Operation timed out`); retry with
  `-o ConnectTimeout=15` before suspecting the server.

## Working as an agent in Claude Code

The auto-mode permission classifier may refuse production commands (SSH
reads and writes, `npm run deploy`) even after the user approved the task. Do
not try to get around it. Give the user each command on its own line as `!
<command>`, one per message line, never chained with `&&` across separate
steps (a combined input has run only its first part), and continue from the
output they paste back.
