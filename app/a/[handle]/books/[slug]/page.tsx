import type { Metadata } from "next";
import { boksOrigin } from "@/app/layout";
import { loadAuthorBook } from "@/lib/boks/author-books/load";
import { bookPath } from "@/lib/boks/author-books/model";
import { bookCardPath, bookCardSize } from "@/lib/boks/author-books/book-card";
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
  // The link card: the cover mounted on the boks stage, with the curtain and the word boks (`book-card.tsx`).
  const image = `${boksOrigin}${bookCardPath(data.handle, book, data.name)}`;
  return {
    title,
    description: null,
    alternates: { canonical: url },
    openGraph: {
      type: "book", siteName: "boks", url, title,
      images: [{ url: image, ...bookCardSize, alt: title, type: "image/jpeg" }],
    },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default async function AuthorBookPage({ params }: { params: RouteParams | Promise<RouteParams> }) {
  const { handle, slug } = await read(params);
  const data = await loadAuthorBook(handle, slug);
  const owner = data?.handle ?? handle;
  return <BooksBrowser initial={{ kind: "book", path: bookPath(owner, slug), handle: owner, slug, data }} />;
}
