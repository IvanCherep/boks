import { publicRpc } from "@/lib/boks/author-preview";

export const dynamic = "force-dynamic";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A визитка material's cover (`author_card_covers`): a small WebP or JPEG,
 * made that small by the editor. The address carries the cover's version
 * (`?v=`), and a new cover is a new version, so a versioned address is cached
 * for good.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(String(id))) return notFound();
  const answer = await publicRpc<{ version?: number; bytes?: string } | null>("get_boks_card_cover", { p_material_id: String(id).toLowerCase() }, { timeoutMs: 4000 });
  if (!answer?.bytes || typeof answer.version !== "number") return notFound();
  const bytes = Buffer.from(answer.bytes, "base64");
  const current = new URL(request.url).searchParams.get("v") === String(answer.version);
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
