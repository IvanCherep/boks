import { loadAuthorBooks } from "@/lib/boks/author-books/load";
import { cardUnavailable, shelfCardImage } from "@/lib/boks/author-books/card-render";

export const dynamic = "force-dynamic";

/** An author's books shelf as a link card, 1200x630 JPEG (`lib/boks/author-books/book-card.tsx`). */
export async function GET(request: Request, { params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const data = await loadAuthorBooks(String(handle));
  if (!data || data.books.length === 0) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
  try {
    return await shelfCardImage(data.books, "Книги", data.name, request);
  } catch (error) {
    return cardUnavailable(error);
  }
}
