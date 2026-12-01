// Golden frames of every Series: a picture and the exact on-screen state at
// fixed points of each recording, so a change to the player or the registry
// can be compared against what readers see today.
//
//   node capture.mjs <out-dir> [--only <token,...>] [--base http://127.0.0.1:5190]
//
// Pieces: every folder with a manifest.json under $GOLDEN/link-only (the
// production link-only folders, plus classic_* copies of public/poetry).
import { chromium } from "playwright-core";
import { readdirSync, readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2];
if (!out) { console.error("usage: capture.mjs <out-dir>"); process.exit(2); }
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const base = arg("--base") ?? "http://127.0.0.1:5190";
const only = arg("--only")?.split(",");
const golden = process.env.GOLDEN ?? `${process.env.HOME}/boks-secrets/series-golden`;
const parallel = Number(arg("--parallel") ?? 3);
const dense = (m) => /Воденников/.test(m.author ?? "");

const pieces = readdirSync(join(golden, "link-only"))
  .filter((t) => existsSync(join(golden, "link-only", t, "manifest.json")))
  .filter((t) => !only || only.includes(t))
  .map((token) => ({ token, manifest: JSON.parse(readFileSync(join(golden, "link-only", token, "manifest.json"), "utf8")) }));

function checkpoints(m) {
  const end = m.durationMs;
  const at = new Set();
  const scenes = [...m.scenes].sort((a, b) => a.startMs - b.startMs);
  scenes.forEach((s, i) => {
    const next = scenes[i + 1]?.startMs ?? end;
    at.add(Math.round((s.startMs + next) / 2));
  });
  for (const f of [0.25, 0.5, 0.75]) at.add(Math.round(end * f));
  if (dense(m)) {
    for (const l of m.lines) at.add(Math.round((l.startMs + l.endMs) / 2));
    for (const s of scenes) at.add(Math.min(end - 1500, s.startMs + (s.transitionMs ?? 800) + 400));
  }
  const sorted = [...at].filter((t) => t > 300 && t < end - 1200).sort((a, b) => a - b);
  return sorted.filter((t, i) => i === 0 || t - sorted[i - 1] >= 700);
}

const init = () => {
  let seed = 0x9e3779b9;
  const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = rand;
  window.__reseed = (n) => { seed = n | 0; };
  window.__media = [];
  window.__frozen = null;
  const OrigAudio = window.Audio;
  function Audio(...a) { const el = new OrigAudio(...a); window.__media.push(el); return el; }
  Audio.prototype = OrigAudio.prototype;
  window.Audio = Audio;
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!window.__media.includes(this)) window.__media.push(this);
    this.muted = true;
    if (window.__frozen != null) return Promise.resolve();
    return play.call(this);
  };
  const pnow = performance.now.bind(performance);
  performance.now = () => window.__frozen ?? pnow();
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => cb(window.__frozen ?? t));
};

const readState = () => {
  const root = document.querySelector(".poem");
  if (!root) return { error: "no .poem" };
  const opacity = (el) => {
    let o = 1;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden") return 0;
      o *= Number(cs.opacity);
    }
    return o;
  };
  const items = [];
  for (const el of root.querySelectorAll("*")) {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight) continue;
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean).join(" ");
    const media = ["IMG", "CANVAS", "VIDEO"].includes(el.tagName);
    const bg = getComputedStyle(el).backgroundImage;
    if (!text && !media && bg === "none") continue;
    const o = opacity(el);
    if (o < 0.03) continue;
    const src = (el.currentSrc || el.getAttribute("src") || "").replace(location.origin, "");
    items.push({
      tag: el.tagName.toLowerCase(),
      cls: typeof el.className === "string" ? el.className.trim().replace(/\s+/g, " ") : undefined,
      text: text || undefined,
      src: src || undefined,
      bg: bg !== "none" ? bg.replace(location.origin, "").slice(0, 160) : undefined,
      box: [r.x, r.y, r.width, r.height].map((v) => Math.round(v)),
      o: Math.round(o * 10) / 10,
    });
  }
  return { poemClass: root.className.trim().replace(/\s+/g, " "), items };
};

async function capturePiece(browser, { token, manifest }) {
  const dir = join(out, token);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "ru-RU", reducedMotion: "no-preference", isMobile: true, hasTouch: true });
  await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 300)));
  await page.goto(`${base}/l/${token}?curtain=1`, { waitUntil: "load" });
  await page.waitForSelector(".poem", { timeout: 30000 });
  await page.waitForFunction(() => window.__media.some((m) => m.readyState >= 2 && m.duration > 0), null, { timeout: 60000 });
  await page.waitForTimeout(3500); // the curtain opens
  await page.evaluate(() => { window.__frozen = 1e6; for (const m of window.__media) m.pause(); });
  const settle = Math.min(3200, Math.max(...manifest.scenes.map((s) => s.transitionMs ?? 800)) + 600);
  const points = checkpoints(manifest);
  const states = {};
  for (const ms of points) {
    await page.evaluate(async (ms) => {
      window.__reseed(ms);
      window.__frozen = 1e6 + ms;
      await Promise.all(window.__media.filter((m) => m.duration > 0).map((m) => new Promise((done) => {
        m.addEventListener("seeked", done, { once: true });
        m.currentTime = Math.min(ms / 1000, m.duration - 0.05);
        setTimeout(done, 3000);
      })));
    }, ms);
    await page.waitForTimeout(600);
    // Until every finite CSS transition and animation has finished (a stanza
    // fading, a hint arriving): they run on real time, and a fixed pause
    // sometimes caught one half way. Endless ones (a glow) are not waited for.
    await page.waitForFunction(() => {
      const busy = document.getAnimations().some((a) => a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming?.().endTime ?? Infinity));
      if (busy) { window.__calm = 0; return false; }
      window.__calm = (window.__calm ?? 0) + 1;
      return window.__calm >= 3;
    }, null, { polling: 150, timeout: settle + 8000 }).catch(() => {});
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    states[ms] = await page.evaluate(readState);
    await page.screenshot({ path: join(dir, `${String(ms).padStart(7, "0")}.jpg`), type: "jpeg", quality: 90 });
  }
  writeFileSync(join(dir, "state.json"), JSON.stringify({ token, title: manifest.title, author: manifest.author, points, errors, states }, null, 1));
  await ctx.close();
  return { token, points: points.length, errors: errors.length };
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const queue = [...pieces];
let done = 0;
const started = Date.now();
await Promise.all(Array.from({ length: parallel }, async () => {
  for (let p = queue.shift(); p; p = queue.shift()) {
    try {
      const r = await capturePiece(browser, p);
      console.log(`${++done}/${pieces.length} ${p.manifest.author} — ${p.manifest.title} (${r.points} frames${r.errors ? `, ${r.errors} page errors` : ""})`);
    } catch (e) {
      console.log(`${++done}/${pieces.length} FAILED ${p.token} ${p.manifest.title}: ${String(e.message).split("\n")[0]}`);
    }
  }
}));
await browser.close();
console.log(`done in ${Math.round((Date.now() - started) / 1000)} s`);
