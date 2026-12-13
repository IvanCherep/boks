// Next's own copy of the renderer (@vercel/og 0.11): `next/og` here is vinext's shim over @vercel/og 0.8,
// which draws this card in 1.4 s against 0.12 s. Only the book cards use it; the curtain keeps the shim.
import { ImageResponse } from "next/dist/compiled/@vercel/og/index.node.js";
import jpeg from "jpeg-js";
import { publicRpc } from "@/lib/boks/author-preview";
import { posterPngToJpeg } from "@/lib/boks/poster-jpeg";
import { asset, remembered } from "@/app/b/[id]/curtain-render";
import { BookCardScene, bookCardAssets, bookCardSize, bookCardVersion, type CardCover } from "./book-card";
import { groundFor, plainGround, type Ground } from "./card-ground";
import { sizedCover } from "./cover-sizes";
import type { BookCard } from "./model";

/**
 * Renders a printed book's link card (`book-card.tsx`) as a 1200x630 JPEG
 * through the curtain card's renderer: the same fonts, one drawing at a time,
 * kept in memory under a key that changes with anything drawn. The cover
 * comes from the database, never from the request.
 *
 * No browser: the kit's layout is computed from a table of widths
 * (`card-type.ts`), the moire, ribbon and face are files prepared once, read
 * once per process. The cover is its 540 px copy (`cover-sizes.ts`), which
 * the shelf has usually made already. Measured on a local production build:
 * 0.04-0.14 s for the cover, 0.12 s to draw, 0.05 s to encode; about 120 KB.
 */

/** Bump with any change to how a card is drawn here (fonts, quality); part of the key. */
const renderTemplate = "render-3";

type LoadedCover = { cover: CardCover; ground: Ground };

/**
 * The cover's 540 px copy (`cover-sizes.ts`), as the renderer reads it: a
 * plain baseline JPEG (it cannot read WebP and trips on some JPEG headers),
 * and the ground its colour gives. A cover that is not a JPEG is left out:
 * the card then shows the words alone, on bronze.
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
    ground: groundFor(decoded.data, decoded.width, decoded.height),
  };
}

type Assets = { moire: string; ribbon: string; serif: ArrayBuffer };
let assets: Promise<Assets> | undefined;

/** The card's fixed pictures (as data addresses) and face, read once per process. */
function loadAssets(request: Request) {
  const png = (path: string) => asset(path, request).then((data) => `data:image/png;base64,${Buffer.from(data).toString("base64")}`);
  assets ??= Promise.all([png(bookCardAssets.moire), png(bookCardAssets.ribbon), asset(bookCardAssets.serif, request)])
    .then(([moire, ribbon, serif]) => ({ moire, ribbon, serif }))
    .catch((error) => {
      assets = undefined;
      throw error;
    });
  return assets;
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
    const [fixed, loaded] = await Promise.all([loadAssets(request), coverOf(book)]);
    const scene = <BookCardScene title={book.title} byline={name} cover={loaded?.cover} ground={loaded?.ground ?? plainGround} assets={fixed} />;
    const rendered = new ImageResponse(scene, { ...bookCardSize, fonts: [{ name: "BookSerif", data: fixed.serif, weight: 400, style: "normal" }] });
    return posterPngToJpeg(await rendered.arrayBuffer(), 84);
  });
  return cardResponse(bytes);
}

export function cardUnavailable(error: unknown) {
  console.error("Book card rendering failed", error instanceof Error ? error.message : "Unknown render error");
  return new Response("Image unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
}
