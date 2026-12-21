/**
 * Recording mode: a format with no interface over it, for filming a piece.
 *
 * Asked for with `?recording=1` on any reader address (`/series`, `/b/<id>`,
 * `/?bok=<id>`), by anyone since 2026-12-21 (before, admins only), so an author
 * or a reader can film a piece for their own page. Nothing is unlocked by it:
 * the bar and the transport go, and their keys stay. A phone has no keys, so a
 * tap plays and pauses, and Back stands on screen while the piece is held.
 */
export const recordingParam = "recording";

export function recordingRequested(search: string) {
  const value = new URLSearchParams(search).get(recordingParam);
  return value !== null && ["", "1", "true", "yes", "on"].includes(value.toLowerCase());
}
