import { loadAuthorBook } from "@/lib/boks/author-books/load";
import { bookCardImage, cardUnavailable } from "@/lib/boks/author-books/card-render";

export const dynamic = "force-dynamic";

/** A printed book's link card, 1200x630 JPEG (`lib/boks/author-books/book-card.tsx`). */
export async function GET(request: Request, { params }: { params: Promise<{ handle: string; slug: string }> }) {
  const { handle, slug } = await params;
  const data = await loadAuthorBook(String(handle), String(slug));
  if (!data) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
  try {
    return await bookCardImage(data.book, data.name, request);
  } catch (error) {
    return cardUnavailable(error);
  }
}
