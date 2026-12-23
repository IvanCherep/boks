// Draws the fixed part of every визитка's link picture, public/share/card/<design>.jpg:
// the stage and the card without its words, by Chromium from the page itself.
//
//   PLAYWRIGHT_CORE=<path to playwright-core> node scripts/images/card-grounds.mjs http://localhost:5175/@prokhorov/card
//
// The card lies where lib/boks/author-card/card-image.tsx expects it: 860 x 490 at (170, 70).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE);
const root = join(import.meta.dirname, "../..");
const ids = [...readFileSync(join(root, "lib/boks/author-card/designs.ts"), "utf8").matchAll(/\{ id: "([a-z]+)"/g)].map((match) => match[1]);
const style = `
  .bxc-bar, .bxc-footer, .bxp-identity, .bxp-address, .bxp-glint, body > :not(:has(.bxc)):not(.bxc) { visibility: hidden !important; }
  .bxc-stage { position: fixed !important; left: 170px; top: 70px; width: 860px !important; z-index: 9; }
  .bxp-stage { aspect-ratio: auto !important; height: 490px; }
`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
  await page.route(/\/rest\/v1\/rpc\/record_/, (route) => route.abort());
  for (const id of ids) {
    await page.goto(`${process.argv[2]}?design=${id}`, { waitUntil: "load" });
    await page.addStyleTag({ content: style });
    await page.waitForSelector(`.bxp[data-art=${id}]:not([data-preview])`, { timeout: 20000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(root, `public/share/card/${id}.jpg`), type: "jpeg", quality: 90 });
  }
  await browser.close();
  console.log(`${ids.length} grounds`);
})().catch((error) => { console.error(error); process.exit(1); });
