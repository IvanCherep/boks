// The curtain loop job: gives every published bok its 10 s link-preview loop.
//
// Run every 15 minutes by cron (`deploy/ops/curtain.sh`) as a one-off
// container on the server's private network. For each published bok it asks
// the app for the card's key (`/b/<id>/curtain/key`); a bok whose
// `<id>-<key>.mp4` is already stored is done. Otherwise it takes the two
// 960x504 layers the app draws (`art.png`, the cover; `text.png`, title and
// byline) and lays the 85 shared curtain phases between them with ffmpeg:
// open, close, hold, open, hold, 300 frames at 30 fps (public/share/curtain/
// timeline.json). The loop is written beside the link-only pieces, in
// `curtain/`, and the app serves it at `/b/<id>/loop.mp4` after its
// publication check. A changed title, byline, cover or template changes the
// key, so the loop is made again; a bok no longer published loses its loop.
//
// Many at once - a new set of covers, a new template - are made on the laptop
// instead: `deploy/previews.mjs`, run by every release, draws them with the
// code below and uploads them before the switch. So a file whose key is not
// the bok's present one may be tomorrow's, or yesterday's a rollback needs:
// it is noted in `.stale.json` and deleted two days later, not at once.
//
// Nothing here is encoded in a request: a bok published a minute ago previews
// with its poster until the next run. The poster itself is stored here too
// (`<id>-<key>.jpg`, asked of the app), so copies do not redraw it.
//
// Previews ahead of publication (2026-11-23): every Series folder in the
// link-only store (`PIECES_DIR`, read-only) that is not yet a published bok
// gets its loop and poster made from `/l/<token>/curtain/<layer>`, under
// `prepared/<token>-<look>.{mp4,jpg}`; the look is the card without the bok's
// id. Once the author publishes it with the same title, byline and cover, the
// app serves those at once, and this job links them in as the bok's own
// (`<id>-<key>.mp4`) instead of making them again.
//
// Printed books (2026-12-13): every book on a public author page
// (`get_boks_preview_books`) gets the same curtain over its own link card,
// from `/a/<handle>/books/<slug>/curtain/<layer>`, stored as
// `books/<id>-<key>.mp4` and served at `/a/<handle>/books/<slug>/loop.mp4`.
// No poster: the book's still card stays its picture. A book that leaves its
// page loses its loop.

import { spawn } from "node:child_process";
import { copyFile, link, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const apps = (process.env.APP_URLS ?? "http://app-blue:3000,http://app-green:3000").split(",");
const rest = process.env.REST_URL ?? "http://rest:3000";
const out = process.env.OUT_DIR ?? "/out";
const phases = process.env.PHASES_DIR ?? "/static/share/curtain/phases";
/**
 * Gentle on purpose: the first run, all 230 boks at once, took the site into
 * its overload page (2026-11-10). A run makes at most this many loops, one
 * core, a pause between them, and none while the server is busy; the rest
 * wait fifteen minutes. A new bok still gets its loop within one run.
 */
const perRun = Number(process.env.PER_RUN ?? 8);
const pauseMs = Number(process.env.PAUSE_MS ?? 4000);
/**
 * Posters (1200x630 JPEG, the og:image) are stored too: drawing one takes a
 * copy about two seconds, and its memory is empty after every release. The
 * app draws them (`/b/<id>/image`, one at a time); this only asks at a calm
 * moment and keeps the answer, which the app then serves first.
 */
const postersPerRun = Number(process.env.POSTERS_PER_RUN ?? 30);
const posterPauseMs = Number(process.env.POSTER_PAUSE_MS ?? 1500);
const busyFlag = process.env.BUSY_FLAG ?? "/flags/busy.on";
/**
 * One-minute load per core: a run does not start above the first, and stops
 * between loops above the second. The second is higher because making a loop
 * itself lifts the load of this two-core server past the first.
 */
const startLoadPerCore = Number(process.env.START_LOAD ?? 0.6);
const stopLoadPerCore = Number(process.env.STOP_LOAD ?? 1.0);
const pieces = process.env.PIECES_DIR ?? "/pieces";
const prepared = join(out, "prepared");
const tokenPattern = /^[A-Za-z0-9_-]{22,64}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A response from whichever app copy answers: one may be stopping for a release. */
async function app(path) {
  let last;
  for (const base of apps) {
    try {
      const response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(20_000) });
      if (response.ok || response.status === 404) return response;
      last = new Error(`${path}: ${response.status}`);
    } catch (error) {
      last = error;
    }
  }
  throw last;
}

