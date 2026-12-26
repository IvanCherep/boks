// Link previews for a release that changes many of them at once.
//
//   node deploy/previews.mjs             called by deploy/release.sh after the build
//   node deploy/previews.mjs --check     only says how many the server lacks
//   node deploy/previews.mjs --all       makes even a few (the server's own job would)
//   node deploy/previews.mjs --again <file>   makes the boks listed in the file (one id a line)
//                                        once more and replaces what the server has
//
// Every bok's preview is a poster and a 10 s loop named by the card's key,
// which changes with its cover, title or the template. The server's job
// (deploy/curtain) makes a few per run, gently; until then each poster is drawn
// when a messenger asks. With 191 new covers that took both cores and closed
// the site (2026-12-26). So a release asks its own build, running here, for
// every published bok's key, compares with what the server stores, and when
// more than `leaveToServer` are missing draws them on this machine and uploads
// them before the switch. The job keeps files of a key it does not know yet
// for two days, so they are safe there.
//
// Drawn by the released code (copies of dist/standalone) and the job's own
// ffmpeg arguments, so the files are what the server would have made. Reads
// production only through its public API and link-only files, a few at a time.
// Any failure exits non-zero, before anything readers see has changed.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import http from "node:http";
import { cpus, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ffmpeg, loopArguments, phaseList, preparePhases } from "./curtain/curtain.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const build = join(root, "dist/standalone");
const origin = process.env.BOKS_ORIGIN ?? "https://tryboks.com";
const host = process.env.BOKS_HOST ?? "boks-app";
/** BOKS_PREVIEWS_DIR: another folder on the server, to rehearse. */
const remoteDir = process.env.BOKS_PREVIEWS_DIR ?? "/opt/boks/link-only/curtain";
/** The server's job makes this many in one or two gentle runs. */
const leaveToServer = 10;
const checkOnly = process.argv.includes("--check");
const againFile = process.argv.includes("--again") ? process.argv[process.argv.indexOf("--again") + 1] : null;
const again = new Set(againFile ? readFileSync(againFile, "utf8").split(/\s+/).filter(Boolean) : []);
const all = process.argv.includes("--all") || again.size > 0;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const children = [];
let proxy;
const work = mkdtempSync(join(tmpdir(), "boks-previews-"));
function cleanUp() {
  for (const child of children) child.kill("SIGKILL");
  proxy?.close();
  rmSync(work, { recursive: true, force: true });
}
process.on("exit", cleanUp);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(1));
const fail = (message) => { console.error(`previews: ${message}`); process.exit(1); };

function ssh(command) {
  const run = spawnSync("ssh", ["-o", "LogLevel=ERROR", "-o", "ConnectTimeout=15", host, command], { encoding: "utf8", maxBuffer: 1 << 26 });
  if (run.status !== 0) fail(`ssh failed: ${run.stderr || run.status}`);
  return run.stdout;
}
/** name -> size of the stored previews. */
const storedOnServer = () => new Map(ssh(`cd ${remoteDir} && find . -maxdepth 1 -type f \\( -name '*.mp4' -o -name '*.jpg' \\) -printf '%f %s\\n'`).trim().split("\n").filter(Boolean).map((line) => { const [name, size] = line.split(" "); return [name, Number(size)]; }));

async function inParallel(list, workers, each) {
  const queue = [...list];
  await Promise.all(Array.from({ length: workers }, async (_, worker) => { while (queue.length) await each(queue.shift(), worker); }));
}

if (!existsSync(join(build, "serve.mjs")) && !existsSync(join(build, "server.js"))) fail("no build in dist/standalone (npm run deploy makes one)");
const anonKey = process.env.BOKS_ANON_KEY || ssh("sed -n 's/^ANON_KEY=//p' /opt/boks/.env").trim();

