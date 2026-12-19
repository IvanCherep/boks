import { linkOnlyStorageUrl, linkOnlyVariantSource } from "@/lib/boks/link-only";
import { answerHeaders, upstreamHeaders } from "@/lib/boks/link-only-response";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;

function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

/**
 * One file of a link-only piece, served from this origin.
 *
 * Same-origin on purpose: the scene gestures draw the picture into WebGL, which
 * refuses a cross-origin image without CORS, and the page's policy then needs
 * no storage host in `img-src` or `media-src`. Only a valid token and one of a
 * piece's own file names reach storage (`lib/boks/link-only.ts`).
 *
 * A smaller copy (`cover.s.webp`, `cover.t.webp`) that a folder does not have
 * yet is answered with the full picture, so a card never shows a hole.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string; file: string }> }) {
  const { token, file } = await params;
  const source = supabaseUrl ? linkOnlyStorageUrl(supabaseUrl, token, file) : null;
  if (!source) return notFound();

  // Ten seconds for the store to answer, not for the reader to take the file:
  // a film on a slow line arrives for longer than that, and was cut mid-way.
  const ask = async (url: string) => {
    const waiting = new AbortController();
    const timer = setTimeout(() => waiting.abort(), 10_000);
    try {
      return await fetch(url, { headers: upstreamHeaders(request), signal: AbortSignal.any([waiting.signal, request.signal]) });
    } finally {
      clearTimeout(timer);
    }
  };
  let upstream: Response;
  try {
    upstream = await ask(source);
    const full = linkOnlyVariantSource(file);
    if (upstream.status === 404 && full) {
      await upstream.body?.cancel();
      upstream = await ask(linkOnlyStorageUrl(supabaseUrl!, token, full)!);
    }
  } catch {
    return new Response("Unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
  if (upstream.status === 304) return new Response(null, { status: 304, headers: answerHeaders(file, upstream) });
  if (upstream.status === 400 || upstream.status === 404) return notFound();
  if (!upstream.ok) return new Response("Unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  return new Response(upstream.body, { status: upstream.status, headers: answerHeaders(file, upstream) });
}
