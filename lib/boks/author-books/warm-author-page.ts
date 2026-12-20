/**
 * The shelf and a book lead back to the author's page, which is another
 * document: opened from a shared link to the shelf, its scripts, photo and
 * curtain all began to load at the press (0.7 s on a computer, 2 s on a
 * phone, 2026-12-20). So the shelf asks for them while the reader looks, and
 * the press finds them in the browser's cache.
 *
 * What the page needs is read from its own HTML, so a release that renames
 * the files needs no list here. The HTML itself is never cached and nothing
 * of it runs: no visit is counted and no curtain plays.
 */

/** Same-origin files the page names in its HTML: styles, scripts and the preloaded photo. */
export function filesOfPage(html: string): string[] {
  const files = new Set<string>();
  for (const [tag] of html.matchAll(/<(?:link|script)\b[^>]*>/gi)) {
    const attribute = (name: string) => new RegExp(`\\s${name}="([^"]*)"`, "i").exec(tag)?.[1] ?? "";
    const wanted = /^<script/i.test(tag) || /^(?:stylesheet|modulepreload|preload)$/i.test(attribute("rel"));
    const address = (/^<script/i.test(tag) ? attribute("src") : attribute("href")).replace(/&amp;/g, "&");
    if (wanted && /^\/(?!\/)/.test(address)) files.add(address);
  }
  return [...files];
}

type Ask = (address: string) => Promise<Response>;

const warmed = new Set<string>();

const quietly: Ask = (address) => fetch(address, { priority: "low" });

/** Once per author in a visit; a failed read of the page is forgotten, so the next chance asks again. */
export async function warmAuthorPage(handle: string, ask: Ask = quietly, stage = () => import("@/components/boks/author-stage/curtain-gl")) {
  const page = `/@${handle.toLowerCase()}`;
  if (warmed.has(page)) return;
  warmed.add(page);
  try {
    const answer = await ask(page);
    if (!answer.ok) throw new Error(`${answer.status}`);
    const files = filesOfPage(await answer.text());
    // The curtain's module loads only after the page's first paint, and its pictures come from CSS.
    const { stageArt } = await stage();
    // Read to the end: an unread answer is not kept in the cache.
    await Promise.allSettled([...files, ...stageArt].map(async (file) => (await ask(file)).arrayBuffer()));
  } catch {
    warmed.delete(page);
  }
}
