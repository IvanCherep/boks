import { loadAuthorBook } from "@/lib/boks/author-books/load";
import { bookCurtainKey } from "@/lib/boks/author-books/book-curtain";
import { bookCurtainLayer } from "@/lib/boks/author-books/card-render";

export const dynamic = "force-dynamic";

/**
 * The two 960x504 layers the loop job (`deploy/curtain/`) lays the shared
 * curtain phases between, for a printed book (`book-curtain.ts`): `art.png`,
 * the card's ground and bound cover; `text.png`, its words on transparency;
 * `key`, the loop's key alone, which names it and tells the job whether the
 * stored loop is still current. Books on a public page only.
 */
const layers = { "art.png": "art", "text.png": "text", key: "key" } as const;

export async function GET(request: Request, { params }: { params: Promise<{ handle: string; slug: string; layer: string }> }) {
  const { handle, slug, layer } = await params;
  const kind = Object.prototype.hasOwnProperty.call(layers, layer) ? layers[layer as keyof typeof layers] : null;
  const data = kind ? await loadAuthorBook(String(handle), String(slug)) : null;
  if (!kind || !data) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const key = bookCurtainKey(data.book, data.name);
  if (kind === "key") return new Response(key, { headers: { "Content-Type": "text/plain", "Cache-Control": "no-store", "X-Curtain-Key": key } });
  try {
    const bytes = await bookCurtainLayer(data.book, data.name, kind, request);
    return new Response(bytes, {
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Curtain-Key": key,
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (error) {
    console.error("Book curtain layer rendering failed", error instanceof Error ? error.message : "Unknown render error");
    return new Response("Unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
  }
}
