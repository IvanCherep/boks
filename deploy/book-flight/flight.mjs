// The book flight job: gives every printed book whose card fits it the
// designer's flight loop (boks-book-loop-demo, "Представление · полёт",
// 2026-12-13). The red full stop after the title becomes the head of the
// yellow ribbon; it flies behind the book and back, the title's letters leave
// into the stop, and the card gathers itself again. 16 s, 30 fps, 960 x 504.
//
// Run every 15 minutes by deploy/ops/curtain.sh, after the curtain job, as a
// one-off container (`compose.book-flight.yml`). The motion modules in
// `motion/` are the demo's own, unchanged; this file is the demo's `draw.mjs`
// and `loop.mjs` with Skia (@napi-rs/canvas) in place of its browser, and the
// app in place of the demo's page: for each book it asks
// `/a/<handle>/books/<slug>/flight/geometry.json` (where the letters, the stop
// and the book are; 404 when the motion does not fit, and the book keeps its
// curtain loop), then `base.png` (ground, moire, bound cover) and `text.png`
// (the words without the stop). The loop is written to `/out/<id>-<key>.mp4`
// (link-only/flight), which the app serves at
// `/a/<handle>/books/<slug>/loop.mp4` ahead of the curtain. A changed title,
// author, cover or template changes the key; a book gone from its page loses
// its loop.

import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile, readdir, rename, rm, stat } from "node:fs/promises";
import { cpus } from "node:os";
import { join } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { authorTwoActAt, drawAuthorTwoAct } from "./motion/author-twoact.mjs";
import { titleGlyphExitAt } from "./motion/author-title-exit.mjs";
import { drawTitlePortal } from "./motion/author-title-portal.mjs";

const apps = (process.env.APP_URLS ?? "http://app-blue:3000,http://app-green:3000").split(",");
const rest = process.env.REST_URL ?? "http://rest:3000";
const out = process.env.OUT_DIR ?? "/out";
const here = new URL(".", import.meta.url).pathname;
/** Gentle, like the curtain job: a few loops a run, a pause between, none while the server is busy. */
const perRun = Number(process.env.PER_RUN ?? 4);
const pauseMs = Number(process.env.PAUSE_MS ?? 4000);
const busyFlag = process.env.BUSY_FLAG ?? "/flags/busy.on";
const startLoadPerCore = Number(process.env.START_LOAD ?? 0.6);
const stopLoadPerCore = Number(process.env.STOP_LOAD ?? 1.0);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const W = 1200, H = 630, FPS = 30, FRAMES = 480;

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

/** The server's own load, or the overload page is on. */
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

/** The demo's shared pictures, read once. */
const shared = Promise.all([
  loadImage(await readFile(join(here, "assets/boks-ribbon.png"))),
  loadImage(await readFile(join(here, "assets/boks-wordmark.svg"))),
]);

/**
 * The demo's `animate` (draw.mjs): returns `frame(t)`, RGBA pixels of the
 * card at `t` seconds of the motion. `plate` and `letters` are the app's
 * layers, `geometry` its measurements (the demo took them from its page).
 */
