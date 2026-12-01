// Compare two capture runs: on-screen state exactly, pictures by pixels.
//   node compare.mjs <baseline-dir> <candidate-dir> [--threshold 0.002]
// Writes <candidate-dir>/report.html with every differing frame side by side.
import { readdirSync, readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { join, relative } from "node:path";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import jpeg from "jpeg-js";

const [a, b] = process.argv.slice(2);
const i = process.argv.indexOf("--threshold");
const limit = i > 0 ? Number(process.argv[i + 1]) : 0.002; // share of pixels
// --subset: compare only the pieces the candidate run captured (ONLY=...).
const subset = process.argv.includes("--subset");

const strip = (s) => JSON.stringify(s);
const rows = [];
let frames = 0, statesDiffer = 0, pixelsDiffer = 0, missing = 0;
for (const token of readdirSync(a).filter((t) => existsSync(join(a, t, "state.json")))) {
  const A = JSON.parse(readFileSync(join(a, token, "state.json"), "utf8"));
  if (!existsSync(join(b, token, "state.json"))) { if (subset) continue; missing++; rows.push({ token, title: A.title, author: A.author, note: "not captured" }); continue; }
  const B = JSON.parse(readFileSync(join(b, token, "state.json"), "utf8"));
  for (const ms of A.points) {
    frames++;
    const name = `${String(ms).padStart(7, "0")}.jpg`;
    const sa = A.states[ms], sb = B.states[ms];
    const stateSame = sb && strip(sa) === strip(sb);
    let ratio = 1;
    const fa = join(a, token, name), fb = join(b, token, name);
    if (existsSync(fb)) {
      const pa = jpeg.decode(readFileSync(fa), { useTArray: true }), pb = jpeg.decode(readFileSync(fb), { useTArray: true });
      if (pa.width === pb.width && pa.height === pb.height) {
        const diff = new PNG({ width: pa.width, height: pa.height });
        const n = pixelmatch(pa.data, pb.data, diff.data, pa.width, pa.height, { threshold: 0.1 });
        ratio = n / (pa.width * pa.height);
        if (ratio > limit) { mkdirSync(join(b, token, "diff"), { recursive: true }); writeFileSync(join(b, token, "diff", name.replace(".jpg", ".png")), PNG.sync.write(diff)); }
      }
    }
    if (!stateSame) statesDiffer++;
    if (ratio > limit) pixelsDiffer++;
    if (!stateSame || ratio > limit) {
      let what = "";
      if (!stateSame && sa && sb) {
        const ka = new Set(sa.items.map(strip)), kb = new Set(sb.items.map(strip));
        const gone = sa.items.filter((x) => !kb.has(strip(x))), came = sb.items.filter((x) => !ka.has(strip(x)));
        what = [sa.poemClass !== sb.poemClass ? `class: ${sa.poemClass} → ${sb.poemClass}` : "", ...gone.slice(0, 4).map((x) => `− ${strip(x)}`), ...came.slice(0, 4).map((x) => `+ ${strip(x)}`)].filter(Boolean).join("\n");
      }
      rows.push({ token, title: A.title, author: A.author, ms, ratio, stateSame, what, fa: relative(b, fa), fb: join(token, name), fd: ratio > limit ? join(token, "diff", name.replace(".jpg", ".png")) : null });
    }
  }
}
const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
writeFileSync(join(b, "report.html"), `<!doctype html><meta charset=utf-8><title>Series golden diff</title>
<style>body{font:14px system-ui;margin:20px}img{width:260px;border:1px solid #ccc}td{vertical-align:top;padding:6px}pre{white-space:pre-wrap;font-size:11px;max-width:420px}</style>
<h1>${frames - Math.max(statesDiffer, pixelsDiffer)} of ${frames} frames identical</h1>
<p>state differs: ${statesDiffer} · pixels differ (&gt; ${limit * 100}%): ${pixelsDiffer} · pieces not captured: ${missing}</p>
<table>${rows.map((r) => `<tr><td><b>${esc(r.author)} — ${esc(r.title)}</b><br>${r.ms != null ? `${(r.ms / 1000).toFixed(1)} s · pixels ${(r.ratio * 100).toFixed(2)}% · state ${r.stateSame ? "same" : "DIFFERS"}` : esc(r.note)}<pre>${esc(r.what)}</pre></td>${r.fa ? `<td>before<br><img src="${r.fa}"></td><td>after<br><img src="${r.fb}"></td>${r.fd ? `<td>diff<br><img src="${r.fd}"></td>` : ""}` : ""}</tr>`).join("")}</table>`);
writeFileSync(join(b, "differing.txt"), [...new Set(rows.filter((r) => r.ms != null).map((r) => r.token))].join(","));
console.log(`${frames} frames: state differs ${statesDiffer}, pixels differ ${pixelsDiffer}, pieces missing ${missing}`);
console.log(join(b, "report.html"));
process.exit(statesDiffer || pixelsDiffer || missing ? 1 : 0);
