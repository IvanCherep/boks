/**
 * Where shared links point. Telegram builds a link's preview on its servers
 * abroad, which cannot reach the site in Russia, so the app shares
 * `go.tryboks.com`: a Cloudflare Worker that answers preview bots and sends a
 * person straight on to tryboks.com (`deploy/link-preview`, docs/hosting.md).
 * Anywhere but production - a local build, a preview - links stay on the page's
 * own origin.
 */
import { rememberedReferralCode, withReferral } from "@/lib/boks/referral";

export const shareOriginProduction = "https://go.tryboks.com";

export function shareOrigin(origin: string) {
  try {
    const host = new URL(origin).hostname;
    return host === "tryboks.com" || host === "www.tryboks.com" || host === "go.tryboks.com" ? shareOriginProduction : origin;
  } catch {
    return origin;
  }
}

/**
 * `go.tryboks.com/b/neznakomka-blok`; by id while the slug is not known yet - both open the bok.
 * In a signed-in reader's browser the link also says whose it is (`?s=`, `referral.ts`);
 * `referral: false` leaves it off (a preview's canonical address, an admin's link).
 */
export function bokShareUrl(bok: { id: string; slug?: string | null }, origin: string, { referral = true }: { referral?: boolean } = {}) {
  const url = new URL(`/b/${encodeURIComponent(bok.slug || bok.id)}`, shareOrigin(origin)).href;
  return referral ? withReferral(url, rememberedReferralCode()) : url;
}

/** `go.tryboks.com/@prokhorov`: an author's page; with the reader's referral, as above. */
export function authorShareUrl(handle: string, origin: string, { referral = true }: { referral?: boolean } = {}) {
  const url = new URL(`/@${encodeURIComponent(handle.replace(/^@+/, ""))}`, shareOrigin(origin)).href;
  return referral ? withReferral(url, rememberedReferralCode()) : url;
}

/** `go.tryboks.com/@prokhorov/card`: an author's визитка; with the sharer's referral, as above. `design` pins a look (`?design=`). */
export function cardShareUrl(handle: string, origin: string, design?: string | null) {
  const url = new URL(`/@${encodeURIComponent(handle.replace(/^@+/, ""))}/card`, shareOrigin(origin));
  if (design) url.searchParams.set("design", design);
  return withReferral(url.href, rememberedReferralCode());
}

/** `go.tryboks.com/@prokhorov/books` and `/books/veroslov`: an author's printed books, or one of them; with the referral, as above. */
export function booksShareUrl(handle: string, slug: string | null, origin: string) {
  const path = `/@${encodeURIComponent(handle.replace(/^@+/, ""))}/books${slug ? `/${encodeURIComponent(slug)}` : ""}`;
  return withReferral(new URL(path, shareOrigin(origin)).href, rememberedReferralCode());
}

/**
 * `go.tryboks.com/r/anna`: a reader's cabinet. An author's page is `/@anna`;
 * the same person's reader cabinet is `/r/anna` - two places, two addresses.
 * Carries the sharer's referral, whoever's cabinet it is.
 */
export function readerShareUrl(handle: string, origin: string) {
  const url = new URL(`/r/${encodeURIComponent(handle.replace(/^@+/, ""))}`, shareOrigin(origin)).href;
  return withReferral(url, rememberedReferralCode());
}

/** boks itself, for a reader with no bok in hand: the feed, with their referral. */
export function homeShareUrl(origin: string) {
  return withReferral(new URL("/", shareOrigin(origin)).href, rememberedReferralCode());
}

/**
 * An author's link as people see and send it, without the scheme:
 * `tryboks.com/@prokhorov` on the site (the share buttons choose go. or not), the page's own origin elsewhere.
 * For text on screen; `authorShareUrl` is what goes on the clipboard.
 */
export function authorShareLabel(handle: string, origin = typeof window === "undefined" ? "https://tryboks.com" : window.location.origin) {
  return russianShareUrl(authorShareUrl(handle, origin, { referral: false })).replace(/^https?:\/\//, "");
}

/** The same, before the handle: the prefix of an address field. */
export function authorShareLabelPrefix(origin = typeof window === "undefined" ? "https://tryboks.com" : window.location.origin) {
  return `${new URL(russianShareUrl(shareOrigin(origin))).host}/@`;
}

/** Where `/@handle` is served from: the author page, `/a/handle`. Null for any other path. */
export function authorPathTarget(url: URL) {
  // Also the author's books, `/@prokhorov/books` and `/@prokhorov/books/veroslov`,
  // and the визитка, `/@prokhorov/card` and `/@prokhorov/card/materials`.
  const match = /^\/@([A-Za-z0-9_.-]{1,40})(\/books(?:\/[a-z0-9][a-z0-9-]{0,59})?|\/card(?:\/materials)?)?\/?$/.exec(url.pathname);
  return match ? new URL(`/a/${match[1]}${match[2] ?? ""}${url.search}`, url) : null;
}

/**
 * The same link for social networks in Russia: straight to tryboks.com. Their
 * preview bots work from Russia, where Cloudflare - and with it go. - is
 * throttled, while the site itself answers them at once. Telegram is the
 * reverse (it cannot reach the server in Russia), so the go. link is the one
 * for Telegram and everything abroad. Off production the link is unchanged.
 */
export function russianShareUrl(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "go.tryboks.com") return url;
    parsed.hostname = "tryboks.com";
    return parsed.href;
  } catch {
    return url;
  }
}

/**
 * The title an author's page previews with: "Дмитрий Воденников · boks".
 * No "@handle" in it: VK copies the title into the post's text and turns
 * "@vodennikov" into a link to VK's own profile of that name, so readers
 * left for VK instead of boks (2026-11-18).
 */
export function authorShareTitle(name: string, handle: string) {
  const clean = name.trim().replace(/^@+/, "");
  return `${clean || handle.replace(/^@+/, "")} · boks`;
}
