/**
 * Coming back from an author's books to their page (the back arrow) should
 * not raise the curtain again: it was opened already. The page notes the
 * author when the reader leaves for the books; the next open of that page,
 * within half an hour in this tab, starts with the curtain open. The author's
 * name on the shelf or a book is a way in, not back: it drops the note, and
 * the curtain opens as from the feed. Only a handle and a time.
 */
const key = "boks-stage-open";
const lifetimeMs = 30 * 60 * 1000;

export function rememberStageOpen(handle: string, now = Date.now(), storage = sessionStore()) {
  try {
    storage?.setItem(key, JSON.stringify({ handle: handle.toLowerCase(), at: now }));
  } catch {
    // Private mode or storage off: the curtain simply plays again.
  }
}

/** Whether this author's page was left for its books a moment ago (read only: React may ask twice). */
export function stageWasOpened(handle: string, now = Date.now(), storage = sessionStore()) {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return false;
    const saved = JSON.parse(raw) as { handle?: unknown; at?: unknown };
    return saved.handle === handle.toLowerCase() && typeof saved.at === "number" && now - saved.at >= 0 && now - saved.at < lifetimeMs;
  } catch {
    return false;
  }
}

/** Once the page has used the note. */
export function forgetStageOpen(storage = sessionStore()) {
  try {
    storage?.removeItem(key);
  } catch {
    // Nothing to forget.
  }
}

/**
 * Before first paint: the page's HTML draws the curtain closed, unless this
 * tab came back from the author's books (`author-stage.css`). The component
 * then decides for itself with `stageWasOpened`.
 */
export const stageOpenBootScript = `(function () {
  try {
    var saved = JSON.parse(window.sessionStorage.getItem(${JSON.stringify(key)}));
    var handle = decodeURIComponent(window.location.pathname).replace(/^\\/(@|a\\/)/, "").replace(/\\/$/, "").toLowerCase();
    if (saved && saved.handle === handle && Date.now() - saved.at < ${lifetimeMs}) document.documentElement.setAttribute("data-stage-open", "");
  } catch (error) {}
})();`;

function sessionStore(): Pick<Storage, "getItem" | "setItem" | "removeItem"> | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}
