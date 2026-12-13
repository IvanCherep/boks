import type { Metadata } from "next";
import { boksOrigin } from "@/app/layout";
import { loadAuthorBook } from "@/lib/boks/author-books/load";
import { bookPath } from "@/lib/boks/author-books/model";
import { bookCardPath, bookCardSize } from "@/lib/boks/author-books/book-card";
import { readyBookLoop } from "@/lib/boks/author-books/book-flight";
import { curtainLoopSize } from "@/lib/boks/curtain";
import { OgVideo } from "@/components/boks/og-video";
import { BooksBrowser } from "@/components/boks/author-books/book-pages";
import "@/app/author-books.css";

/**
 * One printed book, `/@<handle>/books/<slug>`: cover, description, where to
 * buy it and the pieces from it on boks. A direct link opens it whole; its
 * Back leads to the author's gallery.
 */
type RouteParams = { handle: string; slug: string };

async function read(params: RouteParams | Promise<RouteParams>) {
  const resolved = await params;
  let handle = String(resolved?.handle ?? "");
  try {
    handle = decodeURIComponent(handle);
  } catch {
    // Read as it is.
  }
  return { handle: handle.replace(/^@+/, "").toLowerCase(), slug: String(resolved?.slug ?? "").toLowerCase() };
}

export async function generateMetadata({ params }: { params: RouteParams | Promise<RouteParams> }): Promise<Metadata> {
  const { handle, slug } = await read(params);
  const data = await loadAuthorBook(handle, slug);
  if (!data) return { title: "boks", robots: { index: false, follow: true } };
  const { book } = data;
  const url = `${boksOrigin}${bookPath(data.handle, book.slug)}`;
  // Only the author and the title (the user, 2026-12-13): the description waits on the page.
  const title = data.name ? `${data.name} · ${book.title}` : book.title;
  // The link card: the cover bound on a ground of its colour, with the boks ribbon (`book-card.tsx`); its loop is og:video (below).
  const image = `${boksOrigin}${bookCardPath(data.handle, book, data.name)}`;
  return {
    title,
    description: null,
    alternates: { canonical: url },
    openGraph: {
      // "article", as a bok's: with og:type "book" Telegram showed the loop
      // as an attached mp4 file instead of playing it as a silent loop (2026-12-14).
      type: "article", siteName: "boks", url, title,
      images: [{ url: image, ...bookCardSize, alt: title, type: "image/jpeg" }],
    },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default async function AuthorBookPage({ params }: { params: RouteParams | Promise<RouteParams> }) {
  const { handle, slug } = await read(params);
  const data = await loadAuthorBook(handle, slug);
  const owner = data?.handle ?? handle;
  // The loop beside the still card once a server job has made it: the flight
  // (`book-flight.ts`), else the curtain (`book-curtain.ts`); until then the
  // card alone. Internal and quick.
  const ready = data ? await readyBookLoop(data.handle, data.book, data.name) : null;
  const loop = ready ? `${boksOrigin}${ready}` : null;
  return (
    <>
      {loop && <OgVideo url={loop} width={curtainLoopSize.width} height={curtainLoopSize.height} />}
      <BooksBrowser initial={{ kind: "book", path: bookPath(owner, slug), handle: owner, slug, data }} />
    </>
  );
}
