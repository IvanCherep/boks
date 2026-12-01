# Series golden frames

A check that every Series still looks the way readers see it today, before a
change to the player, the effects or the Series registry reaches production.

For each Series the tool opens the piece in the production build, stops the
clock and takes, at fixed points of the recording (the middle of every scene
and the quarters of the whole), two things:

- **a picture** of a 390×844 phone screen (JPEG, quality 90: identical frames give identical files, a whole run is about 100 MB);
- **the state**: which frame is shown, every visible word with its place,
  size, opacity and classes (lit, settled, lead), the veil, the player's own
  classes.

A later run is compared with a baseline frame by frame: the state must be
equal exactly, the picture to within 0.2 % of pixels. Воденников's pieces are
taken densely (every line, every scene change) because their effects are the
richest; they are the reference.

## Why it repeats exactly

- A pinned browser: `playwright-core` 1.65.1 and its own Chromium, never the
  installed Chrome, which updates itself.
- The player's only clock is `audio.currentTime`. The tool pauses every audio
  element and seeks it.
- Each picture is taken once every finite CSS transition on the page has
  finished; endless ones (a glow) are not waited for.
- Effects that move by themselves (snow, bees, rain, smoke) read the frame
  time and `Math.random`. Both are frozen per point: the time is a function of
  the point, the random sequence is reseeded with it.

Two runs of the same build were identical in every frame. Under the load of
four tabs a frame is, rarely, taken a moment early (one or two in a full
run); `run.sh` therefore takes every piece that differs once more, and only
a difference that comes back counts.

## Running it

```bash
scripts/series-golden/run.sh baseline-<commit>                     # once, before a change
scripts/series-golden/run.sh after-<change> --against baseline-<commit>
open ~/boks-secrets/series-golden/runs/after-<change>/report.html
ONLY=<token>,<token> scripts/series-golden/run.sh ...             # a few pieces
```

`run.sh` builds the app as `deploy/release.sh` does, serves it on
`127.0.0.1:5190` with link-only files from a local folder, and captures all
pieces with four tabs at a time (about half an hour for all of them).

## Where the pieces come from

`~/boks-secrets/series-golden/link-only/` is a copy of the server's
`/opt/boks/link-only` (or of the `link-only/` folder in a full backup,
`deploy/ops/backup.sh`), refreshed with
`rsync -a boks-app:/opt/boks/link-only/ ~/boks-secrets/series-golden/link-only/`.
`run.sh` adds the classics from `public/poetry/` as `classic_<slug>` folders so
one route opens everything. The frames are authors' work: they stay in
`~/boks-secrets`, never in this public repository.

Not covered yet: the cinema format («Лев и собачка»), the curtain, the cover
and the finale screens.
