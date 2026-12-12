import { ImageResponse } from "next/og";
import jpeg from "jpeg-js";
import { publicRpc } from "@/lib/boks/author-preview";
import { posterPngToJpeg } from "@/lib/boks/poster-jpeg";
import { loadFonts, loadOverlay, remembered } from "@/app/b/[id]/curtain-render";
import { BookCardScene, ShelfCardScene, bookCardSize, bookCardVersion, shelfCardVersion, type CardCover } from "./book-card";
import type { BookCard } from "./model";

/**
 * Renders the printed books' link cards (`book-card.tsx`) as 1200x630 JPEG,
 * through the curtain card's renderer: the same fonts and curtain layer, one
 * drawing at a time, kept in memory under a key that changes with anything
 * drawn. Covers come from the database, never from the request.
 */

/**
 * The cover as the image renderer reads it: a plain baseline JPEG, re-encoded
 * here (the renderer cannot read WebP and trips on some JPEG headers). A
 * cover stored as WebP, from before covers were saved as JPEG, is left out:
 * the card then shows the title alone.
 */
async function coverOf(book: BookCard): Promise<CardCover | undefined> {
  if (!book.cover) return undefined;
  const answer = await publicRpc<{ bytes?: string } | null>("get_boks_book_cover", { p_book_id: book.id }, { timeoutMs: 4000 });
  if (!answer?.bytes) return undefined;
  const bytes = Buffer.from(answer.bytes, "base64");
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  const decoded = jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 256 });
  const plain = jpeg.encode({ data: decoded.data, width: decoded.width, height: decoded.height }, 90);
  return { url: `data:image/jpeg;base64,${Buffer.from(plain.data).toString("base64")}`, width: decoded.width, height: decoded.height };
}

function cardResponse(bytes: Uint8Array<ArrayBuffer>) {
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.byteLength),
      // The address carries the books' versions (`?v=`); a removed book stops being drawn at once.
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function draw(scene: React.ReactElement, request: Request) {
  const fonts = await loadFonts(request);
  const rendered = new ImageResponse(scene, { ...bookCardSize, fonts });
  return posterPngToJpeg(await rendered.arrayBuffer(), 86);
}

export async function bookCardImage(book: BookCard, name: string | null, request: Request) {
  const bytes = await remembered(`book-card:${bookCardVersion(book, name)}`, async () => {
    const [cover, overlay] = await Promise.all([coverOf(book), loadOverlay(request)]);
    return draw(<BookCardScene title={book.title} byline={name} cover={cover} overlay={overlay} />, request);
  });
  return cardResponse(bytes);
}

export async function shelfCardImage(books: BookCard[], title: string, name: string | null, request: Request) {
  const bytes = await remembered(`shelf-card:${shelfCardVersion(books, name)}`, async () => {
    const [covers, overlay] = await Promise.all([Promise.all(books.slice(0, 3).map(coverOf)), loadOverlay(request)]);
    return draw(<ShelfCardScene title={title} byline={name} covers={covers.filter((cover): cover is CardCover => Boolean(cover))} overlay={overlay} />, request);
  });
  return cardResponse(bytes);
}

export function cardUnavailable(error: unknown) {
  console.error("Book card rendering failed", error instanceof Error ? error.message : "Unknown render error");
  return new Response("Image unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
}
