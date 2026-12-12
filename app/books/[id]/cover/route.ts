import { publicRpc } from "@/lib/boks/author-preview";
import { sizedCover, type CoverSize } from "@/lib/boks/author-books/cover-sizes";

export const dynamic = "force-dynamic";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A printed book's cover (`author_book_covers`), WebP or JPEG as it was
 * saved. The address carries the cover's version (`?v=`), and a new cover is
 * a new version, so a versioned address is cached for good. `&s=s|m` asks
 * for a smaller copy (`cover-sizes.ts`); a copy of a cover already that small
 * is the cover itself.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(String(id))) return notFound();
  const answer = await publicRpc<{ version?: number; bytes?: string } | null>("get_boks_book_cover", { p_book_id: String(id).toLowerCase() }, { timeoutMs: 4000 });
  if (!answer?.bytes || typeof answer.version !== "number") return notFound();
  const query = new URL(request.url).searchParams;
  const size = query.get("s");
  const stored = Buffer.from(answer.bytes, "base64");
  const bytes = size === "s" || size === "m" ? sizedCover(`${id}:${answer.version}`, stored, size as CoverSize) : stored;
  const current = query.get("v") === String(answer.version);
  return new Response(bytes, {
    headers: {
      "Content-Type": bytes[0] === 0xff && bytes[1] === 0xd8 ? "image/jpeg" : "image/webp",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": current ? "public, max-age=31536000, immutable" : "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function notFound() {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
}