/** Frame n shows phase clamp(n < 141 ? n - 45 : 225 - n, 0, 84); held phases become one long entry. */
export function phaseList(phases, extension = "png") {
  const runs = [];
  for (let n = 0; n < 300; n += 1) {
    const phase = Math.max(0, Math.min(84, n < 141 ? n - 45 : 225 - n));
    if (runs.length && runs.at(-1)[0] === phase) runs.at(-1)[1] += 1;
    else runs.push([phase, 1]);
  }
  const file = (phase) => `file '${join(phases, `phase-${String(phase).padStart(3, "0")}.${extension}`)}'`;
  return [...runs.flatMap(([phase, frames]) => [file(phase), `duration ${(frames / 30).toFixed(6)}`]), file(0)].join("\n") + "\n";
}

/** The server's own load (/proc/loadavg is the host's), or the overload page is on. */
async function busy(maxLoadPerCore) {
  try {
    await stat(busyFlag);
    return "overload page is on";
  } catch {
    // no flag
  }
  try {
    const load = Number((await readFile("/proc/loadavg", "utf8")).split(" ")[0]);
    if (load / cpus().length > maxLoadPerCore) return `load ${load}`;
  } catch {
    // unknown: go on
  }
  return null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The 85 phases as RGBA pictures in `target`, for `phaseList`. As they come,
 * the open ones have transparency and the closed ones (from 069) do not: at
 * that border ffmpeg rebuilt its filters in the middle of the loop and newer
 * versions lost the curtain there for up to seven frames, differently each
 * time (143 of 191 loops made with ffmpeg 9 on 2026-12-26). One format
 * throughout, and the same input always gives the same file.
 */
export async function preparePhases(source, target) {
  await mkdir(target, { recursive: true });
  const names = Array.from({ length: 85 }, (_, phase) => `phase-${String(phase).padStart(3, "0")}`);
  await ffmpeg([
    "-nostdin", "-v", "error", "-y",
    ...names.flatMap((name) => ["-i", join(source, `${name}.webp`)]),
    ...names.flatMap((name, index) => ["-map", `${index}:v`, "-frames:v", "1", "-pix_fmt", "rgba", join(target, `${name}.png`)]),
  ]);
}

/** The loop from its two layers and `phaseList`'s file. */
export function loopArguments({ art, text, list, target }) {
  return [
    "-nostdin", "-v", "error", "-y",
    "-loop", "1", "-framerate", "30", "-i", art,
    "-f", "concat", "-safe", "0", "-i", list,
    "-loop", "1", "-framerate", "30", "-i", text,
    "-filter_complex", "[1:v]fps=30,format=rgba[curtain];[0:v][curtain]overlay=format=auto[covered];[covered][2:v]overlay=format=auto,format=yuv420p",
    "-t", "10", "-r", "30", "-an",
    "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-threads", "1", "-filter_threads", "1",
    "-movflags", "+faststart", "-f", "mp4", target,
  ];
}

/** Which stale files go now (noted two days ago or more), and the notes to keep. */
export function sweepStale(notes, stale, now, keepMs = 2 * 24 * 60 * 60 * 1000) {
  const kept = {};
  const gone = [];
  for (const name of stale) {
    const since = notes[name] ?? now;
    if (now - since >= keepMs) gone.push(name);
    else kept[name] = since;
  }
  return { gone, kept };
}

export function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn("nice", ["-n", "10", "ffmpeg", ...args], { stdio: ["ignore", "ignore", "pipe"] });
    let errors = "";
    child.stderr.on("data", (chunk) => (errors += chunk));
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}: ${errors.slice(-400)}`))));
  });
}

/** `base` is `/b/<id>/curtain` or `/l/<token>/curtain`; `target` the finished file's path. */
async function makeLoop(base, key, target, work) {
  const [art, text] = await Promise.all(["art.png", "text.png"].map((layer) => app(`${base}/${layer}`)));
  if (!art.ok || !text.ok) return false; // unpublished meanwhile
  // Changed meanwhile, or drawn without its cover (then the art has no key): next run.
  if (text.headers.get("x-curtain-key") !== key || art.headers.get("x-curtain-key") !== key) return false;
  await writeFile(join(work, "art.png"), Buffer.from(await art.arrayBuffer()));
  await writeFile(join(work, "text.png"), Buffer.from(await text.arrayBuffer()));
  const ready = join(work, "phases");
  if (!(await exists(join(ready, "phase-084.png")))) await preparePhases(phases, ready); // once a run, and only for a run that makes a loop
  const partial = join(out, `.${key}-${Date.now()}.mp4.part`);
  await ffmpeg(loopArguments({ art: join(work, "art.png"), text: join(work, "text.png"), list: join(work, "phases.txt"), target: partial }));
  // Whole or nothing: the app only ever sees a finished file.
  await rename(partial, target);
  return true;
}

/** `path` is `/b/<id>/image` or `/l/<token>/curtain/image.jpg`. */
async function storePoster(path, key, target) {
  const response = await app(path);
  if (!response.ok || response.headers.get("x-curtain-key") !== key) return false; // unpublished or changed meanwhile
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 1000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  const partial = join(out, `.${key}-${Date.now()}.jpg.part`);
  await writeFile(partial, bytes);
  await rename(partial, target);
  return true;
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** A prepared file taken as a bok's own: a hard link (same disk, no copy), else a copy. */
async function adopt(from, to) {
  if (!(await exists(from))) return false;
  const partial = `${to}.part`;
  await rm(partial, { force: true });
  try {
    await link(from, partial);
  } catch {
    await copyFile(from, partial);
  }
  await rename(partial, to);
  return true;
}

async function main() {
  const started = Date.now();
  const reason = await busy(startLoadPerCore);
  if (reason) {
    console.log(JSON.stringify({ job: "curtain", skipped: reason }));
    return;
  }
  // Newest first: a bok just published is the one being shared right now, so
  // its loop is made in the first run after it appears, ahead of any backlog.
  const listed = await fetch(`${rest}/published_boks?select=id&order=created_at.desc,id`, { signal: AbortSignal.timeout(20_000) });
  if (!listed.ok) throw new Error(`published_boks: ${listed.status}`);
  const published = new Set((await listed.json()).map((row) => row.id).filter((id) => uuid.test(id)));
  await stat(join(phases, "phase-084.webp")); // the shared phases are there

  const stored = new Map(); // id -> file names
  for (const name of await readdir(out)) {
    const match = /^([0-9a-f-]{36})-([0-9a-f]{8})\.(mp4|jpg)$/.exec(name);
    if (match) stored.set(match[1], [...(stored.get(match[1]) ?? []), name]);
    else if (name.endsWith(".part")) await rm(join(out, name), { force: true }); // a run that died
  }

  const work = await mkdtemp(join(tmpdir(), "curtain-"));
  await writeFile(join(work, "phases.txt"), phaseList(join(work, "phases")));
  let made = 0, current = 0, failed = 0, removed = 0, posters = 0, adopted = 0, ready = 0;
  const books = { listed: 0, made: 0, current: 0 };
  const staleFile = join(out, ".stale.json");
  const notes = await readFile(staleFile, "utf8").then(JSON.parse).catch(() => ({}));
  const stale = [];
  const publishedPieces = new Set();
  await mkdir(prepared, { recursive: true });
  try {
    for (const id of published) {
      try {
        const answer = await app(`/b/${id}/curtain/key`);
        if (!answer.ok) continue;
        const key = (await answer.text()).trim();
        if (!/^[0-9a-f]{8}$/.test(key)) continue;
        const look = answer.headers.get("x-curtain-look") ?? "";
        const piece = answer.headers.get("x-curtain-piece") ?? "";
        const ahead = tokenPattern.test(piece) && /^[0-9a-f]{8}$/.test(look) ? join(prepared, `${piece}-${look}`) : null;
        if (tokenPattern.test(piece)) publishedPieces.add(piece);
        const name = `${id}-${key}.mp4`;
        const poster = `${id}-${key}.jpg`;
        stale.push(...(stored.get(id) ?? []).filter((file) => file !== name && file !== poster));
        if (!(stored.get(id) ?? []).includes(poster)) {
          if (ahead && (await adopt(`${ahead}.jpg`, join(out, poster)))) adopted += 1;
          else if (posters < postersPerRun && !(await busy(stopLoadPerCore))) {
            if (posters > 0) await sleep(posterPauseMs);
            if (await storePoster(`/b/${id}/image`, key, join(out, poster))) posters += 1;
          }
        }
        if (!(stored.get(id) ?? []).includes(name)) {
          if (ahead && (await adopt(`${ahead}.mp4`, join(out, name)))) adopted += 1;
          else {
            if (made >= perRun || (made > 0 && (await busy(stopLoadPerCore)))) continue;
            if (made > 0) await sleep(pauseMs);
            if (!(await makeLoop(`/b/${id}/curtain`, key, join(out, name), work))) continue;
            made += 1;
          }
        } else current += 1;
      } catch (error) {
        failed += 1;
        console.error(id, error instanceof Error ? error.message : error);
      }
    }
    // Files of another key: the next release's or the previous one's, for two days.
    const { gone, kept: waiting } = sweepStale(notes, stale, Date.now());
    for (const file of gone) {
      await rm(join(out, file), { force: true });
      removed += 1;
    }
    await writeFile(`${staleFile}.part`, JSON.stringify(waiting));
    await rename(`${staleFile}.part`, staleFile);

    // Loops and posters of boks that are no longer published.
    for (const [id, files] of stored) {
      if (published.has(id)) continue;
      for (const file of files) {
        await rm(join(out, file), { force: true });
        removed += 1;
      }
    }

    // Printed books: the curtain over the book's own card.
    const shelf = join(out, "books");
    await mkdir(shelf, { recursive: true });
    let listedBooks = null; // null: the list could not be read, so nothing is judged
    try {
      const answer = await fetch(`${rest}/rpc/get_boks_preview_books`, { signal: AbortSignal.timeout(20_000) });
      if (answer.ok) {
        const rows = await answer.json();
        listedBooks = (Array.isArray(rows) ? rows : []).filter(
          (row) => uuid.test(row?.id ?? "") && /^[A-Za-z0-9_.-]{1,40}$/.test(row?.handle ?? "") && /^[a-z0-9][a-z0-9-]{0,59}$/.test(row?.slug ?? "")
        );
      } else console.error("books", `get_boks_preview_books: ${answer.status}`);
    } catch (error) {
      failed += 1;
      console.error("books", error instanceof Error ? error.message : error);
    }
    if (listedBooks) {
      books.listed = listedBooks.length;
      const shelved = new Map(); // id -> file names
      for (const name of await readdir(shelf)) {
        const match = /^([0-9a-f-]{36})-([0-9a-f]{8})\.mp4$/.exec(name);
        if (match) shelved.set(match[1], [...(shelved.get(match[1]) ?? []), name]);
        else if (name.endsWith(".part")) await rm(join(shelf, name), { force: true });
      }
      for (const book of listedBooks) {
        try {
          const base = `/a/${encodeURIComponent(book.handle.toLowerCase())}/books/${book.slug}/curtain`;
          const answer = await app(`${base}/key`);
          if (!answer.ok) continue;
          const key = (await answer.text()).trim();
          if (!/^[0-9a-f]{8}$/.test(key)) continue;
          const name = `${book.id}-${key}.mp4`;
          const have = shelved.get(book.id) ?? [];
          if (have.includes(name)) books.current += 1;
          else {
            if (made >= perRun || (made > 0 && (await busy(stopLoadPerCore)))) continue;
            if (made > 0) await sleep(pauseMs);
            if (!(await makeLoop(base, key, join(shelf, name), work))) continue;
            made += 1;
            books.made += 1;
          }
          // The loop for the book as it looks now is there: older ones go.
          for (const file of have.filter((file) => file !== name)) {
            await rm(join(shelf, file), { force: true });
            removed += 1;
          }
        } catch (error) {
          failed += 1;
          console.error(book.id, error instanceof Error ? error.message : error);
        }
      }
      const onPages = new Set(listedBooks.map((book) => book.id));
      for (const [id, files] of shelved) {
        if (onPages.has(id)) continue;
        for (const file of files) {
          await rm(join(shelf, file), { force: true });
          removed += 1;
        }
      }
    }

    // Previews ahead of publication: Series folders not yet published as boks.
    let folders = [];
    try {
      folders = (await readdir(pieces, { withFileTypes: true })).filter((entry) => entry.isDirectory() && tokenPattern.test(entry.name)).map((entry) => entry.name);
    } catch {
      // no store mounted: nothing to prepare
    }
    const kept = new Set();
    const unknown = new Set(); // folders whose look this run could not learn: theirs stay
    for (const token of folders) {
      if (publishedPieces.has(token)) continue;
      if (!(await exists(join(pieces, token, "manifest.json"))) || !(await exists(join(pieces, token, "curtain-share.jpg")))) continue;
      unknown.add(token);
      try {
        const answer = await app(`/l/${token}/curtain/key`);
        if (!answer.ok) continue;
        const look = (await answer.text()).trim();
        if (!/^[0-9a-f]{8}$/.test(look)) continue;
        unknown.delete(token);
        const target = join(prepared, `${token}-${look}`);
        kept.add(`${token}-${look}.mp4`).add(`${token}-${look}.jpg`);
        if (!(await exists(`${target}.jpg`)) && posters < postersPerRun && !(await busy(stopLoadPerCore))) {
          if (posters > 0) await sleep(posterPauseMs);
          if (await storePoster(`/l/${token}/curtain/image.jpg`, look, `${target}.jpg`)) posters += 1;
        }
        if (await exists(`${target}.mp4`)) {
          ready += 1;
          continue;
        }
        if (made >= perRun || (made > 0 && (await busy(stopLoadPerCore)))) continue;
        if (made > 0) await sleep(pauseMs);
        if (await makeLoop(`/l/${token}/curtain`, look, `${target}.mp4`, work)) made += 1;
      } catch (error) {
        failed += 1;
        console.error(token, error instanceof Error ? error.message : error);
      }
    }
    // A prepared file stays while its folder is unpublished and still looks
    // the same. A published piece's is the bok's own by now (linked above, or
    // made again if the bok looks different); a gone folder's goes with it.
    // Without the store mounted nothing is judged.
    for (const name of folders.length > 0 ? await readdir(prepared) : []) {
      const match = /^([A-Za-z0-9_-]{22,64})-([0-9a-f]{8})\.(mp4|jpg)$/.exec(name);
      const stale = name.endsWith(".part") || (match && !kept.has(name) && !unknown.has(match[1]));
      if (!stale) continue;
      await rm(join(prepared, name), { force: true });
      removed += 1;
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
  console.log(JSON.stringify({ job: "curtain", published: published.size, made, current, adopted, prepared: ready, posters, books, removed, failed, seconds: Math.round((Date.now() - started) / 1000) }));
  if (failed > 0 && made === 0 && current === 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
