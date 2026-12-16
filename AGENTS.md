# boks Agent Guide

boks is a focused reading feed of complete short literature - each **bok** fits a 15-minute break - built so the founder can compare recommendation algorithms by measured reading behaviour. A reader opens the app, gets one algorithmic swipe-first feed, reads with minimal interface, and leaves attributed behavioural signals.

> ## ⚠️ PRODUCTION MOVED: READ BEFORE ANY DEPLOY, MIGRATION OR SERVER CHANGE
>
> Since **2026-11-07** `https://tryboks.com` runs on **our own server in Russia** (Selectel, SSH alias `boks-app`),
> **not** on Cloudflare Workers and **not** on Supabase Cloud. Everything about it is in `docs/hosting.md`.
>
> 1. **Deploy only with `npm run deploy`** (`deploy/release.sh`). It releases with **no downtime**: two app copies are
>    switched one at a time. **Never `wrangler deploy` the app** and never restart the app containers by hand.
> 2. **If `package.json` in your checkout still has `"deploy": "... wrangler deploy ..."`, your code is out of date. STOP.**
>    Update from `github/main` first. Old code "deploys" to the retired Worker `read`: it reports success and
>    changes nothing on tryboks.com.
> 3. **Migrations: `bash deploy/migrate.sh`** (dry run), then `--apply`, **before** the code that needs them.
>    `npx supabase db push --linked` writes to the old Supabase Cloud project, which is now only a backup.
> 4. **Release only code that contains everything already live.** `npm run deploy` refuses a commit that is
>    missing anything on `github/main`; merge first. Releasing older code silently removes other people's work.
>    **Push to `main` right after the release**, or the next release (built from `main`) takes your change off the site.
> 5. **Rollback:** `bash deploy/release.sh --rollback` (also no downtime). See what is live: `bash deploy/release.sh --list`.
> 6. **After a release, a reload shows the new version.** Open tabs keep working on the old one; old scripts are kept
>    for two days, then a stale tab reloads itself once.
> 7. **Any change to production** (a release, new boks, a series piece, a data fix, server config): follow
>    `docs/agents/production-changes.md`. It has one route per kind of change, how readers are kept from noticing,
>    and what needs the user's approval first. Data on production goes through `bash deploy/sql.sh` (dry run, then `--apply`).
> 8. **A poem's words must end above the player on every phone.** A text zone has a top and no bottom, and
>    `safeZones[].height` enforces nothing. Before uploading or registering any immersive poem (a living author's
>    too - those are outside every test): `npm run fit:poem -- <manifest> --write`, then `npm run check:poems -- <manifest>`.
>    The release and Studio refuse a poem that fails. Why: `docs/reading-formats.md`, "Why words ran off the screen".

Read in this order, then the focused doc for the task:

1. `CONTEXT.md` - the glossary. Use its terms in code, tests, issues and commits.
2. `docs/project-state.md` - what is live, what is deliberately unfinished, open issues.
3. `docs/README.md` - the index: which doc owns which topic.
4. `docs/architecture.md` - module map and data flows. `docs/adr/` - why things are the way they are.

Before running anything locally, read `docs/local-environment-runbook.md`: which env file reaches which backend is not visible from the code.

Before shipping anything that calls an outside service, writes files or adds server env, read "What the server does differently from your laptop" in `docs/agents/production-changes.md`: services blocked from Russia (some only for `POST`, answering 200 HTML), Cloudflare relays and the `wrangler -c` trap, `EXDEV` between Docker mounts, hand-kept `compose.yml`/`.env`. A full release is: tests and `npm run verify:schema` → `bash deploy/migrate.sh` then `--apply` → commit → `npm run deploy` → `git push github HEAD:main` → check the logs.

## Reader rules