async function animate(plate, letters, geometry) {
  const [tape, mark] = await shared;
  const { x, y, r, art } = geometry;
  const rows = geometry.rows.map((row) => ({ ...row }));
  const make = (w = W, h = H) => createCanvas(w, h);
  const canvas = make(), ctx = canvas.getContext("2d");
  const buf = make(), plane = buf.getContext("2d");
  const aperture = make(240, 240), ap = aperture.getContext("2d"); ap.scale(2, 2);
  const stamp = make(300, 138), sc = stamp.getContext("2d");
  sc.drawImage(mark, 0, 0, 300, 138); sc.globalCompositeOperation = "source-in"; sc.fillStyle = "white"; sc.fillRect(0, 0, 300, 138);
  const clamp = (t) => Math.min(1, Math.max(0, t)), smooth = (q) => { q = clamp(q); return q * q * (3 - 2 * q); };
  const disc = (px, py, rad, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py, rad, 0, 2 * Math.PI); ctx.fill(); };
  // Find the rows of type on the words' own layer.
  plane.drawImage(letters, 0, 0);
  const alpha = plane.getImageData(0, 0, W, H).data;
  const bands = [];
  for (let yy = 140; yy < 600; yy++) {
    let n = 0; for (let xx = 40; xx < 735; xx++) if (alpha[(yy * W + xx) * 4 + 3] > 70) n++;
    if (n) { if (!bands.length || yy > bands.at(-1)[1] + 6) bands.push([yy, yy]); else bands.at(-1)[1] = yy; }
  }
  if (bands.length !== rows.length) throw new Error(`rows of type: ${bands.length} found, ${rows.length} expected`);
  plane.clearRect(0, 0, W, H);
  rows.forEach((row, i) => {
    row.y = (bands[i][0] + bands[i][1] + 1) / 2;
    row.top = bands[i][0] - 2; row.h = bands[i][1] - bands[i][0] + 5;
    row.pieces = row.chars.map(([a, b], j, all) => {
      const l = j ? Math.round((a + all[j - 1][1]) / 2) : 40;
      const right = j < all.length - 1 ? Math.round((b + all[j + 1][0]) / 2) : Math.ceil(b) + 4;
      return { l, w: right - l, a, b };
    });
  });
  const dock = 183;
  function drawDock(t, f) {
    ctx.drawImage(stamp, 61, 77, 79, 36);
    if (t < 2.1 || t > 6.95) return;
    const pos = f.tip.x - dock - 11;
    ctx.save(); ctx.beginPath(); ctx.roundRect(pos - 454, 67, 667, 60, 30); ctx.clip();
    ctx.fillStyle = "#ffe636"; ctx.fillRect(0, 67, 213, 60);
    ctx.drawImage(tape, 0, 0, 1200, 108, 213 - 1200 * 60 / 108, 67, 1200 * 60 / 108, 60);
    if (pos < -.001) { ctx.fillStyle = "#ffe636"; ctx.fillRect(151, 67, 70, 60); }
    if (f.pulse || pos < -.001) disc(dock + pos, 97, 23.3 * (1 + .18 * f.pulse), f.dotColor);
    ctx.restore();
  }
  function safeBody(f, side) {
    // The book is a fixed foreground object on the right.
    drawAuthorTwoAct(plane, f, side, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H);
    ctx.roundRect(art.x, art.y, art.width, art.height, 4); ctx.clip("evenodd"); ctx.drawImage(buf, 0, 0); ctx.restore();
  }
  function depart(t) {
    const last = rows.length - 1;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (i < last) {
        // Upper lines clear one after another; the last line enters the portal.
        const u = smooth((t - 14.3 - i * .12) / .48);
        if (u >= 1) continue;
        ctx.save(); ctx.globalAlpha = 1 - u; ctx.translate(0, -14 * u);
        ctx.drawImage(letters, 0, row.top, W, row.h, 0, row.top, W, row.h);
        ctx.restore();
      } else for (const [j, g] of row.pieces.entries()) {
        const { l, a, b, w } = g;
        const p = titleGlyphExitAt(t, j, row.pieces.length, a, b - a, x, y, row.y - .51 * row.size, row.size);
        if (p.opacity < .001 || p.scale <= 0) continue;
        ctx.save(); ctx.globalAlpha = p.opacity; ctx.translate(p.x, p.y);
        ctx.scale(p.scale, p.scale);
        ctx.drawImage(letters, l, row.top, w, row.h, l - a, row.top - row.y + .51 * row.size, w, row.h);
        ctx.restore();
      }
    }
  }
  const still = authorTwoActAt(13.65, x - 77, (y - 452) / .75);
  return (t) => {
    const f = t >= 13.65 ? still : authorTwoActAt(t, x - 77, (y - 452) / .75);
    const flight = t >= 7.1 && t < 12.8 && f.visible;
    ctx.drawImage(plate, 0, 0);
    if (t < 2.1 && f.visible) {
      const rad = f.tip.radius, py = y - 20;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.roundRect(art.x, art.y, art.width, art.height, 4); ctx.clip("evenodd");
      const w = f.points[0].x - f.tip.x;
      ctx.fillStyle = "#ffe536"; ctx.beginPath(); ctx.roundRect(f.tip.x - rad, py - rad, w + rad * 2, rad * 2, rad); ctx.fill();
      disc(f.tip.x, py, rad * .755, "#e44732"); ctx.restore();
    }
    if (flight) {
      f.points = f.points.filter((p, j, a) => j % 6 === 0 || j === a.length - 1);
      safeBody(f, "back");
    }
    drawDock(t, f);
    if (t < 14.3 && f.titleOpacity > 0) {
      ctx.save(); ctx.globalAlpha = f.titleOpacity;
      ctx.beginPath(); ctx.rect(0, 0, f.revealX >= 1200 ? 1200 : Math.max(f.revealX, 745 * f.titleOpacity), H); ctx.clip();
      ctx.drawImage(letters, 0, 0); ctx.restore();
    }
    if (flight) safeBody(f, "front");
    if (t < 14.4 && f.dotOpacity > 0) {
      ctx.save(); ctx.globalAlpha = f.dotOpacity; disc(x, y, r * f.dotScale, f.dotColor); ctx.restore();
    } else if (t >= 14.4 && t <= 15.42) {
      drawTitlePortal(ap, t, 120);
      ctx.drawImage(aperture, x - 60, y - 60, 120, 120);
    }
    if (t >= 14.3 && t < 15.3) depart(t);
    return Buffer.from(ctx.getImageData(0, 0, W, H).data.buffer);
  };
}

