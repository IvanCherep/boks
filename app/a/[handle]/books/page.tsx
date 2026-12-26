import type { Metadata } from "next";
import { headers } from "next/headers";
import { boksOrigin } from "@/app/layout";
import { loadAuthorBooks } from "@/lib/boks/author-books/load";
import { booksPath } from "@/lib/boks/author-books/model";
import { authorShareImage, cardImage } from "@/lib/boks/author-share-image";
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";
import { authorNameIn } from "@/lib/i18n/latin-name";
import { BooksBrowser } from "@/components/boks/author-books/book-pages";
import { OgVideo } from "@/components/boks/og-video";
import { booksWords } from "@/components/boks/author-books/words";
import "@/app/author-books.css";

/**
 * An author's printed books, `/@<handle>/books` (served as `/a/<handle>/books`,
 * `proxy.ts`). Rendered on the server: the page is whole on first paint and
 * a messenger previews it with the first cover.
 */
type RouteParams = { handle: string };

async function handleFrom(params: RouteParams | Promise<RouteParams>) {
  let handle = String((await params)?.handle ?? "");
  try {
    handle = decodeURIComponent(handle);
  } catch {
    // Read as it is.
  }
  return handle.replace(/^@+/, "").toLowerCase();
}

export async function generateMetadata({ params }: { params: RouteParams | Promise<RouteParams> }): Promise<Metadata> {
  const handle = await handleFrom(params);
  const data = await loadAuthorBooks(handle);
  const request = await headers();
  const language = uiLanguageFromRequest(request.get("cookie"), request.get("accept-language") || "ru");
  const w = booksWords[language];
  const url = `${boksOrigin}${booksPath(data?.handle ?? handle)}`;
  if (!data) return { title: "boks", robots: { index: false, follow: true } };
  const name = data.name ? authorNameIn(language, data.name) : `@${data.handle}`;
  // Only who and what (the user, 2026-12-13): the reader opens the shelf for the rest.
  const title = `${name} · ${w.books}`;
  // A picture made for the shelf, else the author page's own (`author-share-image.ts`).
  const { large, ...image } = data.booksShareCard ? cardImage(boksOrigin, data.booksShareCard) : authorShareImage(boksOrigin, data);
  return {
    title,
    description: null,
    alternates: { canonical: url },
    // "article" as on a book page: Telegram plays the shelf's loop silently, like a gif.
    openGraph: { type: "article", siteName: "boks", url, title, images: [{ ...image, alt: title }] },
    twitter: { card: large ? "summary_large_image" : "summary", title, images: [image.url] },
  };
}

export default async function AuthorBooksPage({ params }: { params: RouteParams | Promise<RouteParams> }) {
  const handle = await handleFrom(params);
  const data = await loadAuthorBooks(handle);
  const owner = data?.handle ?? handle;
  // The designer's shelf loop, set by the team; the picture above stays the still.
  const loop = data?.booksShareVideo;
  return (
    <>
      {loop && <OgVideo url={`${boksOrigin}${loop}`} width={960} height={504} />}
      <BooksBrowser initial={{ kind: "shelf", path: booksPath(owner), handle: owner, data }} />
    </>
  );
}