- The feed (`/feed`) is one algorithmic, swipe-first stream. No picker, categories or reader-chosen algorithm. The home page (`/`, with `/search`, `/premieres`, `/authors`, `/authors/classics`) is the single exception and lists only Series, the promo of the moment and authors (`docs/adr/0009-series-shelf-is-the-one-shelf.md`, `docs/adr/0019-home-page-and-feed-at-feed.md`). The reader's sections are Лента, Поиск, Главная, Вы, in that order (`components/boks/home/reader-nav.tsx`); search is server-side and bounded (`search_boks`). "Что почитать" on the cover is not a picker: it narrows the same feed for one pause (form, author group) and puts a mood first; the arm still ranks (`docs/reading-facets.md`).
- The bok owns the screen while a person reads; controls appear on story change, tap, hover or pause. Reader copy stays minimal; the interface is Russian on a Russian device and English on every other, switchable in the account panel; texts keep their own language (`docs/adr/0015-interface-language-follows-the-device.md`); the admin console and legal pages follow the same language (`docs/adr/0016-whole-app-follows-the-interface-language.md`). Every new visible string, reader or admin, goes into a `defineMessages` table with all interface languages.
- There is no "finished" button. Read, skip and drop-off are inferred from foreground time, scroll progress and swipe timing.
- Guests get one welcome on their first bok (what an account adds: the line of the day, Guess the author, a kept history), a reminder every two boks read (2, 4, 6, 8, each with its own reason), and must sign up after 10 (`lib/boks/daily/days.ts`; changed from 5 / 10 / 15 on 2026-11-15 at the owner's request). Guests may read comments; liking, commenting and following need an account.
- Sign-in is passwordless: Supabase email OTP - a magic link or the 6-digit code from the same email (`docs/adr/0006-passwordless-email-sign-in.md`). Never add password fields, reset or change-password UI.
- A person's unique address is their `@handle`; a comment is signed with the reader profile's name (first name, last name) and avatar, and leads to the reader's page `/r/<handle>`. Commenting needs a complete profile (name and place for everyone; an author's name comes from their page). Likes and follows on a reader's page are always public. Avatars and backgrounds are held items (pass rewards, premium): never offer or show one an account does not hold. A bok's byline is a per-bok pen name chosen when publishing (`docs/adr/0005-handle-is-identity-byline-is-pen-name.md`, `docs/adr/0018-reader-profile-names-comments.md`).
- Navigate between reader, author and admin with plain `<a>` anchors: vinext's `next/link` client navigation silently does nothing in this build.

## Business rules

- Algorithms are compared by attributed behaviour, never opinions.
- Every admin number is a measurement: no invented composite scores, no rate over a constant denominator, one source of truth per concept. Behaviour comes from `recommendation_events`, never from `likes` or `comments` (those are product features).
- Reading time means foreground time; a clock running on a locked phone is not a metric.
- A comparison is only worth reading if the arms produce different feeds and each arm has enough readers - measured with `npm run verify:divergence` and the lab's readiness line, not assumed.
- Admin access is `user_profiles.role`, granted from `/admin` and enforced by RLS/RPC. Never by local storage, URL flags or `user_metadata`.
- Authors: 15-minute promise and a rights statement enforced per piece before review, no limit on how many pieces an author submits (single texts or a batch of uploaded files), admin approval before publication. The cabinet links the author content licence in the Terms next to every submit.
- Ranking is TypeScript, not SQL. The database returns candidates with counters; `lib/boks/recommendations` orders them. The Worker's `/api/feed` is the canonical ranking path and writes the served feed; the browser ranks only as a labelled fallback (`docs/adr/0001-ranking-executes-in-worker.md`). Adding an algorithm stays a one-file change.
- Supabase is the only data store. Browser storage holds only the visitor id, the Supabase session and lightweight local profile state.

## Hard limits

- Never put a Supabase service-role key, or any secret, in source, frontend code, Wrangler vars, docs, screenshots or console output.
- Never load the whole catalogue into a reader or admin session: bounded batches, server-side search, sorting and pagination.
- A Series is data, never code: one row in `public.series` (the only list) plus a sealed package (manifest + media) read by the one shared player. Never list a Series in code, never write per-piece code, never overwrite a file a live Series uses. Route: `docs/agents/new-series.md`.
- Never edit an applied migration. Production has every file in `supabase/migrations/`; change the schema with a new forward migration.
- Release only with `npm run deploy` (`deploy/release.sh`: no downtime, `docs/hosting.md` -> Deploy); never `wrangler deploy` the app, `tryboks.com` is our own server since 2026-11-07. Apply migrations first (`bash deploy/migrate.sh`). Roll back only to a release that works against the current schema; otherwise repair forward.

