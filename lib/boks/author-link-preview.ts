import { authorPortraitFor } from "@/components/boks/author-portraits";
import { authorSharePitch, loadAuthorForShare, loadMovedAuthorHandle } from "@/lib/boks/author-preview";
import { authorShareImage, type ShareImage } from "@/lib/boks/author-share-image";
import { authorShareTitle } from "@/lib/boks/share-link";

export type AuthorLinkPreview = {
  handle: string;
  name: string;
  title: string;
  description: string;
  image: ShareImage;
  /** The moving card a messenger plays beside the still, an application path. */
  video: string | null;
};

/**
 * What a messenger shows for `/@handle`. One source for the page's own meta
 * tags and for the preview in the Share dialog (`/a/<handle>/preview`), so
 * the dialog cannot promise a card the link does not have. An earlier address
 * previews as the page it now leads to; null when no page is open there.
 */
export async function authorLinkPreview(handle: string, origin: string): Promise<AuthorLinkPreview | null> {
  let author = await loadAuthorForShare(handle);
  if (!author) {
    const moved = await loadMovedAuthorHandle(handle);
    if (moved) author = await loadAuthorForShare(moved);
  }
  if (!author) return null;
  return {
    handle: author.handle,
    name: author.name,
    title: authorShareTitle(author.name, author.handle),
    description: authorSharePitch(author),
    image: authorShareImage(origin, { handle: author.handle, photoVersion: author.photoVersion ?? null, shareCard: author.shareCard ?? null }),
    video: author.shareVideo ?? authorPortraitFor(author.handle)?.shareLoop ?? null,
  };
}
