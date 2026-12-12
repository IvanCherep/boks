import type { Metadata } from "next";
import { headers } from "next/headers";
import { boksOrigin } from "@/app/layout";
import { loadAuthorBooks } from "@/lib/boks/author-books/load";
import { booksPath } from "@/lib/boks/author-books/model";
import { bookCardSize, shelfCardPath } from "@/lib/boks/author-books/book-card";
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";
import { authorNameIn } from "@/lib/i18n/latin-name";
import { BooksGallery } from "@/components/boks/author-books/book-pages";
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
  const title = `${w.books} · ${name} · boks`;
  const description = data.books.map((book) => `«${book.title}»`).join(", ");
  const image = data.books.length ? `${boksOrigin}${shelfCardPath(data.handle, data.books, data.name)}` : null;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "boks", url, title, description, ...(image ? { images: [{ url: image, ...bookCardSize, alt: title, type: "image/jpeg" }] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function AuthorBooksPage({ params }: { params: RouteParams | Promise<RouteParams> }) {
  const handle = await handleFrom(params);
  return <BooksGallery data={await loadAuthorBooks(handle)} handle={handle} />;
}
