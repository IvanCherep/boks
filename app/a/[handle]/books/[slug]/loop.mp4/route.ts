import { loadAuthorBook } from "@/lib/boks/author-books/load";
import { bookLoopSources } from "@/lib/boks/author-books/book-flight";
import { streamStoredLoop } from "@/lib/boks/curtain-loop";

export const dynamic = "force-dynamic";

/**
 * A printed book's loop, 960x504 MP4, for og:video: its flight
 * (`book-flight.ts`) when the motion fits the book and the job has made it,
 * else its curtain (`book-curtain.ts`). Stored privately under the loop's
 * key; served only while the book is on a public page, so a removed book's
 * loop is never given out. Neither made yet: 404.
 */
export async function GET(request: Request, { params }: { params: Promise<{ handle: string; slug: string }> }) {
  const { handle, slug } = await params;
  const data = await loadAuthorBook(String(handle), String(slug));
  return streamStoredLoop(data ? bookLoopSources(data.handle, data.book, data.name).map((source) => source.url) : [], request);
}
