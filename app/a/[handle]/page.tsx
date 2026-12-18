import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { boksOrigin } from "@/app/layout";
import { authorShareTitle } from "@/lib/boks/share-link";
import { authorSharePitch, loadAuthorForShare, loadMovedAuthorHandle } from "@/lib/boks/author-preview";
import { AuthorArrival } from "./author-arrival";
import { authorPortraitFor } from "@/components/boks/author-portraits";
import { authorShareImage } from "@/lib/boks/author-share-image";
import { OgVideo } from "@/components/boks/og-video";

/**
 * A shareable link to one author: `/a/<handle>`, shared as `/@<handle>`
 * (`proxy.ts`). Rendered on the server so a messenger previews it with the
 * author's name and boks; a person gets the reader, opened on the page (`AuthorArrival`).
 */
type RouteParams = { handle: string };

async function handleFrom(params: RouteParams | Promise<RouteParams>) {
  const resolved = await params;
  let handle = String(resolved?.handle ?? "");
  try {
    handle = decodeURIComponent(handle);
  } catch {
    // Read as it is.
  }
  return handle.replace(/^@+/, "").toLowerCase();
}

export async function generateMetadata({ params }: { params: RouteParams | Promise<RouteParams> }): Promise<Metadata> {
  const handle = await handleFrom(params);
  let author = await loadAuthorForShare(handle);
  // An earlier address previews as the page it now leads to.
  if (!author) {
    const moved = await loadMovedAuthorHandle(handle);
    if (moved) author = await loadAuthorForShare(moved);
  }
  const url = `${boksOrigin}/@${author?.handle ?? handle}`;
  if (!author) {
    return { title: "boks", alternates: { canonical: url }, openGraph: { type: "website", url, siteName: "boks", title: "boks" } };
  }
  const title = authorShareTitle(author.name, author.handle);
  const description = authorSharePitch(author);
  const { large, ...image } = authorShareImage(boksOrigin, { handle: author.handle, photoVersion: author.photoVersion ?? null, shareCard: author.shareCard ?? null });
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "profile", siteName: "boks", url, title, description, images: [{ ...image, alt: author.name }] },
    twitter: { card: large ? "summary_large_image" : "summary", title, description, images: [image.url] },
  };
}

export default async function SharedAuthorPage({ params }: { params: RouteParams | Promise<RouteParams> }) {
  const handle = await handleFrom(params);
  // A link from before the author renamed: take the reader to the page.
  const moved = await loadMovedAuthorHandle(handle);
  if (moved) redirect(`/@${moved}`);
  // The page's own moving card (Studio), else a registered portrait's curtain
  // loop; the picture above stays the still for everyone else.
  const loop = (await loadAuthorForShare(handle))?.shareVideo ?? authorPortraitFor(handle)?.shareLoop;
  return (
    <>
      {loop && <OgVideo url={`${boksOrigin}${loop}`} width={960} height={504} />}
      <AuthorArrival handle={handle} />
    </>
  );
}
