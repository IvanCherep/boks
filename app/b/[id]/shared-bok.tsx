import type { Metadata } from "next";
import { boksOrigin } from "@/app/layout";
import {
  loadBokForShare,
  shareDescription,
  sharePitchFor,
  shareReadingNote,
  shareTitle,
  sharedBokRefFrom,
  type SharedBok,
} from "@/lib/boks/share-preview";
import { ReaderFeed } from "@/app/boks-client";
import { BoksErrorBoundary } from "@/components/boks/error-boundary";
import { curtainCardFor, curtainPosterSize } from "@/lib/boks/curtain";
import { OgVideo } from "@/components/boks/og-video";

/**
 * A shareable link to one boks.
 *
 * Rendered on the server for one reason: a messenger asked to preview this link
 * fetches the HTML once and never runs JavaScript: the title, the opening lines
 * and the cover come from the server. A person gets the reader itself, waiting
 * for this bok from the first paint.
 *
 * The segment is a bok's slug (`/b/neznakomka-blok`, what the app shares) or
 * its id (every link shared before slugs, which keeps working). A slug is
 * turned into the id here, on the server, because the reader opens a bok by id.
 *
 * Nothing here can fail the page: the lookup swallows its own errors and
 * returns null, and every branch has a generic answer.
 */
export type RouteParams = { id: string };

/** The segment as an id or a slug - repairing what messengers do to a link (`sharedBokRefFrom`). */
export async function refFrom(params: RouteParams | Promise<RouteParams>) {
  const resolved = await params;
  const ref = sharedBokRefFrom(String(resolved?.id ?? ""));
  return ref ? ("id" in ref ? ref.id : ref.slug) : "";
}

/**
 * The bok's id, looking a slug up. A slug that names nothing is passed on as
 * it is: the reader then says the bok is unavailable, instead of opening the
 * feed as if nothing had been asked for.
 */
export async function idFor(ref: string) {
  if (!ref || /^[0-9a-f-]{36}$/.test(ref)) return ref;
  return (await loadBokForShare(ref))?.id ?? ref;
}

/**
 * The page's preview tags. `card` swaps the curtain poster for another card's
 * picture (the ribbon test page, `ribbon/page.tsx`).
 */
export async function sharedBokMetadata(
  ref: string,
  card?: (bok: SharedBok) => Promise<{ url: string; width: number; height: number; type: "image/jpeg" } | null>
): Promise<Metadata> {
  const bok = await loadBokForShare(ref);
  const url = `${boksOrigin}/b/${bok?.slug ?? ref}`;

  if (!bok) {
    return {
      title: "boks",
      description: "Short literature, one focused read at a time.",
      alternates: { canonical: url },
      openGraph: { type: "website", url, siteName: "boks", title: "boks" },
    };
  }

  const title = shareTitle(bok);
  const description = sharePitchFor(bok);
  // The curtain card (`lib/boks/curtain.tsx`); its key changes with anything drawn, so a
  // messenger that cached the old card fetches the new one.
  const other = card ? await card(bok) : null;
  const image = other?.url ?? `${boksOrigin}/b/${bok.id}/image?v=${curtainCardFor(bok).key}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      siteName: "boks",
      url,
      title,
      description,
      images: [{ url: image, ...(other ? { width: other.width, height: other.height } : curtainPosterSize), alt: title, type: "image/jpeg" }],
      authors: bok.authorName ? [bok.authorName] : undefined,
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/**
 * The page itself: its og:video (if any), the bok in words for a crawler that
 * reads the page rather than its Open Graph tags, and the reader. Nothing of
 * the text is drawn for a person: the reader opens straight on the bok.
 */
export function SharedBokView({ id, bok, video }: { id: string; bok: SharedBok | null; video: { url: string; width: number; height: number } | null }) {
  return (
    <>
      {video && <OgVideo url={video.url} width={video.width} height={video.height} />}
      {bok && (
        <noscript>
          <article>
            <h1>{bok.title}</h1>
            <p>{[bok.authorName, shareReadingNote(bok)].filter(Boolean).join(" · ")}</p>
            <p>{shareDescription(bok.text, 320)}</p>
          </article>
        </noscript>
      )}
      <BoksErrorBoundary v44>
        <ReaderFeed initialView="feed" arrival={id ? { kind: "bok", id } : null} />
      </BoksErrorBoundary>
    </>
  );
}
