/**
 * A shared link `/b/<id>` as the statistics know it.
 *
 * The page used to redirect to `/?bok=<id>&from=share&ref=<host>&…`, and that
 * address is what a visit's source is read from (`journeyAttribution`). The
 * reader now opens on `/b/<id>` itself (ADR 0020) and no redirect happens;
 * this still spells the same address out, so a visit through a shared bok is
 * counted exactly as before. Old links in that form also keep opening.
 */

/**
 * What `/b/<id>?…` may carry. `link` is a tracked link
 * (`tracked-links.ts`); `recording` opens the piece without its interface, to film it
 * (`recording-mode.ts`); `line` is one line a reader sent from it, which opens
 * as a letter from them (`get_line_link`); `s` says whose link it is
 * (`referral.ts`); `comments=1` opens the bok's comments (a notification letter's link).
 */
export const sharedBokForwardedKeys = ["link", "utm_source", "utm_medium", "utm_campaign", "recording", "line", "s", "comments"] as const;

/**
 * What the link says about the visit. The referrer is
 * how the console knows a visitor came from Telegram rather than from nowhere,
 * so it travels as `ref`, with `from=share` marking the landing.
 */
export function sharedBokTarget(input: { id: string; search: string; referrer: string; hostname: string }) {
  if (!input.id) return "/";
  const next = new URLSearchParams({ bok: input.id, from: "share" });
  try {
    const referrer = input.referrer ? new URL(input.referrer).hostname : "";
    if (referrer && referrer !== input.hostname) next.set("ref", referrer);
  } catch {
    // No readable referrer is a direct visit, which is also worth knowing.
  }
  const incoming = new URLSearchParams(input.search);
  for (const key of sharedBokForwardedKeys) {
    const value = incoming.get(key);
    if (value) next.set(key, value);
  }
  return `/?${next.toString()}`;
}
