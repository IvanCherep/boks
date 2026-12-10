import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [assetPrefix, outputDirectory, ...extraArgs] = process.argv.slice(2);
if (!/^\/l\/[\w-]{22}\/f\/$/.test(assetPrefix ?? "") || !outputDirectory || extraArgs.length) {
  console.error("Usage: node deploy/about/build.mjs '/l/<folder-token>/f/' <output-directory>");
  process.exit(1);
}

function read(relativePath, encoding) {
  return readFileSync(new URL(relativePath, import.meta.url), encoding);
}

function render(file, fields) {
  let template = read(file, "utf8");
  for (const [marker, value] of Object.entries(fields)) {
    if (!template.includes(marker)) throw new Error(`Missing ${marker} in ${file}`);
    template = template.replaceAll(marker, () => value);
  }
  if (/@@[A-Z0-9_]+@@/.test(template)) throw new Error(`Unfilled template field in ${file}`);
  return template;
}

const layout = JSON.parse(read("collage-layout.json", "utf8"));
const common = {
  "@@STYLES@@": render("page.css", {
    "@@CYRILLIC_WOFF2@@": read("../ribbon/assets/source-serif-4-cyrillic.woff2", "base64"),
    "@@LATIN_WOFF2@@": read("../ribbon/assets/source-serif-4-latin.woff2", "base64"),
    "@@FONT_LICENSE@@": read("../../public/licenses/source-serif-4-OFL.txt", "utf8"),
  }),
  "@@SCRIPT@@": render("collage.js", {
    '"@@LAYOUT@@"': JSON.stringify(layout),
    "@@ASSET_PREFIX@@": assetPrefix,
  }),
  "@@FAVICON@@": `data:image/png;base64,${read("favicon.png", "base64")}`,
  "@@WORDMARK@@": `data:image/svg+xml;base64,${read("wordmark.svg", "base64")}`,
  "@@ASSET_PREFIX@@": assetPrefix,
};
const pages = [
  ["ru.html", "boks-o-proekte.html"],
  ["en.html", "boks-about-en.html"],
].map(([template, filename]) => [filename, render(template, common)]);

mkdirSync(outputDirectory, { recursive: true });
for (const [filename, page] of pages) {
  writeFileSync(join(outputDirectory, filename), page);
}