## Change routing

| Change | Start in | Also |
|---|---|---|
| Reader experience | `components/boks/reader-feed.tsx` | `reader-behavior.ts`, `reader-events.ts`, `app/globals.css` |
| **A new Series** (any author, any format) | `docs/agents/new-series.md` | `docs/series-registry.md`, `docs/link-only-pieces.md` |
| Reading formats (cinema, immersive poem), series shelf | `docs/reading-formats.md` | `components/boks/cinema/`, `poetry/`, `series/` |
| Generating any audio | `docs/media-generation.md` | - |
| Accounts, handles, comments, reader profiles | `components/boks/user-auth-panel.tsx`, `comments-sheet.tsx`, `components/boks/reader-profile/` | `components/boks/supabase-browser-data.ts`, migrations |
| Author cabinet and uploads | `components/boks/author-cabinet/author-cabinet.tsx` | `lib/boks/author/author-files.ts`, `lib/boks/contracts.ts` |
| Admin console | `components/boks/admin-dashboard.tsx`, `components/boks/admin/` | `docs/admin-metrics.md` before adding a metric |
| Thesis studies (`/study/<key>`, Studio → Studies) | `docs/studies.md` | `lib/boks/studies/`, `components/boks/studies/` |
| Add an algorithm | one file in `lib/boks/recommendations/strategies/` + its `index.ts` | a ranking case in `lib/boks/recommendations/feed.test.ts` |
| Metrics or attribution | `lib/recsys/aggregate/metrics.ts`, `lib/boks/contracts.ts` | `specs/boks-recommendation-experiments.md` |
| Feed serving | `app/api/feed/route.ts`, `lib/boks/feed-service.ts` | `components/boks/worker-feed-breaker.ts` |
| Database | a new file in `supabase/migrations/` | `scripts/local-supabase/checks.sql`, `docs/security.md` |
| Catalogue, rights | `docs/catalogue-import.md`, `docs/copyright.md` | `lib/boks/import/` |
| Hosting, deploy, server | `docs/hosting.md` | `deploy/` (`release.sh`, `ops/switch.sh`, `compose.yml`, `Caddyfile`) |
| Anything on production: release, new boks, series piece, data fix | `docs/agents/production-changes.md` | `deploy/sql.sh`, `deploy/migrate.sh` |
| Product behaviour | `specs/boks-product-spec.md` first | - |

A database change that adds a table or view the Data API must reach grants it in the same migration (`docs/adr/0011-explicit-data-api-grants.md`). Prefer a `security definer` function with its own checks over a table grant, and never grant a write on a view.

## Validation

```bash
npm run check             # lint + typecheck + offline unit tests (incl. doc-reference check)
npm run verify:schema     # every migration + RLS checks on a throwaway Postgres (Docker)
npm run build
npm run check:deploy-target
```

CI (`.github/workflows/ci.yml`) runs all four on every push and pull request. Renaming or moving a file, or an npm script, fails `npm test` until the standing docs that name it are updated.

With a running stack, also `npm run verify:divergence` and `npm run verify:supabase` (RLS probes against the project in `.env.local`). The full product flow runs against a local stack only: `npx supabase start && npm run test:supabase`. What each layer proves: `docs/testing.md`. Before migrating production: `bash deploy/migrate.sh` (dry run; `--apply` to apply). Deploy, rollback and post-deploy checks: `docs/hosting.md`.

## Agent skills

### Issue tracker

GitHub Issues on `IvanCherep/boks` (the `github` remote; pass `-R IvanCherep/boks`). See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `CONTEXT.md` at the root, ADRs in `docs/adr/`. See `docs/agents/domain.md`.

## Record what you change

- A product rule changes: update `specs/boks-product-spec.md` with the code.
- Something ships: update `docs/project-state.md`; leave a session log in `docs/handover/` if work is left in flight.
- A hard-to-reverse, surprising trade-off: a short ADR in `docs/adr/`.
- A new domain term: `CONTEXT.md`.
