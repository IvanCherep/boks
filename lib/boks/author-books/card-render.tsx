import { ImageResponse } from "next/og";
import jpeg from "jpeg-js";
import { PNG } from "pngjs";
import { publicRpc } from "@/lib/boks/author-preview";
import { asset, remembered } from "@/app/b/[id]/curtain-render";
import { CardWords, bookCardAssets, bookCardSize, bookCardVersion, wordsLayerWidth } from "./book-card";
import { groundFor, plainGround, type Ground } from "./card-ground";
import { bookBox, cardHeight, cardWidth, paintBook, paintGround, paintPicture } from "./card-raster";
import { resizePixels } from "./cover-sizes";
import { bookCurtainKey, bookCurtainWordsDrop } from "./book-curtain";
import type { BookCard } from "./model";

/**
 * Renders a printed book's link card (`book-card.tsx`) as a 1200x630 JPEG,
 * one at a time, kept in memory under a key that changes with anything
 * drawn (`remembered`, shared with the curtain card). The cover comes from
 * the database, never from the request.
 *
 * Cheap by design: the ground, moire, book and ribbon are painted straight
 * into pixels (`card-raster.ts`); the image renderer draws only the words,
 * on a transparent 760 x 630 layer; the kit's layout is computed from a table
 * of widths (`card-type.ts`); the moire, ribbon and face are read once per
 * process. Blur, which the renderer does slowest, is not used at all.
 */

/** Bump with any change to how a card is drawn here (layers, quality); part of the key. */
const renderTemplate = "render-5";

type Picture = { data: Uint8Array; width: number; height: number };
type LoadedCover = { pixels: Picture; ground: Ground };

/**
 * The cover, decoded once and scaled straight to its size on the card, and
 * the ground its colour gives; none for a cover that is not a JPEG. (No
 * detour through a stored size: each encode and decode of a JPEG costs more
 * here than the scaling.)
 */
async function coverOf(book: BookCard): Promise<LoadedCover | undefined> {
  if (!book.cover) return undefined;
  const answer = await publicRpc<{ bytes?: string } | null>("get_boks_book_cover", { p_book_id: book.id }, { timeoutMs: 4000 });
  if (!answer?.bytes) return undefined;
  const stored = Buffer.from(answer.bytes, "base64");
  if (stored[0] !== 0xff || stored[1] !== 0xd8) return undefined;
  const decoded = jpeg.decode(stored, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 256 });
  const box = bookBox(decoded);
  const scaled = box.width < decoded.width ? { data: resizePixels(decoded.data, decoded.width, decoded.height, box.width, box.height), width: box.width, height: box.height } : decoded;
  return { pixels: scaled, ground: groundFor(scaled.data, scaled.width, scaled.height) };
}

type Assets = { moire: Uint8Array; ribbon: Picture; serif: ArrayBuffer };
let assets: Promise<Assets> | undefined;

/** The moire's alpha, the ribbon's pixels and the face, read once per process. */
function loadAssets(request: Request) {
  const png = (path: string) => asset(path, request).then((data) => PNG.sync.read(Buffer.from(data)));
  assets ??= Promise.all([png(bookCardAssets.moire), png(bookCardAssets.ribbon), asset(bookCardAssets.serif, request)])
    .then(([moire, ribbon, serif]) => {
      const alpha = new Uint8Array(moire.width * moire.height);
      for (let pixel = 0; pixel < alpha.length; pixel += 1) alpha[pixel] = moire.data[pixel * 4 + 3];
      return { moire: alpha, ribbon: { data: new Uint8Array(ribbon.data), width: ribbon.width, height: ribbon.height }, serif };
    })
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
    const started = performance.now();
    const [fixed, loaded] = await Promise.all([loadAssets(request), coverOf(book)]);
    const read = performance.now();
    const canvas = paintGround(loaded?.ground ?? plainGround, fixed.moire);
    if (loaded) paintBook(canvas, loaded.pixels);
    paintPicture(canvas, fixed.ribbon, 0, 67);
    const painted = performance.now();
    const words = new ImageResponse(<CardWords title={book.title} byline={name} />, {
      width: wordsLayerWidth,
      height: bookCardSize.height,
      fonts: [{ name: "BookSerif", data: fixed.serif, weight: 400, style: "normal" }],
    });
    const layer = PNG.sync.read(Buffer.from(await words.arrayBuffer()));
    paintPicture(canvas, { data: layer.data, width: layer.width, height: layer.height }, 0, 0);
    const written = performance.now();
    const jpegBytes = new Uint8Array(jpeg.encode({ data: canvas, width: bookCardSize.width, height: bookCardSize.height }, 84).data);
    // Drawn once per book version and process: one line, to keep an eye on the cost.
    const ms = (from: number, to: number) => Math.round(to - from);
    console.info(`Book card drawn: ${book.slug} read ${ms(started, read)} paint ${ms(read, painted)} words ${ms(painted, written)} encode ${ms(written, performance.now())} ms`);
    return jpegBytes;
  });
  return cardResponse(bytes);
}

/** The loop's size, as a bok's (`curtainLoopSize`): the card at four fifths. */
const loop = { width: 960, height: 504 } as const;

