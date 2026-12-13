/**
 * A printed book's link card, as the designer's preview kit draws it
 * (boks-book-preview-kit v1.1, 2026-12-13), without a browser: a dark ground
 * in a tone taken from the cover (`card-ground.ts`), the kit's moire faded
 * downwards, the boks ribbon, the author and the title in Source Serif 4
 * with the red full stop (`card-type.ts`), and the cover bound as in the
 * gallery. The moire, ribbon and face are prepared once from the kit
 * (`scripts/images/book-card-assets.py`).
 *
 * An author's shelf of books has no drawn card: it previews with a picture
 * made for it (`books_share_card`) or the author page's own.
 */

import { groundGradient, type Ground } from "./card-ground";
import { cardType, column, stop, stopTop } from "./card-type";
import { bookPath, type BookCard } from "./model";

/** Bump to redraw every book card (it is part of the key). */
export const bookCardTemplate = "book-card-3";
export const bookCardSize = { width: 1200, height: 630 } as const;

/** The fixed pictures, served from the release (`public/share/books/`). */
export const bookCardAssets = { moire: "/share/books/moire-1200x630.png", ribbon: "/share/books/ribbon-213x60.png", serif: "/share/fonts/source-serif-4-400.ttf" } as const;

const accent = "#ee4b32";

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

/** Layers over the cover, from the gallery's binding (`binding.css`), back to front. */
const bindingLayers = [
  // The hinge: shadow, foil highlight, recess, highlight, along the spine.
  "linear-gradient(90deg, rgba(0,0,0,.2) 0%, rgba(33,25,24,.06) .45%, rgba(255,255,255,.4) 1.12%, rgba(255,255,255,.07) 1.7%, rgba(18,14,11,.1) 2.6%, rgba(17,14,11,.035) 3.5%, rgba(21,18,14,.21) 4.55%, rgba(7,5,2,.16) 4.9%, rgba(255,255,255,.33) 5.85%, rgba(255,255,255,.07) 6.3%, rgba(255,255,255,0) 7.05%)",
  // Light from above, a little shade at the foot.
  "linear-gradient(180deg, rgba(255,255,255,.2) 0%, rgba(255,255,255,0) 19%, rgba(5,1,0,.012) 55%, rgba(13,8,0,.063) 98%, rgba(16,9,0,.1) 100%)",
  // The turned edges: head light, foot shade, spine and fore-edge.
  "linear-gradient(0deg, rgba(16,10,5,.19) 0%, rgba(16,10,5,0) 1.1%, rgba(255,255,255,0) 99%, rgba(255,255,255,.3) 100%)",
  "linear-gradient(90deg, rgba(16,10,4,.1) 0%, rgba(16,10,4,0) 1.4%, rgba(255,255,255,0) 98.4%, rgba(255,255,255,.13) 99.55%, rgba(28,22,10,.06) 100%)",
];

/** The cover bound as a hardcover (the gallery's `binding.css`): 360 px wide at most, 496 high at most, centred 247 px from the right. */
function Book({ cover }: { cover: CardCover }) {
  const ratio = cover.width / cover.height;
  const width = Math.round(Math.min(360, 496 * ratio));
  const height = Math.round(width / ratio);
  const left = Math.round(1200 - 247 - width / 2);
  const top = Math.round((630 - height) / 2);
  const radius = Math.max(3, Math.round(width * 0.012));
  // The gallery's shadows and edge lights are blurred; blur is what costs the renderer most (0.7 s of 1.4 s on
  // the server's renderer), and on a dark ground they barely show. The same light without blur: a hairline
  // ring, a soft foot shadow as a gradient, one-pixel lights at the head and foot.
  return (
    <>
      <div style={{ position: "absolute", left: left + 2, top: top + height - 4, width: width - 4, height: 18, backgroundImage: "linear-gradient(180deg, rgba(0,0,0,.28), rgba(0,0,0,0))", borderRadius: radius }} />
      <div style={{ position: "absolute", left, top, width, height, display: "flex", borderRadius: radius, background: "#f4f1e7" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori draws this into the image. */}
        <img src={cover.url} alt="" width={width} height={height} style={{ position: "absolute", left: 0, top: 0, width, height, borderRadius: radius }} />
        {bindingLayers.map((layer, index) => (
          <div key={index} style={{ position: "absolute", left: 0, top: 0, width, height, borderRadius: radius, backgroundImage: layer }} />
        ))}
        <div style={{ position: "absolute", left: radius, top: 0, width: width - 2 * radius, height: 2, backgroundImage: "linear-gradient(180deg, rgba(255,255,255,.4), rgba(255,255,255,0))" }} />
        <div style={{ position: "absolute", left: radius, top: height - 2, width: width - 2 * radius, height: 2, backgroundImage: "linear-gradient(0deg, rgba(0,0,0,.2), rgba(0,0,0,0))" }} />
        <div style={{ position: "absolute", left: 0, top: 0, width, height, borderRadius: radius, border: "0.6px solid rgba(57,37,16,.11)" }} />
      </div>
    </>
  );
}

const serif = { fontFamily: "BookSerif", fontWeight: 400, color: "#fff" } as const;

/** The author and the title, set in `card-type.ts`, at the bottom left. */
function Words({ author, title }: { author: string; title: string }) {
  const type = cardType(author, title);
  const last = type.title.rows.length - 1;
  return (
    <div style={{ position: "absolute", left: column.left, bottom: column.bottom, width: column.width, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", flexDirection: "column", marginLeft: -0.015 * type.author.size, marginBottom: type.author.gap }}>
        {type.author.rows.map((row, index) => (
          <div key={index} style={{ ...serif, display: "flex", fontSize: type.author.size, lineHeight: 1.06, whiteSpace: "pre" }}>{row}</div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginLeft: -0.037 * type.title.size, marginBottom: type.title.after * type.title.size }}>
        {type.title.rows.map((row, index) => (
          <div key={index} style={{ ...serif, display: "flex", fontSize: type.title.size, lineHeight: type.title.leading, whiteSpace: "pre" }}>
            <span>{row}</span>
            {index === last && type.title.stop && (
              <div style={{ width: stop.size * type.title.size, height: stop.size * type.title.size, marginLeft: stop.gap * type.title.size, marginTop: stopTop(type.title.leading) * type.title.size, borderRadius: "50%", background: accent }} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** One book: ground, moire, book, ribbon, words. `assets` are data addresses of `bookCardAssets`' pictures. */
export function BookCardScene({ title, byline, cover, ground, assets }: { title: string; byline: string | null; cover?: CardCover; ground: Ground; assets: { moire: string; ribbon: string } }) {
  const { width, height } = bookCardSize;
  return (
    <div style={{ display: "flex", position: "relative", width, height, overflow: "hidden", background: "#111", backgroundImage: groundGradient(ground) }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the kit's moire, white on transparency: its screen blend. */}
      <img src={assets.moire} alt="" width={width} height={height} style={{ position: "absolute", left: 0, top: 0, width, height }} />
      {cover && <Book cover={cover} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- the right end of the boks ribbon. */}
      <img src={assets.ribbon} alt="boks" width={213} height={60} style={{ position: "absolute", left: 0, top: 67, width: 213, height: 60 }} />
      <Words author={byline ?? ""} title={title} />
    </div>
  );
}