/** The demo's frame loop (loop.mjs): opens on the legible card, reuses still frames, encodes as it draws. */
async function encode(frame, target) {
  const partial = join(out, `.${Date.now()}-${Math.random().toString(36).slice(2)}.mp4.part`);
  const ff = spawn("nice", ["-n", "10", "ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-framerate", String(FPS), "-i", "pipe:0", "-an",
    "-vf", "scale=960:504:flags=lanczos:out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709", "-color_trc", "bt709", "-color_primaries", "bt709",
    "-c:v", "libx264", "-crf", "19", "-preset", "fast", "-threads", "1", "-filter_threads", "1", "-movflags", "+faststart", "-f", "mp4", partial], { stdio: ["pipe", "ignore", "pipe"] });
  let errors = "";
  ff.stderr.on("data", (chunk) => (errors += chunk));
  const done = once(ff, "exit");
  try {
    const kept = new Map();
    for (let i = 0; i < FRAMES; i++) {
      const t = ((i + 162) % FRAMES) / FPS;
      let key = t;
      if ((t >= 4.2 && t <= 6.45) || (t >= 3.05 && t <= 3.74)) key = 5.4;
      if (t >= 12.82 && t < 14.4) key = 13.6;
      if (t >= 15.42 || t < .2 || (t >= 1.9 && t < 2.1)) key = 0;
      let pixels = kept.get(key);
      if (!pixels) {
        pixels = frame(key);
        if ([0, 5.4, 13.6].includes(key)) kept.set(key, pixels);
      }
      if (!ff.stdin.write(pixels)) await once(ff.stdin, "drain");
    }
    ff.stdin.end();
    const [status] = await done;
    if (status !== 0) throw new Error(`ffmpeg ${status}: ${errors.slice(-400)}`);
    // Whole or nothing: the app only ever sees a finished file.
    await rename(partial, target);
  } finally {
    await rm(partial, { force: true });
  }
}

