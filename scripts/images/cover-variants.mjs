// Smaller copies of every shelf and catalogue cover (lib/boks/cover-variant.ts):
// <name>.s.webp 540 px wide and <name>.t.webp 192 px wide, WebP q80, never upscaled.
// Idempotent: a copy newer than its cover is left alone.
//   node scripts/images/cover-variants.mjs            all of public/series and public/covers
//   node scripts/images/cover-variants.mjs <dir>...   Series folders (link-only): only their cover.webp
// sharp is a dev dependency: run on the laptop, commit the copies.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const widths = { s: 540, t: 192 };
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const given = process.argv.slice(2);
const dirs = given.length ? given : ["public/series", "public/covers"].map((d) => path.join(root, d));
// A Series folder holds its scenes too: only its cover gets copies there.
const isOriginal = given.length ? (f) => f === "cover.webp" : (f) => f.endsWith(".webp") && !/\.[st]\.webp$/.test(f);

let made = 0, kept = 0, bytes = 0;
for (const dir of dirs) {
  for (const file of fs.readdirSync(dir).filter(isOriginal).sort()) {
    const source = path.join(dir, file);
    const meta = await sharp(source).metadata();
    for (const [variant, width] of Object.entries(widths)) {
      const target = source.replace(/\.webp$/, `.${variant}.webp`);
      if (fs.existsSync(target) && fs.statSync(target).mtimeMs >= fs.statSync(source).mtimeMs) { kept++; continue; }
      await sharp(source)
        .resize({ width: Math.min(width, meta.width), withoutEnlargement: true })
        .webp({ quality: 80, effort: 6 })
        .toFile(target);
      bytes += fs.statSync(target).size;
      made++;
    }
  }
}
console.log(`cover variants: ${made} made (${(bytes / 1048576).toFixed(1)} MB), ${kept} already there`);
