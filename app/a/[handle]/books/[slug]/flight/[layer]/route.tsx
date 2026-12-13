import { loadAuthorBook } from "@/lib/boks/author-books/load";
import { bookFlightGeometry } from "@/lib/boks/author-books/book-flight";
import { bookFlightLayer } from "@/lib/boks/author-books/card-render";

export const dynamic = "force-dynamic";

/**
 * What the flight job (`deploy/book-flight/`) draws a book's flight loop from
 * (`book-flight.ts`): `geometry.json`, where the letters, the full stop and
 * the book are, with the loop's key; `base.png`, the card's ground and bound
 * cover; `text.png`, its words without the stop. 404 for a book that is not
 * on a public page, and for one the motion does not fit (it keeps the curtain).
 */
const layers = { "base.png": "base", "text.png": "text", "geometry.json": "geometry" } as const;
const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request, { params }: { params: Promise<{ handle: string; slug: string; layer: string }> }) {
  const { handle, slug, layer } = await params;
  const kind = Object.prototype.hasOwnProperty.call(layers, layer) ? layers[layer as keyof typeof layers] : null;
  const data = kind ? await loadAuthorBook(String(handle), String(slug)) : null;
  const geometry = data ? bookFlightGeometry(data.book, data.name) : null;
  if (!kind || !data || !geometry) return notFound();
  const headers = { "Cache-Control": "private, no-store", "X-Flight-Key": geometry.key, "X-Robots-Tag": "noindex, nofollow" };
  if (kind === "geometry") return Response.json(geometry, { headers });
  try {
    const bytes = await bookFlightLayer(data.book, data.name, kind, geometry.key, request);
    return new Response(bytes, { headers: { ...headers, "Content-Type": "image/png", "Content-Length": String(bytes.byteLength) } });
  } catch (error) {
    console.error("Book flight layer rendering failed", error instanceof Error ? error.message : "Unknown render error");
    return new Response("Unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
  }
}