/** `base` is `/a/<handle>/books/<slug>/flight`. False when the book changed or left its page meanwhile. */
async function makeLoop(base, key, target) {
  const [plate, letters] = await Promise.all(["base.png", "text.png"].map((layer) => app(`${base}/${layer}`)));
  if (!plate.ok || !letters.ok) return false;
  if (plate.headers.get("x-flight-key") !== key || letters.headers.get("x-flight-key") !== key) return false;
  const geometry = await (await app(`${base}/geometry.json`)).json();
  if (geometry?.key !== key) return false;
  const frame = await animate(await loadImage(Buffer.from(await plate.arrayBuffer())), await loadImage(Buffer.from(await letters.arrayBuffer())), geometry);
  await encode(frame, target);
  return true;
}

async function main() {
  const started = Date.now();
  const reason = await busy(startLoadPerCore);
  if (reason) {
    console.log(JSON.stringify({ job: "book-flight", skipped: reason }));
    return;
  }
  const listed = await fetch(`${rest}/rpc/get_boks_preview_books`, { signal: AbortSignal.timeout(20_000) });
  if (!listed.ok) throw new Error(`get_boks_preview_books: ${listed.status}`);
  const rows = await listed.json();
  const books = (Array.isArray(rows) ? rows : []).filter(
    (row) => uuid.test(row?.id ?? "") && /^[A-Za-z0-9_.-]{1,40}$/.test(row?.handle ?? "") && /^[a-z0-9][a-z0-9-]{0,59}$/.test(row?.slug ?? "")
  );
  const stored = new Map(); // id -> file names
  for (const name of await readdir(out)) {
    const match = /^([0-9a-f-]{36})-([0-9a-f]{8})\.mp4$/.exec(name);
    if (match) stored.set(match[1], [...(stored.get(match[1]) ?? []), name]);
    else if (name.endsWith(".part")) await rm(join(out, name), { force: true }); // a run that died
  }
  let made = 0, current = 0, unfit = 0, failed = 0, removed = 0;
  const fitting = new Set();
  for (const book of books) {
    try {
      const base = `/a/${encodeURIComponent(book.handle.toLowerCase())}/books/${book.slug}/flight`;
      const answer = await app(`${base}/geometry.json`);
      if (answer.status === 404) {
        unfit += 1; // the motion does not fit this book: it keeps the curtain
        continue;
      }
      const key = (await answer.json())?.key;
      if (!/^[0-9a-f]{8}$/.test(key ?? "")) continue;
      fitting.add(book.id);
      const name = `${book.id}-${key}.mp4`;
      const have = stored.get(book.id) ?? [];
      if (have.includes(name)) current += 1;
      else {
        if (made >= perRun || (made > 0 && (await busy(stopLoadPerCore)))) continue;
        if (made > 0) await sleep(pauseMs);
        const begun = Date.now();
        if (!(await makeLoop(base, key, join(out, name)))) continue;
        made += 1;
        console.log(JSON.stringify({ job: "book-flight", book: book.id, key, seconds: Math.round((Date.now() - begun) / 100) / 10 }));
      }
      // The loop for the book as it looks now is there: older ones go.
      for (const file of have.filter((file) => file !== name)) {
        await rm(join(out, file), { force: true });
        removed += 1;
      }
    } catch (error) {
      failed += 1;
      console.error(book.id, error instanceof Error ? error.message : error);
    }
  }
  // Books gone from their page, or that the motion no longer fits.
  const listedIds = new Set(books.map((book) => book.id));
  for (const [id, files] of stored) {
    if (listedIds.has(id) && (fitting.has(id) || failed > 0)) continue;
    for (const file of files) {
      await rm(join(out, file), { force: true });
      removed += 1;
    }
  }
  console.log(JSON.stringify({ job: "book-flight", books: books.length, made, current, unfit, removed, failed, seconds: Math.round((Date.now() - started) / 1000) }));
  if (failed > 0 && made === 0 && current === 0) process.exitCode = 1;
}

await main();
