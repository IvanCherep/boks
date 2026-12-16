/**
 * What the address bar says while reading, so a refresh - or a copied
 * address - lands where the reader was (2026-11-09, sections 2026-12-16):
 * - an author's page is `/@handle`;
 * - a bok opened on its own (a shared link, from an author's page) is
 *   `/b/<slug>` until the reader moves on in the feed;
 * - the home page is `/` (the old `/series` opens it too), the feed `/feed`,
 *   search `/search`, the premieres `/premieres`, the authors `/authors`,
 *   the classic poets `/authors/classics` (`/classics` is their landing).
 * Both `/@handle` and `/b/<slug>` are real pages (`app/a/[handle]`,
 * `app/b/[id]`) that hand the reader back the same view.
 */
const handleShape = /^[A-Za-z0-9_.-]{1,40}$/;

/** The reader's pages that are not the feed: one app, switched without reloading. */
export type HomeSurface = "home" | "search" | "premieres" | "authors" | "classics";

export const feedPath = "/feed";

const surfacePaths: Record<HomeSurface, string> = {
  home: "/",
  search: "/search",
  premieres: "/premieres",
  authors: "/authors",
  classics: "/authors/classics",
};

export function homeSurfacePath(surface: HomeSurface) {
  return surfacePaths[surface];
}

/**
 * Which of those pages an address is, or null for the feed and everything
 * else. `/series` and `/series/<section>` were the shelf's addresses; the
 * shelf grew into the home page, and links to it keep working.
 */
export function homeSurfaceFromPath(pathname: string): HomeSurface | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/" || /^\/series(\/[a-z0-9-]+)?$/.test(path)) return "home";
  if (path === "/search") return "search";
  if (path === "/premieres") return "premieres";
  if (path === "/authors") return "authors";
  if (path === "/authors/classics") return "classics";
  return null;
}

export function authorPath(handle: string) {
  return `/@${handle.replace(/^@+/, "")}`;
}

/** The handle an author address names, or null. */
export function authorFromPath(pathname: string) {
  const handle = /^\/@([^/]+)\/?$/.exec(pathname)?.[1];
  if (!handle) return null;
  let bare = handle;
  try { bare = decodeURIComponent(handle); } catch { /* read as it is */ }
  return handleShape.test(bare) ? bare : null;
}

export function bokPath(ref: string) {
  return `/b/${encodeURIComponent(ref)}`;
}

export function isBokPath(pathname: string) {
  return /^\/b\/[^/]+\/?$/.test(pathname);
}
