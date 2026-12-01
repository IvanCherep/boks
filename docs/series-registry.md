# The Series registry

Where every Boks Series is recorded, and the road from three registries to
one, taken so that no reader sees a change on the way.

## The idea

A Series is a **sealed package**: one manifest (`manifest.json`, the words,
timings, frames, effects) and its media, read by one shared player. A Series
carries no code of its own. What makes one piece unlike another is data the
player already understands: its frames, its timings, and effects chosen by
name from the shared library (`lib/boks/poetry/gesture.ts`,
`components/boks/poetry/gesture-overlay.ts`).

That is what lets the catalogue grow to tens of thousands of pieces and stay
correct: a package written today is read the same way in five years, by
today's player or by one rewritten in another language, because it is only
data with a declared format version. Code per piece would have to be kept
working by hand, piece by piece.

Who a Series belongs to (author, page, section of the shelf) is a field in
the database, never a folder path: handles change, works have two authors,
rights move.

**Making a new Series, step by step, for agents: `docs/agents/new-series.md`.**

## Where Series are recorded

Since 2026-12-02 in one place, `public.series`. It is filled three ways:

| How a row gets there | For | (2026-12-02) |
|---|---|---|
| by hand, `deploy/sql.sh` | classics in `public/poetry/`, «Лев и собачка», Прохоров, Мальо-Субботина | 47 |
| by itself, trigger on `author_space_works` | authors who publish from their page | 59, 52 published |
| `backfill.mts` (state `link`) | folders in `/opt/boks/link-only/` with no bok: demos, review copies | 7 |

Before 2026-12-02 the first group was listed in code (`poems.ts`,
`series-catalogue.ts`); nothing in the repository lists Series now.

## The road

Every step leaves the site exactly as it was; the golden frames
(`docs/series-golden.md`) and the registry check prove it before release.

0. **Golden frames** (done 2026-12-01, 1 172 frames) of every Series, Воденников densely, as the reference.
1. **The registry table** (live 2026-12-01) `public.series`, filled from the three places by
   `scripts/series-registry/backfill.mts` (SQL kept in `~/boks-secrets`, it
   names unpublished links). `backfill.mts --check` compares it with what
   the site shows, cards included; it never undoes the team's Hide.
2. **Format version** (done 2026-12-01, `lib/boks/poetry/format-version.ts`).
   Every manifest is read through `readPoemManifest`: without
   `formatVersion` it is version 1, a newer one than the player knows is
   refused. New manifests write it. No stored file is ever rewritten; when the format
   changes, the player reads old versions through a pure, tested upgrade.
   Effects that change behaviour get a new name (`rain@2`); old pieces keep
   the old one.
3. **The site reads the registry** (2026-12-02, migration `20261202100000`).
   `get_boks_series_registry()` answers, with the authors' sections, in the
   same request the feed and the shelf already wait for
   (`components/boks/series/live-series.ts`): the Series shown today with
   their cards and manifests, and the boks whose Series the team hid.
   `poemManifestFor`, `isBoksSeriesPiece` and `seriesPieceFor` - the three
   questions every surface asks - read a hidden Series as an ordinary text,
   and open a Series only the registry knows. (Until step 5 the code lists
   still won where they spoke.) **Studio → All Series** lists every Series and hides or shows one at
   once, no release. An author's page keeps its rows in step by itself
   (trigger `boks_series_sync_author_work`; a re-recording withdraws the
   Series before it, `replaced_by`). `scripts/series-registry/behaviour.sql`
   exercises all of it against a local database in a transaction it rolls
   back.
5. **Classics leave the code** (2026-12-02, migration `20261202120000`).
   `poems.ts` and `series-catalogue.ts` list nothing: the registry is the
   only list of Series, and `series_shelf_sections` the only list of the
   sections above the shelf and their order (Studio → All Series → Sections
   on the shelf; an author's section is tied to their page, so a new @handle
   keeps its place). Each release takes the registry as the site serves it
   (`scripts/series-registry/snapshot.mts`) into the build
   (`registry-snapshot.ts`, not in git), so the first paint and the server
   (link previews, curtains) know every Series at once; the live answer
   replaces it in the browser. Tests use `registry-fixture.json` (the code
   lists of 2026-12-02, fake folders for living authors). The old lists are
   kept, outside git, in `~/boks-secrets/series-registry/code-lists-2026-12-02.json`.
4. **New Series as revisions**: `series/<id>/r<n>/`, immutable, an edit is a
   new revision and the registry points at it; rollback is pointing back.
   Old `/l/<token>` links keep working for ever.
6. **Object storage and CDN** (Selectel S3) for media, when the server's
   disk or the catalogue's size asks for it (a Series is about 4 MB).

## Registering a Series by hand

An author's Series published from their page registers itself. Anything
else - a classic in `public/poetry/<slug>/`, a piece the team publishes for an
author - is one row, from a scratch SQL file through `deploy/sql.sh` (dry run
first, then `--apply`). The bok must be published first.

```sql
insert into public.series (bok_id, format, storage, storage_key, state, language,
  title, author_name, duration_seconds, scenes, moments, cover, cover_focus, premiered_on, note)
values ('<bok id>', 'poem', 'public', 'poetry/<slug>', 'published', 'ru',
  '<title>', '<author>', <seconds>, <pictures>, 0, '/series/<name>.webp', '50% 40%', current_date,
  'registered by hand');
-- a living author's: storage 'link-only', storage_key '<token>', cover '/l/<token>/f/cover.webp'
```

The site shows it on the next page load; the next release puts it in the
snapshot. A section of its own: a `series_shelf_sections` row with
`story_ids` in their order (`from_day`, `until_day` for a season). Check
with `npx tsx --tsconfig tsconfig.json scripts/series-registry/backfill.mts --check`
and `npm run check:poems`.

## States

`draft` made, shown to nobody · `link` opens only by its link · `published`
on the shelf and in the feed · `hidden` taken off by the team, kept ·
`withdrawn` taken off by the author, or replaced by a newer Series
(`replaced_by`).
