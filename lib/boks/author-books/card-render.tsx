import { ImageResponse } from "next/og";
import jpeg from "jpeg-js";
import { publicRpc } from "@/lib/boks/author-preview";
import { posterPngToJpeg } from "@/lib/boks/poster-jpeg";
import { asset, loadFonts, remembered } from "@/app/b/[id]/curtain-render";
import { BookCardScene, bookCardSize, bookCardVersion, type CardCover } from "./book-card";
import { coverTone, groundFor, grounds, type Ground } from "./card-ground";
import { waveLayer } from "./card-waves";
import { sizedCover } from "./cover-sizes";
import type { BookCard } from "./model";

/**
 * Renders a printed book's link card (`book-card.tsx`) as a 1200x630 JPEG
 * through the curtain card's renderer: the same fonts, one drawing at a time,
 * kept in memory under a key that changes with anything drawn. The cover
 * comes from the database, never from the request.
 *
 * The cost, measured on a laptop: about 0.1 s for the cover (its 540 px copy,
 * which the shelf has usually made already, read for its colour), 0.15 s to
 * draw, 0.05 s to encode; the wave lines are drawn once per process. A card
 * weighs about 180 KB.
 */

/** Bump with any change to how a card is drawn here (fonts, quality); part of the key. */
const renderTemplate = "render-2";

type LoadedCover = { cover: CardCover; ground: Ground };

/**
 * The cover's 540 px copy (`cover-sizes.ts`), as the renderer reads it: a
 * plain baseline JPEG (it cannot read WebP and trips on some JPEG headers),
 * and the ground its colour gives. A cover that is not a JPEG is left out:
 * the card then shows the title alone, on brown.
 */
async function coverOf(book: BookCard): Promise<LoadedCover | undefined> {
  if (!book.cover) return undefined;
  const answer = await publicRpc<{ bytes?: string; version?: number } | null>("get_boks_book_cover", { p_book_id: book.id }, { timeoutMs: 4000 });
  if (!answer?.bytes) return undefined;
  const stored = new Uint8Array(Buffer.from(answer.bytes, "base64"));
  if (stored[0] !== 0xff || stored[1] !== 0xd8) return undefined;
  const small = sizedCover(`${book.id}:${answer.version ?? book.cover.version}`, stored, "s");
  const decoded = jpeg.decode(small, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 256 });
  // A copy made here is jpeg-js's own baseline; the stored original (a cover narrow already) may not be.
  const plain = small === stored ? jpeg.encode({ data: decoded.data, width: decoded.width, height: decoded.height }, 90).data : small;
  return {
    cover: { url: `data:image/jpeg;base64,${Buffer.from(plain).toString("base64")}`, width: decoded.width, height: decoded.height },
    ground: groundFor(coverTone(decoded.data)),
  };
}

/** Source Serif 4 Italic, for the word in the boks pill. */
let italic: Promise<ArrayBuffer> | undefined;
function loadItalic(request: Request) {
  italic ??= asset("/share/fonts/source-serif-4-italic.ttf", request).catch((error) => {
    italic = undefined;
    throw error;
  });
  return italic;
}

function cardResponse(bytes: Uint8Array<ArrayBuffer>) {
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.byteLength),
      // The address carries the book's version (`?v=`); a removed book stops being drawn at once.
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function bookCardImage(book: BookCard, name: string | null, request: Request) {
  const bytes = await remembered(`book-card:${renderTemplate}:${bookCardVersion(book, name)}`, async () => {
    const [fonts, italicFont, loaded] = await Promise.all([loadFonts(request), loadItalic(request), coverOf(book)]);
    const scene = <BookCardScene title={book.title} byline={name} cover={loaded?.cover} ground={loaded?.ground ?? grounds.brown} waves={waveLayer()} />;
    const rendered = new ImageResponse(scene, { ...bookCardSize, fonts: [...fonts, { name: "CardItalic", data: italicFont, weight: 400, style: "normal" }] });
    return posterPngToJpeg(await rendered.arrayBuffer(), 84);
  });
  return cardResponse(bytes);
}

export function cardUnavailable(error: unknown) {
  console.error("Book card rendering failed", error instanceof Error ? error.message : "Unknown render error");
  return new Response("Image unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
}
