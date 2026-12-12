/**
 * A printed book's link card (design 2026-12-13, after the designer's cards
 * for Прохоров): a dark ground in a tone taken from the cover
 * (`card-ground.ts`), fine wave lines over it (`card-waves.ts`), the yellow
 * boks pill at the top left, the author and the title at the bottom left with
 * the red full stop, and the book itself on the right, standing as a
 * hardcover: rounded fore-edge, a hinge line by the spine, a soft shadow.
 *
 * An author's shelf of books has no drawn card: it previews with a picture
 * made for it (`books_share_card`) or the author page's own.
 */

import type { Ground } from "./card-ground";
import { groundColours } from "./card-ground";
import { bookPath, type BookCard } from "./model";

/** Bump to redraw every book card (it is part of the key). */
export const bookCardTemplate = "book-card-2";
export const bookCardSize = { width: 1200, height: 630 } as const;

const ink = "#f7f6ef";
const pillYellow = "#fee43b";
const pillInk = "#1d1c15";
const accent = "#e3462f";

/** Changes whenever anything a card draws changes; part of the card's address. */
function keyOf(parts: unknown[]) {
  let value = 0x811c9dc5;
  for (const char of JSON.stringify([bookCardTemplate, ...parts])) {
    value ^= char.codePointAt(0)!;
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value.toString(16);
}

export function bookCardVersion(book: BookCard, name: string | null) {
  return keyOf([book.id, book.title, book.cover?.version ?? 0, name]);
}

/** `/a/prokhorov/books/veroslov/card.jpg?v=…`: served by the app itself (the `/@` address has no files). */
export function bookCardPath(handle: string, book: BookCard, name: string | null) {
  return `${bookPath(handle, book.slug).replace(/^\/@/, "/a/")}/card.jpg?v=${bookCardVersion(book, name)}`;
}

export type CardCover = { url: string; width: number; height: number };

/** Width of a text in em for the preview serif (as `curtain.tsx` measures it). */
function textEm(text: string) {
  let em = 0;
  for (const char of text) {
    if (char === " ") em += 0.24;
    else if (/[а-яё]/.test(char)) em += 0.56;
    else if (/[a-z]/.test(char)) em += 0.52;
    else if (/[А-ЯЁA-Z]/.test(char)) em += 0.7;
    else em += 0.5;
  }
  return em;
}

/** The red full stop is a ball, 0.19 em, standing on the baseline 0.32 em after the last letter (measured in em like a narrow space and a stop). */
const thin = String.fromCharCode(0x202f);
/** Height of the baseline above the bottom of a title line (line height 1.08), in em of the preview serif. */
const dotLift = 0.16;

/** `text` broken at spaces into lines at most `room` em wide, the full stop counted on each (a longer word keeps a line of its own). */
function wrapped(text: string, room: number) {
  const rows: string[] = [];
  for (const word of text.split(" ").filter(Boolean)) {
    const last = rows.at(-1);
    if (last !== undefined && textEm(`${last} ${word}${thin}.`) <= room) rows[rows.length - 1] = `${last} ${word}`;
    else rows.push(word);
  }
  return rows;
}

const widest = (rows: string[]) => Math.max(0, ...rows.map((row) => textEm(`${row}${thin}.`)));

/**
 * The title's size and lines for a column `room` px wide: one line from 88
 * down to 70; else two lines from 84 down to 56; else two lines at 56, the
 * second cut after a whole word with an ellipsis (`cut`: then no full stop).
 * Lines are broken here, not by the renderer, so that the red full stop can
 * follow the last word.
 */
export function bookTitleLayout(title: string, room: number) {
  const clean = title.replace(/\s+/g, " ").trim();
  for (let size = 88; size >= 70; size -= 2) if (widest([clean]) * size <= room) return { size, rows: [clean], cut: false };
  for (let size = 84; size >= 56; size -= 2) {
    const rows = wrapped(clean, room / size);
    if (rows.length <= 2 && widest(rows) * size <= room) return { size, rows, cut: false };
  }
  const size = 56;
  const [first = "", ...rest] = wrapped(clean, room / size);
  const words = rest.join(" ").split(" ");
  const fits = (text: string) => textEm(`${text}…`) * size <= room;
  while (words.length > 1 && !fits(words.join(" "))) words.pop();
  let second = words.join(" ");
  while (second && !fits(second)) second = second.slice(0, -1);
  return { size, rows: [first, `${second.replace(/[\s,.;:/—–-]+$/u, "")}…`], cut: true };
}

/** The boks pill, as on the designer's cards: from the left edge, the word in italic and the red ball. */
function Pill() {
  return (
    <div style={{ position: "absolute", left: 0, top: 68, width: 212, height: 58, display: "flex", background: pillYellow, borderRadius: "0 29px 29px 0" }}>
      <div style={{ position: "absolute", left: 61, top: 2, display: "flex", fontFamily: "CardItalic", fontSize: 45, lineHeight: 1, letterSpacing: -0.5, color: pillInk }}>boks</div>
      <div style={{ position: "absolute", left: 159, top: 6, width: 46, height: 46, borderRadius: 23, background: accent, border: "1.5px solid #c23a26" }} />
    </div>
  );
}

/** The cover as a hardcover: rounded fore-edge, a hinge line near the spine, light from the left, a shadow. */
function Book({ cover, left, top, width, height }: { cover: CardCover; left: number; top: number; width: number; height: number }) {
  const hinge = Math.max(10, Math.round(width * 0.046));
  return (
    <div style={{ position: "absolute", left, top, width, height, display: "flex", borderRadius: "3px 7px 7px 3px", overflow: "hidden", boxShadow: "0 3px 6px rgba(0,0,0,.35), 0 22px 44px rgba(0,0,0,.5)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori draws this into the image. */}
      <img src={cover.url} alt="" width={width} height={height} style={{ position: "absolute", left: 0, top: 0, width, height, objectFit: "cover" }} />
      {/* The spine's edge and the hinge: a shadow, a bright crease, a shadow. */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 5, height, backgroundImage: "linear-gradient(90deg, rgba(0,0,0,.32), rgba(0,0,0,0))" }} />
      <div style={{ position: "absolute", left: hinge - 3, top: 0, width: 9, height, backgroundImage: "linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(255,255,255,.5) 40%, rgba(0,0,0,.22) 70%, rgba(0,0,0,0) 100%)" }} />
      {/* Light from the upper left, the fore-edge a shade darker. */}
      <div style={{ position: "absolute", left: 0, top: 0, width, height, backgroundImage: "linear-gradient(105deg, rgba(255,255,255,.10) 0%, rgba(255,255,255,0) 35%, rgba(0,0,0,0) 85%, rgba(0,0,0,.14) 100%)" }} />
    </div>
  );
}

/** One book: the ground, the waves, the pill, the words, the book. */
export function BookCardScene({ title, byline, cover, ground, waves }: { title: string; byline: string | null; cover?: CardCover; ground: Ground; waves?: string }) {
  const { width, height } = bookCardSize;
  const colours = groundColours(ground);
  const tall = 494;
  const bookWidth = cover ? Math.min(Math.round((tall * cover.width) / cover.height), 390) : 0;
  const bookHeight = cover ? Math.min(tall, Math.round((bookWidth * cover.height) / cover.width)) : 0;
  const bookLeft = 1128 - bookWidth;
  const left = 62;
  const room = (cover ? bookLeft - 48 : 1128) - left;
  const layout = bookTitleLayout(title, room);
  const dot = Math.round(layout.size * 0.19);
  return (
    <div style={{ display: "flex", position: "relative", width, height, overflow: "hidden", background: colours.base, backgroundImage: `radial-gradient(ellipse 70% 90% at 78% 45%, ${colours.lift} 0%, ${colours.base} 55%, ${colours.deep} 100%)` }}>
      {waves && (
        // eslint-disable-next-line @next/next/no-img-element -- the same wave lines on every card.
        <img src={waves} alt="" width={width} height={height} style={{ position: "absolute", left: 0, top: 0, width, height }} />
      )}
      <Pill />
      <div style={{ position: "absolute", left, bottom: layout.rows.length === 1 ? 108 : 96, width: room, display: "flex", flexDirection: "column", color: ink }}>
        {byline && (
          <div style={{ display: "flex", fontFamily: "CurtainTitle", fontSize: 42, lineHeight: 1.1, letterSpacing: -0.6, marginBottom: layout.rows.length === 1 ? 26 : 18, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {byline}
          </div>
        )}
        {layout.rows.map((row, index) => (
          <div key={index} style={{ display: "flex", fontFamily: "CurtainTitle", fontSize: layout.size, lineHeight: 1.08, letterSpacing: -0.012 * layout.size, whiteSpace: "nowrap" }}>
            <span>{row}</span>
            {index === layout.rows.length - 1 && !layout.cut && (
              <div style={{ width: dot, height: dot, borderRadius: dot / 2, background: accent, marginLeft: Math.round(layout.size * 0.12), alignSelf: "flex-end", marginBottom: Math.round(layout.size * dotLift) }} />
            )}
          </div>
        ))}
      </div>
      {cover && <Book cover={cover} left={bookLeft} top={Math.round((height - bookHeight) / 2)} width={bookWidth} height={bookHeight} />}
    </div>
  );
}