// A living author's cover is read from the link-only store; here, from the public address of the same file.
proxy = http.createServer(async (request, response) => {
  const match = /^\/([A-Za-z0-9_-]{22,64})\/([A-Za-z0-9_.-]+)$/.exec(request.url ?? "");
  if (!match) return response.writeHead(404).end();
  try {
    const answer = await fetch(`${origin}/l/${match[1]}/f/${match[2]}`, { signal: AbortSignal.timeout(15_000) });
    response.writeHead(answer.status, { "content-type": answer.headers.get("content-type") ?? "application/octet-stream" }).end(Buffer.from(await answer.arrayBuffer()));
  } catch {
    response.writeHead(502).end();
  }
});
await new Promise((ready) => proxy.listen(0, "127.0.0.1", ready));

async function startApp() {
  const port = await new Promise((free) => { const probe = http.createServer().listen(0, "127.0.0.1", () => { const { port } = probe.address(); probe.close(() => free(port)); }); });
  const child = spawn(process.execPath, ["server.js"], {
    cwd: build, stdio: "ignore",
    env: { ...process.env, NODE_ENV: "production", PORT: String(port), HOSTNAME: "127.0.0.1", BOKS_RENDER_UNLIMITED: "1", BOKS_LINK_ONLY_BASE_URL: `http://127.0.0.1:${proxy.address().port}` },
  });
  children.push(child);
  const base = `http://127.0.0.1:${port}`;
  for (let tries = 0; tries < 60; tries += 1) {
    try { if ((await fetch(`${base}/api/geo`, { signal: AbortSignal.timeout(2000) })).ok) return base; } catch { /* not yet */ }
    await new Promise((wait) => setTimeout(wait, 500));
  }
  return fail("the build did not start here");
}

async function ask(base, path) {
  let last;
  for (let tries = 0; tries < 3; tries += 1) {
    try {
      const answer = await fetch(base + path, { signal: AbortSignal.timeout(30_000) });
      if (answer.ok) return answer;
      last = new Error(`${path}: ${answer.status}`);
    } catch (error) { last = error; }
    await new Promise((wait) => setTimeout(wait, 1000));
  }
  throw last;
}

const listed = await fetch(`${origin}/rest/v1/published_boks?select=id&order=created_at.desc,id`, { headers: { apikey: anonKey, authorization: `Bearer ${anonKey}` }, signal: AbortSignal.timeout(20_000) });
if (!listed.ok) fail(`published_boks: ${listed.status}`);
const ids = (await listed.json()).map((row) => row.id).filter((id) => uuid.test(id));
if (ids.length === 0) fail("no published boks came back");

const first = await startApp();
const cards = [];
const troubles = [];
await inParallel(ids, 4, async (id) => {
  try {
    const answer = await ask(first, `/b/${id}/curtain/key`);
    const key = (await answer.text()).trim();
    if (!/^[0-9a-f]{8}$/.test(key)) throw new Error("no key");
    cards.push({ id, key });
  } catch (error) { troubles.push(`${id}: ${error.message}`); }
});
if (troubles.length) fail(`${troubles.length} boks did not give their key:\n${troubles.slice(0, 5).join("\n")}`);

const stored = storedOnServer();
const missing = cards.filter(({ id, key }) => again.has(id) || !stored.has(`${id}-${key}.mp4`) || !stored.has(`${id}-${key}.jpg`));
console.log(`previews: ${cards.length} boks, ${cards.length - missing.length} ready on the server, ${missing.length} missing`);
if (checkOnly || missing.length === 0) process.exit(0);
if (missing.length <= leaveToServer && !all) {
  console.log("previews: so few are left to the server's own job (within half an hour)");
  process.exit(0);
}
for (const tool of ["ffmpeg", "ffprobe"]) if (spawnSync(tool, ["-version"]).status !== 0) fail(`${missing.length} previews to make and no ${tool} here: brew install ffmpeg`);

const phases = join(work, "phases");
await preparePhases(join(root, "public/share/curtain/phases"), phases);
const out = join(work, "out");
mkdirSync(out);
writeFileSync(join(work, "phases.txt"), phaseList(phases));
/**
 * The frames of a loop where the curtain is not there. Its yellow bar crosses
 * the left edge in every frame; where that spot is not yellow, ffmpeg lost the
 * curtain (`preparePhases`).
 */
