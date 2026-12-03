/**
 * Pictures in the team's letters (docs/notifications.md), at /m/<file>.
 *
 * They show living authors' photos and covers, and the repository is public
 * (`docs/link-only-pieces.md`), so they are not in `public/`: they live on the
 * server in the link-only store, `/opt/boks/link-only/site/mail/`, read through
 * Caddy's internal port like /about. Adding a letter's pictures is copying
 * files there; no release is needed. Never changed once sent: a new picture
 * gets a new name, so letters already in inboxes keep theirs.
 */
const types: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };
const namePattern = /^[a-z0-9][a-z0-9-]{0,80}\.(jpg|jpeg|png|webp|gif)$/;

function plain(status: number, text: string) {
  return new Response(text, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const base = process.env.BOKS_LINK_ONLY_BASE_URL;
  if (!base || !namePattern.test(file)) return plain(404, "Not found");

  let upstream: Response;
  try {
    upstream = await fetch(`${base.replace(/\/+$/, "")}/site/mail/${file}`, { signal: AbortSignal.timeout(10_000) });
  } catch {
    return plain(502, "Unavailable");
  }
  if (upstream.status === 404) return plain(404, "Not found");
  if (!upstream.ok) return plain(502, "Unavailable");

  const headers = new Headers({
    "Content-Type": types[file.split(".").pop() ?? ""] ?? "application/octet-stream",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  });
  const length = upstream.headers.get("Content-Length");
  if (length) headers.set("Content-Length", length);
  return new Response(upstream.body, { status: 200, headers });
}
