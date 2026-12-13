import { bookCardTemplate } from "./book-card";
import { bookPath, type BookCard } from "./model";

/**
 * A printed book's curtain loop (2026-12-13): the boks curtain itself, the
 * same 85 phases and timing as a bok's (`deploy/curtain/`), over the book's
 * own link card. Behind the curtain the card's ground, moire and bound cover;
 * on top its words, moved down clear of the curtain's tieback. The card's
 * own ribbon is left out: the curtain brings the boks ribbon with it.
 *
 * The server job asks the app for the two 960 x 504 layers
 * (`/a/<handle>/books/<slug>/curtain/art.png`, `text.png`) and the key, lays
 * the phases between them and stores `curtain/books/<id>-<key>.mp4`; the
 * book page offers it as og:video once it is there. The still card
 * (`card.jpg`) stays the link's picture.
 */

/** Bump to make every book's loop again (it is part of the key). */
export const bookCurtainTemplate = "book-curtain-1";

/** How far the words move down on the 1200 x 630 card, clear of the tieback. */
export const bookCurtainWordsDrop = 58;

/** Eight hex digits that change with anything the loop shows; names the stored file. */
export function bookCurtainKey(book: BookCard, name: string | null) {
  let value = 0x811c9dc5;
  for (const char of JSON.stringify([bookCurtainTemplate, bookCardTemplate, book.id, book.title, book.cover?.version ?? 0, name])) {
    value ^= char.codePointAt(0)!;
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value.toString(16).padStart(8, "0");
}

/** The app's own address for a book's card files: `/a/<handle>/books/<slug>` (the `/@` address has no files). */
export function bookFilesPath(handle: string, slug: string) {
  return bookPath(handle, slug).replace(/^\/@/, "/a/");
}

/** `/a/prokhorov/books/nevzroslye/loop.mp4?v=…`, for og:video. */
export function bookLoopPath(handle: string, book: BookCard, name: string | null) {
  return `${bookFilesPath(handle, book.slug)}/loop.mp4?v=${bookCurtainKey(book, name)}`;
}

/** Where the job stores a book's loop, in the private store the app reads link-only pieces from; null without one. */
export function bookLoopUrl(book: BookCard, name: string | null) {
  const base = globalThis.process?.env?.BOKS_LINK_ONLY_BASE_URL?.replace(/\/+$/, "");
  if (!base || !/^[0-9a-f-]{36}$/.test(book.id)) return null;
  return `${base}/curtain/books/${book.id}-${bookCurtainKey(book, name)}.mp4`;
}

/** Whether the job has made the book's loop yet: a quick internal HEAD, never a reason to hold a page. */
export async function bookLoopReady(book: BookCard, name: string | null, timeoutMs = 400) {
  const url = bookLoopUrl(book, name);
  if (!url) return false;
  try {
    return (await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(timeoutMs) })).ok;
  } catch {
    return false;
  }
}