async function framesWithoutCurtain(file) {
  const pixels = await new Promise((done, broken) => {
    const child = spawn("ffmpeg", ["-v", "error", "-threads", "1", "-i", file, "-vf", "crop=16:16:4:274,scale=1:1:flags=area,format=rgb24", "-f", "rawvideo", "-"], { stdio: ["ignore", "pipe", "ignore"] });
    const chunks = [];
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.on("error", broken);
    child.on("close", () => done(Buffer.concat(chunks)));
  });
  const lost = [];
  for (let frame = 0; frame < 300; frame += 1) {
    const [red, green, blue] = pixels.subarray(frame * 3, frame * 3 + 3);
    if (!(red > 200 && green > 160 && blue < 90)) lost.push(frame);
  }
  return lost;
}

const workers = Math.max(1, Math.min(4, Math.floor(cpus().length / 2)));
const apps = [first, ...(await Promise.all(Array.from({ length: Math.max(0, Math.min(3, workers) - 1) }, startApp)))];
const started = Date.now();
let made = 0;
await inParallel(missing, workers, async ({ id, key }, worker) => {
  const base = apps[worker % apps.length];
  try {
    const layer = async (path) => {
      const answer = await ask(base, path);
      // Without its cover a card has no key: never store that one.
      if (answer.headers.get("x-curtain-key") !== key) throw new Error(`${path} came without its cover`);
      return Buffer.from(await answer.arrayBuffer());
    };
    const poster = await layer(`/b/${id}/image`);
    if (poster.length < 1000 || poster[0] !== 0xff || poster[1] !== 0xd8 || poster.at(-1) !== 0xd9) throw new Error("the poster is not a whole JPEG");
    const [art, text, target] = [`${id}-art.png`, `${id}-text.png`, `${id}.mp4`].map((name) => join(work, name));
    writeFileSync(art, await layer(`/b/${id}/curtain/art.png`));
    writeFileSync(text, await layer(`/b/${id}/curtain/text.png`));
    await ffmpeg(loopArguments({ art, text, list: join(work, "phases.txt"), target }));
    const frames = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=nb_frames", "-of", "csv=p=0", target], { encoding: "utf8" }).stdout.trim();
    if (frames !== "300") throw new Error(`the loop has ${frames || "no"} frames, not 300`);
    const lost = await framesWithoutCurtain(target);
    if (lost.length) throw new Error(`the curtain is missing in frames ${lost.slice(0, 5).join(", ")}`);
    writeFileSync(join(out, `${id}-${key}.jpg`), poster);
    renameSync(target, join(out, `${id}-${key}.mp4`));
    rmSync(art); rmSync(text);
    made += 1;
    if (made % 25 === 0) console.log(`previews: ${made} of ${missing.length}, ${Math.round((Date.now() - started) / 1000)} s`);
  } catch (error) { troubles.push(`${id}: ${error.message}`); }
});
if (troubles.length) fail(`${troubles.length} of ${missing.length} could not be made, nothing uploaded:\n${troubles.slice(0, 5).join("\n")}`);

// Plain copying, at a pace that leaves readers their share of the line. No -p:
// some files there belong to the server's job, and the folder's rights are its own.
const copy = spawnSync("rsync", ["-rl", ...(again.size ? ["--checksum"] : ["--ignore-existing"]), "--bwlimit=4000", `${out}/`, `${host}:${remoteDir}/`, "-e", "ssh -o LogLevel=ERROR"], { stdio: "inherit" });
if (copy.status !== 0) fail(`rsync: ${copy.status}`);
// Compared by name and size over SSH: never by asking the site for the pictures.
const now = storedOnServer();
const lost = missing.flatMap(({ id, key }) => [`${id}-${key}.jpg`, `${id}-${key}.mp4`]).filter((name) => {
  if (now.get(name) === statSync(join(out, name)).size) return false;
  return again.size > 0 || !(stored.has(name) || now.get(name) > 1000); // the server's job made it meanwhile
});
if (lost.length) fail(`${lost.length} files did not arrive: ${lost.slice(0, 3).join(", ")}`);
console.log(`previews: ${made} made and uploaded in ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(0);
