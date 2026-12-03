# Making a new Series

The route for an agent asked to make a Boks Series. Each kind of Series
has one route here: what to produce, where it goes, how it is registered,
what to check, and what needs the user's yes. It links to the documents
that own the craft; it does not repeat them.

Read first, in this order: "The rules" below, then the route for your case.
Why the system is shaped this way: `docs/series-registry.md`.

## The model in five lines

1. A Series is a **sealed package**: one `manifest.json` (words, word times,
   pictures, zones, effects by name) plus its media. It has **no code of its
   own**: one shared player reads every package
   (`components/boks/poetry/immersive-poem.tsx`).
2. **`public.series` is the only list of Series.** No file in this
   repository lists Series any more. A Series the registry does not know is
   not on the shelf and does not open from the feed.
3. Who a Series belongs to (author, page, section of the shelf) is a
   **database field**, never a folder or a file name.
4. The shelf's **sections and their order** are rows in
   `series_shelf_sections`, changed in Studio → «Все Series» → «Разделы на
   полке». No release is needed.
5. Every release bundles a **snapshot of the registry**, taken from
   production (`scripts/series-registry/snapshot.mts`). The live answer
   replaces it in the browser. So a registry change shows on the next page
   load, and a release is needed only for code or for files in `public/`.

## The rules

Every one of these broke something once, or would have.

- **No code per piece, ever.** No component, no `if (id === ...)`, no
  per-author folder of scripts. When a piece needs something the player
  cannot do, add a preset, a scene-map field, or an effect to the shared
  library (`lib/boks/poetry/gesture.ts`, `components/boks/poetry/gesture-overlay.ts`),
  usable by every piece. An effect that changes behaviour gets a **new
  name** (`rain@2`); old pieces keep the old one.
- **Never list a Series in code.** `poems.ts` and `series-catalogue.ts` hold
  logic only. Do not add ids, manifests or covers to them. Tests use
  `components/boks/series/registry-fixture.json`, a frozen copy: do not add
  new pieces to it either.
- **A living author's text, voice, photo, cover or token never goes into
  git**, not even with their permission to publish. The repository is public.
  Their files live in the server's link-only folder `/opt/boks/link-only/<token>/`,
  served as `/l/<token>/f/<file>` (`docs/link-only-pieces.md`). SQL that holds
  their text or an unpublished token stays in a scratch folder outside the
  repository (`~/boks-secrets/...`).
- **Never overwrite a file a live page uses.** Old tabs, caches and the
  link-preview job keep asking for it. Give a changed file a new name, and
  point the manifest at it.
- **Do not edit a published manifest's meaning.** A manifest without
  `formatVersion` is version 1, and the player must keep reading it the way it
  always did. `scripts/build-poem-manifest.mjs` writes `formatVersion`; never
  rewrite old manifests to a new format, add an upgrade in
  `lib/boks/poetry/format-version.ts` instead.
- **Every poem fits every phone before it is registered**:
  `npm run fit:poem -- <manifest> --write`, then
  `npm run check:poems -- <manifest>`, which must end with "fit every phone". Studio
  and the release refuse a poem that fails (`docs/reading-formats.md`, step 8a).
- **Only the words that are heard are shown.** No unread epigraph, dedication
  or title; an untitled poem is named by its first read line.
- **No tap or hold gestures and no hints in new Series.** The effect comes
  from frame changes on the word and from effects that run by themselves.
- **Loudness:** the voice at −22 LUFS integrated, gain only (no compression,
  no resampling of an engineer-cleaned archive voice); music about 21 dB under
  the voice. How: `docs/reading-formats.md` §1 and §4, `docs/media-generation.md`.
- **A bok is never deleted** and a registry row is never deleted. To take a
  Series off, hide it in Studio (`hidden`); the bok stays as text.
- **Production commands go through `boks-app`** (`deploy/sql.sh`,
  `deploy/migrate.sh`, `npm run deploy`). Anything with `--linked` writes to the
  retired Supabase Cloud project and changes nothing on tryboks.com.

