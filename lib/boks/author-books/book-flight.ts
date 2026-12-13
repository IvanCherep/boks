import { bookCardTemplate } from "./book-card";
import { bookBox } from "./card-raster";
import { cardType, column, em, stop, stopTop } from "./card-type";
import { bookFilesPath, bookLoopPath, bookLoopUrl } from "./book-curtain";
import type { BookCard } from "./model";

/**
 * A printed book's flight loop (2026-12-13): the designer's motion from the
 * book loop demo (boks-book-loop-demo, "Представление · полёт"). The red full
 * stop after the title becomes the head of the yellow ribbon, which flies
 * behind the book and back; the title's letters leave into the stop, and the
 * card gathers itself again. 16 s, 960 x 504, like the curtain loop.
 *
 * The motion modules run unchanged in the server job (`deploy/book-flight/`),
 * drawn with Skia instead of the demo's browser. The app gives the job what
 * the demo measured in its page: the plate (ground, moire, bound cover), the
 * words without the stop, and where each letter, the stop and the book are.
 * Those come from the card's own layout (`card-type.ts`), so the loop starts
 * and ends on the still card.
 *
 * The motion fits a one-line author and a title of one or two lines ending
 * in the stop. Any other book keeps the curtain loop (`book-curtain.ts`).
 */

/**
 * Bump to make every book's flight again (part of the key); also when
 * `deploy/book-flight/motion/` changes. 2: new loop addresses, since Telegram
 * keeps a video by its address and had taken the first ones as plain files
 * while the page's og:type was "book" (2026-12-14).
 */
export const bookFlightTemplate = "book-flight-2";

export type FlightRow = { y: number; size: number; chars: Array<[number, number]> };
export type FlightGeometry = {
  key: string;
  art: { x: number; y: number; width: number; height: number };
  rows: FlightRow[];
  /** The full stop's centre and radius. */
  x: number;
  y: number;
  r: number;
};

export function bookFlightKey(book: BookCard, name: string | null) {
  let value = 0x811c9dc5;
  for (const char of JSON.stringify([bookFlightTemplate, bookCardTemplate, book.id, book.title, book.cover?.version ?? 0, name])) {
    value ^= char.codePointAt(0)!;
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value.toString(16).padStart(8, "0");
}

const cardHeight = 630;

/** Advance boxes of a row's letters, spaces left out, from `left` at `size` px. */
function letters(row: string, left: number, size: number): Array<[number, number]> {
  const boxes: Array<[number, number]> = [];
  let x = left;
  for (const char of row) {
    const width = em(char) * size;
    if (char.trim() && char !== " ") boxes.push([x, x + width]);
    x += width;
  }
  return boxes;
}

/**
 * Where the card's words, stop and book are (the layout of `book-card.tsx`:
 * the column's bottom 108 px above the card's, the title block under the
 * author's), or null when the motion does not fit the book.
 */
export function bookFlightGeometry(book: BookCard, name: string | null): FlightGeometry | null {
  if (!name) return null;
  const type = cardType(name, book.title);
  if (!type.title.stop || type.title.rows.length > 2 || type.author.rows.length !== 1) return null;
  const { author, title } = type;
  const titleLine = title.leading * title.size;
  const titleBottom = cardHeight - column.bottom - title.after * title.size;
  const titleTop = titleBottom - title.rows.length * titleLine;
  const authorLine = 1.06 * author.size;
  const authorTop = titleTop - author.gap - author.rows.length * authorLine;
  const authorLeft = column.left - 0.015 * author.size;
  const titleLeft = column.left - 0.037 * title.size;
  const rows: FlightRow[] = [
    ...author.rows.map((row, index) => ({ y: authorTop + (index + 0.5) * authorLine, size: author.size, chars: letters(row, authorLeft, author.size) })),
    ...title.rows.map((row, index) => ({ y: titleTop + (index + 0.5) * titleLine, size: title.size, chars: letters(row, titleLeft, title.size) })),
  ];
  const last = title.rows.at(-1)!;
  const lastTop = titleTop + (title.rows.length - 1) * titleLine;
  const r = (stop.size * title.size) / 2;
  const x = titleLeft + em(last) * title.size + stop.gap * title.size + r;
  const y = lastTop + stopTop(title.leading) * title.size + r;
  const box = book.cover?.width && book.cover?.height ? bookBox({ width: book.cover.width, height: book.cover.height }) : null;
  if (!box) return null;
  return { key: bookFlightKey(book, name), art: { x: box.left, y: box.top, width: box.width, height: box.height }, rows, x, y, r };
}

/** `/a/prokhorov/books/nevzroslye/loop.mp4?v=…` for a book whose loop is its flight. */
export function bookFlightLoopPath(handle: string, book: BookCard, name: string | null) {
  return `${bookFilesPath(handle, book.slug)}/loop.mp4?v=${bookFlightKey(book, name)}`;
}

/** Where the job stores a book's flight, in the private store; null without one or for a book it does not fit. */
export function bookFlightUrl(book: BookCard, name: string | null) {
  const base = globalThis.process?.env?.BOKS_LINK_ONLY_BASE_URL?.replace(/\/+$/, "");
  if (!base || !/^[0-9a-f-]{36}$/.test(book.id) || !bookFlightGeometry(book, name)) return null;
  return `${base}/flight/${book.id}-${bookFlightKey(book, name)}.mp4`;
}

/**
 * A book's loops in order of preference, each with the store's address and
 * the page's: its flight when the motion fits it, then its curtain.
 */
export function bookLoopSources(handle: string, book: BookCard, name: string | null) {
  const flight = bookFlightUrl(book, name);
  const curtain = bookLoopUrl(book, name);
  return [
    ...(flight ? [{ url: flight, path: bookFlightLoopPath(handle, book, name) }] : []),
    ...(curtain ? [{ url: curtain, path: bookLoopPath(handle, book, name) }] : []),
  ];
}

/** The page's address of the first loop the job has made, for og:video; a quick internal HEAD each, null when none yet. */
export async function readyBookLoop(handle: string, book: BookCard, name: string | null, timeoutMs = 400) {
  for (const source of bookLoopSources(handle, book, name)) {
    try {
      if ((await fetch(source.url, { method: "HEAD", signal: AbortSignal.timeout(timeoutMs) })).ok) return source.path;
    } catch {
      // the next one, or none
    }
  }
  return null;
}
