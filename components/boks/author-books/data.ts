"use client";

import { supabase } from "@/lib/boks/supabase-client";
import { bookFrom, type Book, type BookAvailability, type BookSeller } from "@/lib/boks/author-books/model";

/**
 * The cabinet's side of an author's printed books: every call is an RPC of
 * `20261212200000_boks_author_books.sql`, which checks who may edit which
 * page. Nothing is decided here.
 */

export type MyBook = Book & { workIds: string[] };

export type MyBooks = {
  spaceId: string | null;
  status: string | null;
  handle: string | null;
  canAdd: boolean;
  books: MyBook[];
  /** The page's published boks, newest first, to mark which are in a book. */
  boks: { id: string; title: string }[];
  sellers: BookSeller[];
};

export type BookDraft = {
  id?: string;
  slug?: string;
  title: string;
  availability: BookAvailability;
  description: string;
  quote: string;
  quoteCredit: string;
  quoteUrl: string;
  /** One shop link today; the database keeps a list. */
  shopUrl: string | null;
  works: string[];
};

export type CoverUpload = { image: string; width: number; height: number };

function client() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

function myBookFrom(value: unknown): MyBook | null {
  const book = bookFrom(value);
  if (!book) return null;
  const ids = (value as { workIds?: unknown }).workIds;
  return { ...book, workIds: Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : book.works.map((work) => work.id) };
}

export async function loadMyBooks(spaceId: string | null = null): Promise<MyBooks> {
  const result = await client().rpc("get_my_author_books", { p_space_id: spaceId });
  if (result.error) throw result.error;
  const raw = (result.data ?? {}) as Record<string, unknown>;
  const list = (value: unknown) => (Array.isArray(value) ? value : []);
  return {
    spaceId: typeof raw.spaceId === "string" ? raw.spaceId : null,
    status: typeof raw.status === "string" ? raw.status : null,
    handle: typeof raw.handle === "string" ? raw.handle : null,
    canAdd: raw.canAdd === true,
    books: list(raw.books).map(myBookFrom).filter((book): book is MyBook => Boolean(book)),
    boks: list(raw.boks).filter((bok): bok is { id: string; title: string } =>
      Boolean(bok) && typeof (bok as { id?: unknown }).id === "string" && typeof (bok as { title?: unknown }).title === "string"),
    sellers: list(raw.sellers).filter((seller): seller is BookSeller =>
      Boolean(seller) && typeof (seller as { id?: unknown }).id === "string" && Array.isArray((seller as { hosts?: unknown }).hosts)),
  };
}

export async function saveMyBook(spaceId: string | null, draft: BookDraft, cover: CoverUpload | null) {
  const result = await client().rpc("save_my_author_book", {
    p_space_id: spaceId,
    p_book: {
      id: draft.id ?? null,
      slug: draft.slug ?? null,
      title: draft.title,
      availability: draft.availability,
      description: draft.description,
      quote: draft.quote,
      quoteCredit: draft.quoteCredit,
      quoteUrl: draft.quoteUrl,
      offers: draft.shopUrl ? [{ url: draft.shopUrl }] : [],
      works: draft.works,
    },
    p_cover: cover,
  });
  if (result.error) throw result.error;
  const raw = (result.data ?? {}) as { spaceId?: unknown; book?: unknown };
  return { spaceId: typeof raw.spaceId === "string" ? raw.spaceId : spaceId, book: bookFrom(raw.book) };
}

export async function deleteMyBook(bookId: string) {
  const result = await client().rpc("delete_my_author_book", { p_book_id: bookId });
  if (result.error) throw result.error;
}

export async function saveMyBooksOrder(spaceId: string, ids: string[]) {
  const result = await client().rpc("save_my_author_books_order", { p_space_id: spaceId, p_ids: ids });
  if (result.error) throw result.error;
}

/**
 * A picked picture as a cover: at most 1000 x 1600, as JPEG (the link-card
 * renderer reads JPEG, not WebP); base64 for the RPC. Refuses what is not a
 * picture or is too small to print.
 */
export async function prepareCover(file: File): Promise<CoverUpload & { preview: string }> {
  if (!file.type.startsWith("image/")) throw new Error("not-image");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("not-image");
  });
  const { width, height } = bitmap;
  if (width < 200 || height < 200) throw new Error("too-small");
  const ratio = height / width;
  if (ratio < 0.6 || ratio > 2.2) throw new Error("not-book");
  const scale = Math.min(1, 1000 / width, 1600 / height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("not-image");
  // JPEG has no transparency: a transparent PNG goes on white, not black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const encode = (type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  let blob = await encode("image/jpeg", 0.88);
  for (let quality = 0.8; blob && blob.size > 1_400_000 && quality > 0.4; quality -= 0.15) blob = await encode("image/jpeg", quality);
  if (!blob || blob.size > 1_400_000) throw new Error("too-large");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return { image: btoa(binary), width: canvas.width, height: canvas.height, preview: URL.createObjectURL(blob) };
}