## What needs the user's yes

| Action | Ask first? |
|---|---|
| Producing files in a scratch folder, local checks, local preview | no |
| Uploading a folder to `/opt/boks/link-only/<token>/` (reachable only by its link) | no, but say so |
| Anything readers can see: a bok, a registry row with state `published`, a shelf section, a release | **yes** |
| Hiding, withdrawing, replacing a live Series | **yes** |
| A message or letter to an author | **yes**, always |

Changes that readers can see are tried locally first, then released.

## Which route

| The case | Route | Who registers it |
|---|---|---|
| A living author who has, or will have, a page on boks (the usual case) | [A: through the author's page](#a-through-the-authors-page) | the database, by itself |
| A demo or a review copy for one person, no bok | [B: a link only](#b-a-link-only) | you, as state `link` |
| A public-domain poem (a classic), files in this repository | [C: a classic](#c-a-classic-in-the-repository) | you, by hand, after the release |
| Prose read over scenes (cinema) | [D: cinema](#d-cinema) | you, by hand; needs code |
| A living author's piece the team publishes without a page | avoid; use route A. If the user insists: route C's SQL with `storage 'link-only'` | you, by hand |

### Producing the package (routes A, B, C)

The craft of a poem, from recording to manifest, is
`docs/reading-formats.md` §4 "Adding a poem". For a living author's piece
use the same steps with every file in a scratch folder outside the
repository, then `docs/link-only-pieces.md` "Making one". In short:

1. The text exactly as the bok has it (or as the author sent it).
2. The voice: the author's own recording, or a generated one
   (`docs/media-generation.md`). Word times from forced alignment, checked
   against speech-to-text (`docs/link-only-pieces.md`, the paragraph on
   authors who read their own piece).
3. Pictures. **You cannot draw them**: before anything else, tell the user
   how many, in what format, and give the prompts (`docs/reading-formats.md`,
   "What you must tell the user first"). Or generate them with the Series
   recorder in Studio (`docs/series-recorder.md`).
4. A scene map, then the manifest:
   `node scripts/build-poem-manifest.mjs ...` (writes `formatVersion`).
5. For a link-only piece, point `audio`, `theme.src` and every scene `image`
   at `/l/<token>/f/<file>`, flat (no subfolders). The token:
   `python3 -c "import secrets; print(secrets.token_urlsafe(16))"`.
6. Fit and check (the rule above).
7. Add a `cover.webp` (720 px wide, from one of the frames; its card copies
   `cover.s.webp` and `cover.t.webp` via `node scripts/images/cover-variants.mjs <folder>`) and a
   `curtain-share.jpg`. The link preview is drawn from it before
   publication (`docs/link-only-pieces.md`, "Previews ahead of publication").
   Build the manifest with the title and the author's name exactly as they
   will be published.

### The working pipeline for a batch of authors' poems

The recent batches (friends 2026-11-26, classics 2026-11-27, Аксёнова and
Гофман 2026-11-30) were made with one pipeline. It lives **outside the
repository**, one scratch folder per batch, because the folder also holds the
authors' texts and voices. Start a new batch by copying the tools from the
latest one, `~/boks-secrets/aksenova-gofman-2026-11-30/`: read its
`README.md` first, and change the hard-coded batch path at the top of each
script.

| Stage | Tool (in the batch folder) | What it does |
|---|---|---|
| Master the voice | `tools/master.sh <n> "<filters>"` | the batch's clean-up filters, then gain to −22 LUFS, limiter |
| Word times | `tools/align.mjs`, `tools/merge.py` | ElevenLabs forced alignment plus speech-to-text, merged: a short word that opens a line after a pause takes the STT start |
| Lead and tail | `tools/pad.py <n> <lead> <tail>` | silence before the first word (about 2–2.5 s) and after the last (6–7 s), shifting the times to match |
| Music | `music/gen.sh`, then `tools/theme2.sh <n> 21` | ElevenLabs Music from `music/prompts.json`; compressed, ducked under the voice, **21 dB under speech**, pauses capped at −9 dB |
| Frame prompts | `prompts/` | the prompts the user takes to an image model (you cannot draw) |
| Align extra frames | `tools/register2.py` | warps an edited frame onto its base frame, pixel for pixel, so the dissolve does not jump |
| Plan | `<batch>/build/plan.py` → `<batch>/build/spec.json` | per piece: scenes with their first line, text preset, zone `y`, cue word, effects that run by themselves |
| Pack | `<batch>/build/pack.sh <n>` | frames to WebP q80 at 941×1672, cover and `curtain-share.jpg`, the manifest through the repository's `lib/boks/poetry/build-manifest.mjs`, `fit:poem --write`, `check:poems`, then copies to `upload/<token>/` |
| Upload | `ship.sh` | rsync of `upload/*` to `boks-app:/opt/boks/link-only/`, then checks that every manifest answers 200 |

House rules these batches settled, which no test checks:

- **The frames carry the effect.** An **EDIT** frame has the same framing
  as its base and dissolves in on a cue word (`pair`). A **NEW** frame is a
  scene of its own from a line. A **FINALE** frame comes after the last
  word. Ambient effects run by themselves: `snow`, `rain`,
  `falling-leaves`, `candle-glow`, `sky-flare`, `morok`. See `SceneAmbience`
  in `lib/boks/poetry/gesture.ts`.
- **No picture twice in one Series**, even on a refrain.
- **Two rows of text per picture.** The player shows two rows per picture, so
  a third line takes the top row.
- **When the author's voice says another word than the printed text**, the
  Series follows the voice. The page text stays as the author wrote it.
- **Set `stanzaStart`** on the first line of each stanza, from the text's
  blank lines. «Читать текст» uses it to show the gaps between stanzas.
- **A changed cover frame does not redraw its preview by itself.** The look
  key ignores the image's bytes. Move the old
  `curtain/prepared/<token>-*` aside on the server and let the curtain job
  run again.
- **The page's shelf card** (`series_card.scenes`, `seconds`) must match the
  manifest after every rebuild.

Moving these tools into the repository as one generic, tested pipeline is
the next step for this route. Until then, the latest batch folder is the
reference.

### A: through the author's page

The registry fills itself: a trigger on `author_space_works`
(`boks_series_sync_author_work`) writes the row when a work has a Series and
keeps it in step. **Do not insert a `public.series` row for this route.**

1. Produce the package (above) and upload it:
   `rsync -a <folder>/ boks-app:/opt/boks/link-only/<token>/`.
2. Open `https://tryboks.com/l/<token>` on a phone and play it through.
3. In Studio, attach it to the author's work: «Ведение авторов» → «Boks
   Series в работе» → cover, token, «Отправить автору»
   (`docs/author-runbook.md`; the call is `studio_set_space_work_series`).
   For a page the team prepares, the work's shelf card is
   `author_space_works.series_card` = `{"seconds", "scenes", "moments", "focus"}`
   from the manifest, and the page is marked `author_spaces.series_shelf = true`
   (`docs/link-only-pieces.md`, "Published author-held pieces").
4. The author publishes from their page. At that moment the row becomes
   `published` and the Series is on the shelf, in the author's section. A
   new author's section goes after the last one; Studio can move it.
5. A re-recording of the same bok withdraws the older Series by itself
   (`replaced_by`). Nothing to clean up.

### B: a link only

1. Produce and upload as in route A, steps 1–2. Nothing else is needed for
   the link to work.
2. Let the registry know of it, so `--check` stays clean: run
   `npx tsx --tsconfig tsconfig.json scripts/series-registry/backfill.mts`.
   It writes idempotent SQL to `~/boks-secrets/series-registry/` and adds the
   folder as state `link` (bok none). Apply that file with `deploy/sql.sh`
   (dry run, then `--apply`). The file names unpublished links: it never goes
   into git.
3. To take it down: `ssh boks-app 'rm -r /opt/boks/link-only/<token>'`, then
   set its row to `withdrawn`.

### C: a classic in the repository

Public-domain only. The rights check is `docs/copyright.md`.

1. The bok must exist and be published (`published_boks`); take its id. New
   boks: `docs/catalogue-import.md`.
2. Produce the package into `public/poetry/<slug>/` (sources in
   `docs/poetry/<slug>/`), and the cover into `public/series/<name>.webp`.
3. `npm run check`, then look at it locally at phone size
   (`docs/reading-formats.md` §6).
4. Release the files: commit, `npm run deploy`, `git push github HEAD:main`
   (`docs/agents/production-changes.md`, "Code"). The files must be served
   **before** the row points at them, or the shelf shows a piece that does not
   open.
5. Register it: one row from a scratch SQL file through `deploy/sql.sh` (dry
   run, then `--apply`). The template is in `docs/series-registry.md`,
   "Registering a Series by hand" (`storage 'public'`,
   `storage_key 'poetry/<slug>'`, duration and scene count read from the
   manifest, `premiered_on` the day it goes up).

### D: cinema

A cinema piece is still partly code: its scenes and narration are found by
the bok id in `components/boks/cinema/` (`scene-image.ts`,
`narration-track.ts`), and `isBoksSeriesPiece` opens it only when both exist.
A registry row with `format 'cinema'` and no code behind it is not shown.
Follow `docs/reading-formats.md` §3, release, then register the row as in
route C with `format 'cinema'` and `storage_key` naming its media folder.
Ask the user before starting one: this format has not been used for a new
piece since «Лев и собачка».

## Shelf sections

- An **author's section** comes from their page; nothing to add. Its place:
  Studio → «Все Series» → «Разделы на полке».
- A **hand-made section** (a season, a theme): a `series_shelf_sections` row
  with `story_ids` in order, `from_day`, `until_day`, and `position`. Its
  **name lives in code**: `collectionMessages` in
  `components/boks/series/series-view.tsx`, under the row's `key`, in every
  interface language, and that needs a release. Leave `title` null: a
  section with a `title` is drawn as an author's section, with «Читает автор»
  under it.

## Checks before you say it is done

```bash
npm run check:poems -- <manifest or token>   # every stanza above the player, every phone
npx tsx --tsconfig tsconfig.json scripts/series-registry/backfill.mts --check
                                             # "registry agrees with the site: N Series"
```

- Play it through on a phone at its link, and once from the shelf.
- After a change to the player, the effects library or anything they read,
  run the golden frames (`docs/series-golden.md`) before release. They must
  show 0 pieces that differ. Воденников's pieces are the reference for "nothing
  broke".
- After a release: `/series` still lists what it listed before, and
  the logs are clean (`docs/agents/production-changes.md`, "After a change").

## When something is wrong

| Symptom | Cause | Fix |
|---|---|---|
| The bok opens as plain text | no registry row, or the row is `hidden`, `link` or `withdrawn` | `backfill.mts --check` says which. Route A: the work has no `series_piece`, or the page is not published |
| On the shelf, but plays nothing | the row points at files that are not served yet (route C released after the row) | release the files, or set the row to `link` until then |
| The release stops at "registry snapshot" | the registry answered empty or the anon key was not read | do not work around it. Check `get_boks_series_registry()` on production |
| `check:poems` fails | a stanza runs under the player | `fit:poem --write`; if it refuses, fewer lines per picture |
| Words appear that the voice does not say | text and recording disagree | fix the manifest's lines, never show unread text |
| `backfill.mts --check` lists "not in the registry" | a new server folder (route B) or a page work the trigger missed | run `backfill.mts` without `--check` and apply its SQL |