/** RGBA scaled to the loop's size, colour weighted by alpha so transparent edges stay clean. */
function toLoopSize(rgba: Uint8Array, opaque: boolean) {
  if (opaque) return resizePixels(rgba, cardWidth, cardHeight, loop.width, loop.height);
  const premultiplied = new Uint8Array(rgba.length);
  const alpha = new Uint8Array(rgba.length);
  for (let at = 0; at < rgba.length; at += 4) {
    const a = rgba[at + 3] / 255;
    premultiplied[at] = Math.round(rgba[at] * a);
    premultiplied[at + 1] = Math.round(rgba[at + 1] * a);
    premultiplied[at + 2] = Math.round(rgba[at + 2] * a);
    alpha[at] = rgba[at + 3];
  }
  const colour = resizePixels(premultiplied, cardWidth, cardHeight, loop.width, loop.height);
  const cover = resizePixels(alpha, cardWidth, cardHeight, loop.width, loop.height);
  const out = new Uint8Array(loop.width * loop.height * 4);
  for (let at = 0; at < out.length; at += 4) {
    const a = cover[at];
    out[at + 3] = a;
    if (a === 0) continue;
    out[at] = Math.min(255, Math.round((colour[at] * 255) / a));
    out[at + 1] = Math.min(255, Math.round((colour[at + 1] * 255) / a));
    out[at + 2] = Math.min(255, Math.round((colour[at + 2] * 255) / a));
  }
  return out;
}

function pngOf(rgba: Uint8Array) {
  const png = new PNG({ width: loop.width, height: loop.height });
  png.data = Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength);
  const bytes = PNG.sync.write(png);
  return new Uint8Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
}

/**
 * A 960 x 504 PNG layer of a book's curtain loop (`book-curtain.ts`), for the
 * server job: `art`, the card's ground, moire and bound cover; `text`, its
 * words on transparency, moved down clear of the curtain's tieback. Drawn
 * once per key and process, like the card.
 */
export function bookCurtainLayer(book: BookCard, name: string | null, layer: "art" | "text", request: Request) {
  return remembered(`book-curtain:${layer}:${book.id}:${bookCurtainKey(book, name)}`, async () => {
    if (layer === "art") {
      const [fixed, loaded] = await Promise.all([loadAssets(request), coverOf(book)]);
      const canvas = paintGround(loaded?.ground ?? plainGround, fixed.moire);
      if (loaded) paintBook(canvas, loaded.pixels);
      return pngOf(toLoopSize(canvas, true));
    }
    const fixed = await loadAssets(request);
    const words = new ImageResponse(<CardWords title={book.title} byline={name} />, {
      width: wordsLayerWidth,
      height: bookCardSize.height,
      fonts: [{ name: "BookSerif", data: fixed.serif, weight: 400, style: "normal" }],
    });
    const layerPng = PNG.sync.read(Buffer.from(await words.arrayBuffer()));
    const canvas = new Uint8Array(cardWidth * cardHeight * 4);
    for (let y = 0; y < layerPng.height; y += 1) {
      const row = y + bookCurtainWordsDrop;
      if (row >= cardHeight) break;
      canvas.set(layerPng.data.subarray(y * layerPng.width * 4, (y + 1) * layerPng.width * 4), row * cardWidth * 4);
    }
    return pngOf(toLoopSize(canvas, false));
  });
}

function fullPng(rgba: Uint8Array) {
  const png = new PNG({ width: cardWidth, height: cardHeight });
  png.data = Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength);
  const bytes = PNG.sync.write(png);
  return new Uint8Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
}

/**
 * A 1200 x 630 PNG layer of a book's flight loop (`book-flight.ts`), for the
 * server job: `base`, the card's ground, moire and bound cover; `text`, its
 * words without the red stop, on transparency. Drawn once per key and process.
 */
export function bookFlightLayer(book: BookCard, name: string | null, layer: "base" | "text", key: string, request: Request) {
  return remembered(`book-flight:${layer}:${book.id}:${key}`, async () => {
    const fixed = await loadAssets(request);
    if (layer === "base") {
      const loaded = await coverOf(book);
      const canvas = paintGround(loaded?.ground ?? plainGround, fixed.moire);
      if (loaded) paintBook(canvas, loaded.pixels);
      return fullPng(canvas);
    }
    const words = new ImageResponse(<CardWords title={book.title} byline={name} withStop={false} />, {
      width: wordsLayerWidth,
      height: bookCardSize.height,
      fonts: [{ name: "BookSerif", data: fixed.serif, weight: 400, style: "normal" }],
    });
    const layerPng = PNG.sync.read(Buffer.from(await words.arrayBuffer()));
    const canvas = new Uint8Array(cardWidth * cardHeight * 4);
    for (let y = 0; y < layerPng.height; y += 1) canvas.set(layerPng.data.subarray(y * layerPng.width * 4, (y + 1) * layerPng.width * 4), y * cardWidth * 4);
    return fullPng(canvas);
  });
}

export function cardUnavailable(error: unknown) {
  console.error("Book card rendering failed", error instanceof Error ? error.message : "Unknown render error");
  return new Response("Image unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
}
