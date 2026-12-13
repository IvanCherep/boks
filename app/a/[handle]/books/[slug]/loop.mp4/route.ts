import { loadAuthorBook } from "@/lib/boks/author-books/load";
import { bookLoopUrl } from "@/lib/boks/author-books/book-curtain";
import { streamStoredLoop } from "@/lib/boks/curtain-loop";

export const dynamic = "force-dynamic";

/**
 * A printed book's curtain loop, 960x504 MP4, for og:video
 * (`lib/boks/author-books/book-curtain.ts`). Made by the server job and
 * stored privately under the loop's key; served only while the book is on a
 * public page, so a removed book's loop is never given out. Not made yet: 404.
 */
export async function GET(request: Request, { params }: { params: Promise<{ handle: string; slug: string }> }) {
  const { handle, slug } = await params;
  const data = await loadAuthorBook(String(handle), String(slug));
  const source = data ? bookLoopUrl(data.book, data.name) : null;
  return streamStoredLoop(source ? [source] : [], request);
}
