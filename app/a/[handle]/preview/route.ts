import { bareHandle } from "@/lib/boks/author-preview";
import { authorLinkPreview } from "@/lib/boks/author-link-preview";

/**
 * How a link to this author's page previews, for the Share dialog: the same
 * words and pictures as the page's meta tags. The handle is checked and the
 * pictures are this site's own paths; no address is taken from the caller.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ handle: string }> }) {
  const handle = bareHandle((await params).handle);
  const preview = handle ? await authorLinkPreview(handle, "") : null;
  if (!preview) return Response.json({ error: "not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return Response.json(
    { title: preview.title, description: preview.description, image: preview.image.url, wide: preview.image.large, video: preview.video },
    { headers: { "Cache-Control": "public, max-age=60", "X-Robots-Tag": "noindex" } }
  );
}
