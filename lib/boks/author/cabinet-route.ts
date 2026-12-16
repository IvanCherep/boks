/**
 * Addresses inside the author's cabinet (design "Boks-Author-Desk", 2026-12-16).
 *
 * The design names its sections with `?tab=`; here each section keeps the
 * address authors already have bookmarked: the Workshop is /author/desk, the
 * library and every page editor live on /author with a hash, documents on
 * /author/billing, and the chat with the editors on /author/chat.
 */
export type BokPanel = "stats" | "voice" | "thread" | "music";

const tabPaths: Record<string, string> = {
  workshop: "/author/desk",
  library: "/author",
  manage: "/author",
  card: "/author",
  books: "/author",
  editorial: "/author/chat",
  billing: "/author/billing",
  notifications: "/author/notifications",
};

const tabHashes: Record<string, string> = { library: "#library", manage: "#my-page", card: "#card", books: "#books" };

/** `/author/desk` by default; `tab` picks the section, the other parameters stay in the query. */
export function authorPath(params: Record<string, string> = {}, hash = "") {
  const { tab = "workshop", ...rest } = params;
  const path = tabPaths[tab] ?? "/author/desk";
  const search = new URLSearchParams(rest);
  const query = search.size ? "?" + search.toString() : "";
  // Bare /author steers an author to the Workshop: every section on it names itself.
  const fragment = hash ? "#" + hash : tabHashes[tab] ?? "";
  return path + query + fragment;
}

/** The chat with the editors; with a bok, that bok's own thread. */
export function editorialPath(id?: string) {
  return authorPath({ tab: "editorial" }, id ? "thread/" + encodeURIComponent(id) : "");
}

/** A published bok in the library: its statistics, recordings or music line. */
export function bokPath(id: string, panel: BokPanel | "read" = "stats") {
  if (panel === "thread") return editorialPath(id);
  return authorPath({ tab: "library" }, "bok/" + encodeURIComponent(id) + (panel === "stats" ? "" : "/" + panel));
}

/** The social media kit for one bok: the link first, then stories and posts. */
export function sharePath(id: string, post = false) {
  return authorPath({ tab: "library" }, "my-page-kit/book/" + encodeURIComponent(id) + (post ? "/post" : ""));
}

/** A manuscript in the Workshop, at one of its steps. */
export function workPath(id: string, step: "text" | "voice" | "editors", from: "library" | "manage" = "library") {
  return authorPath({ from }, "w/" + encodeURIComponent(id) + "/" + step);
}

/** What the library knows about an unpublished piece, enough to reopen it where it stopped. */
export type ManuscriptState = { id: string; status: string; decision?: unknown; chosen?: string | null };

/**
 * The library and old bookmarks resume the same manuscript, including when
 * the editors have returned it or the author has saved a voice take.
 */
export function manuscriptPath(work?: ManuscriptState | null, panel?: BokPanel | "read") {
  if (!work || !["draft", "pending_review", "rejected"].includes(work.status)) return null;
  if (panel === "read") return workPath(work.id, "text");
  if (panel === "voice") return workPath(work.id, "voice");
  if (panel === "thread" || work.status !== "draft" || work.decision) return workPath(work.id, "editors");
  return workPath(work.id, work.chosen ? "voice" : "text");
}

/** The panel an old Workshop address (`#w/<id>/<step>[/thread]`) meant, for a bok published since. */
export function legacyBokPanel(hash: string): BokPanel | "read" {
  const [, , step, panel] = hash.split("/");
  if (panel === "thread") return "thread";
  if (step === "voice") return "voice";
  if (step === "text") return "read";
  return "stats";
}
