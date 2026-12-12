/**
 * Link cards for an author's printed books (2026-12-13), in the house style
 * of the curtain card (`lib/boks/curtain.tsx`): the boks curtain with its
 * yellow bar on the left, a dark stage, the name at the bottom left. On the
 * stage the book stands in a paper mount with a shadow, smaller than the
 * card, so a busy cover does not fill the whole preview. The shelf card
 * stands up to three covers side by side.
 */

export const bookCardTemplate = "book-card-1";
export const bookCardSize = { width: 1200, height: 630 } as const;

const ink = "#f7f6ef";
const ground = "#1c242a";
const mount = "#f3eee3";
const shadow = "0 2px 4px rgba(0,0,0,.35), 0 18px 40px rgba(0,0,0,.55)";
const textShadow = "0 2px 4px rgba(11,8,7,.75)";

import { bookPath, booksPath, type BookCard } from "./model";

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

export function shelfCardVersion(books: BookCard[], name: string | null) {
  return keyOf([books.slice(0, 3).map((book) => [book.id, book.cover?.version ?? 0]), name]);
}

/** `/a/prokhorov/books/veroslov/card.jpg?v=…`: served by the app itself (the `/@` address has no files). */
export function bookCardPath(handle: string, book: BookCard, name: string | null) {
  return `${bookPath(handle, book.slug).replace(/^\/@/, "/a/")}/card.jpg?v=${bookCardVersion(book, name)}`;
}

export function shelfCardPath(handle: string, books: BookCard[], name: string | null) {
  return `${booksPath(handle).replace(/^\/@/, "/a/")}/shelf.jpg?v=${shelfCardVersion(books, name)}`;
}

export type CardCover = { url: string; width: number; height: number };

/** Width of a title in em for the preview serif, as `curtain.tsx` measures it. */
function titleEm(text: string) {
  let em = 0;
  for (const char of text) {
    if (char === " ") em += 0.24;
    else if (/[а-яё]/.test(char)) em += 0.63;
    else if (/[a-z]/.test(char)) em += 0.55;
    else if (/[А-ЯЁA-Z]/.test(char)) em += 0.75;
    else em += 0.6;
  }
  return em - 0.045 * Math.max(0, [...text].length - 1);
}

/** The title's size for a column `room` px wide: one line from 76 down to 50, else two lines at 50, cut with an ellipsis. */
export function bookTitleLayout(title: string, room: number) {
  for (let size = 76; size >= 50; size -= 2) if (titleEm(title) * size <= room) return { size, lines: 1 as const, text: title };
  const size = 50;
  const budget = room * 2 * 0.9;
  if (titleEm(title) * size <= budget) return { size, lines: 2 as const, text: title };
  const units = [...title];
  while (units.length && titleEm(`${units.join("")}…`) * size > budget) units.pop();
  let cut = units.join("");
  const word = cut.slice(0, cut.lastIndexOf(" "));
  if (word.length > cut.length * 0.7) cut = word;
  return { size, lines: 2 as const, text: `${cut.replace(/[\s,.;:/—–-]+$/u, "")}…` };
}

/** A cover in its mount, `height` px tall overall. */
function Mounted({ cover, height, left, top }: { cover: CardCover; height: number; left: number; top: number }) {
  const pad = Math.round(height * 0.028);
  const inner = height - pad * 2;
  const width = Math.round((inner * cover.width) / cover.height);
  return (
    <div style={{ position: "absolute", left, top, display: "flex", padding: pad, background: mount, borderRadius: 3, boxShadow: shadow }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori draws this into the image. */}
      <img src={cover.url} alt="" width={width} height={inner} style={{ width, height: inner }} />
    </div>
  );
}

/** Overall width of a mounted cover `height` px tall. */
export function mountedWidth(cover: { width: number; height: number }, height: number) {
  const pad = Math.round(height * 0.028);
  return Math.round(((height - pad * 2) * cover.width) / cover.height) + pad * 2;
}

/** Back to front: the stage and its art, the shared curtain layer, then the words (as on the curtain card). */
function Stage({ overlay, art, words }: { overlay?: string; art: React.ReactNode; words: React.ReactNode }) {
  const { width, height } = bookCardSize;
  return (
    <div style={{ display: "flex", position: "relative", width, height, overflow: "hidden", background: ground, backgroundImage: "radial-gradient(ellipse 60% 75% at 72% 48%, #34404a 0%, #1c242a 70%)" }}>
      {art}
      {overlay && (
        // eslint-disable-next-line @next/next/no-img-element -- the shared curtain, bar, knob and word.
        <img src={overlay} alt="" width={width} height={height} style={{ position: "absolute", left: 0, top: 0, width, height }} />
      )}
      {words}
    </div>
  );
}

function Words({ title, byline, right }: { title: string; byline: string | null; right: number }) {
  const left = 47;
  const room = right - left;
  const layout = bookTitleLayout(title, room);
  return (
    <>
      <div style={{ position: "absolute", left, bottom: byline ? 92 : 58, width: room, display: "block", fontFamily: "CurtainTitle", fontSize: layout.size, lineHeight: 1, letterSpacing: -0.04 * layout.size, color: ink, textShadow, whiteSpace: layout.lines === 1 ? "nowrap" : "normal", lineClamp: 2, overflow: "hidden" }}>
        {layout.text}
      </div>
      {byline && (
        <div style={{ position: "absolute", left: left + 3, bottom: 48, width: room, display: "block", fontFamily: "CurtainSans", fontSize: 26, lineHeight: 1, color: ink, opacity: 0.9, textShadow, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {byline}
        </div>
      )}
    </>
  );
}

/** One book: the mounted cover on the right, smaller than the card; its title and author at the bottom left. */
export function BookCardScene({ title, byline, cover, overlay }: { title: string; byline: string | null; cover?: CardCover; overlay?: string }) {
  const tall = 440;
  const right = 1200 - 110;
  const width = cover ? Math.min(mountedWidth(cover, tall), 380) : 0;
  const height = cover && width < mountedWidth(cover, tall) ? Math.round((tall * width) / mountedWidth(cover, tall)) : tall;
  const left = right - width;
  return (
    <Stage overlay={overlay}
      art={cover ? <Mounted cover={cover} height={height} left={left} top={Math.round((630 - height) / 2) - 6} /> : null}
      words={<Words title={title} byline={byline} right={cover ? left - 48 : 1120} />} />
  );
}

/** An author's shelf: up to three covers standing side by side, «Книги» and the author's name. */
export function ShelfCardScene({ title, byline, covers, overlay }: { title: string; byline: string | null; covers: CardCover[]; overlay?: string }) {
  const shown = covers.slice(0, 3);
  const gap = 24;
  const right = 1200 - 90;
  const room = 1200 - 90 - 450;
  const ratio = shown.reduce((sum, cover) => sum + cover.width / cover.height, 0);
  const height = shown.length ? Math.min(380, Math.floor((room - gap * (shown.length - 1)) / ratio)) : 0;
  const widths = shown.map((cover) => mountedWidth(cover, height));
  const total = widths.reduce((sum, value) => sum + value, 0) + gap * Math.max(0, shown.length - 1);
  const lefts = widths.map((_, index) => right - total + widths.slice(0, index).reduce((sum, value) => sum + value + gap, 0));
  const top = Math.round((630 - height) / 2) - 6;
  return (
    <Stage overlay={overlay}
      art={<>{shown.map((cover, index) => <Mounted key={index} cover={cover} height={height} left={lefts[index]} top={top} />)}</>}
      words={<Words title={title} byline={byline} right={shown.length ? right - total - 40 : 1120} />} />
  );
}
