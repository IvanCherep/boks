/**
 * A printed book's link card, as the designer's preview kit draws it
 * (boks-book-preview-kit v1.1, 2026-12-13), without a browser: a dark ground
 * in a tone taken from the cover (`card-ground.ts`), the kit's moire faded
 * downwards, the cover bound as in the gallery and the boks ribbon, painted
 * straight into pixels (`card-raster.ts`); the author and the title in
 * Source Serif 4 with the red full stop (`card-type.ts`), the one layer the
 * image renderer draws (here). The moire, ribbon and face are prepared once
 * from the kit (`scripts/images/book-card-assets.py`).
 *
 * An author's shelf of books has no drawn card: it previews with a picture
 * made for it (`books_share_card`) or the author page's own.
 */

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

const serif = { fontFamily: "BookSerif", fontWeight: 400, color: "#fff" } as const;

/** The author and the title, set in `card-type.ts`, at the bottom left. */
function Words({ author, title, withStop = true }: { author: string; title: string; withStop?: boolean }) {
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
            {index === last && type.title.stop && withStop && (
              <div style={{ width: stop.size * type.title.size, height: stop.size * type.title.size, marginLeft: stop.gap * type.title.size, marginTop: stopTop(type.title.leading) * type.title.size, borderRadius: "50%", background: accent }} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Width of the words' layer: the column and a margin; the pictures are painted in `card-raster.ts`. */
export const wordsLayerWidth = 760;

/** The words alone, on transparency, for the left of the card; without the red stop for the flight loop, which draws it itself. */
export function CardWords({ title, byline, withStop = true }: { title: string; byline: string | null; withStop?: boolean }) {
  return (
    <div style={{ display: "flex", position: "relative", width: wordsLayerWidth, height: bookCardSize.height }}>
      <Words author={byline ?? ""} title={title} withStop={withStop} />
    </div>
  );
}
