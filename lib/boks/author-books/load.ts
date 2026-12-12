import { bareHandle, publicRpc, type RpcOptions } from "@/lib/boks/author-preview";
import { authorBookFrom, authorBooksFrom, type AuthorBook, type AuthorBooks } from "./model";

/**
 * The book pages read on the server with the publishable key, bounded like
 * every shared page (`author-preview.ts`): null on any failure, so the page
 * says "not found" rather than breaking.
 */

export async function loadAuthorBooks(handle: string, options: RpcOptions = {}): Promise<AuthorBooks | null> {
  const bare = bareHandle(handle);
  if (!bare) return null;
  return authorBooksFrom(await publicRpc("get_boks_author_books", { p_handle: bare }, { timeoutMs: 3000, ...options }));
}

export async function loadAuthorBook(handle: string, slug: string, options: RpcOptions = {}): Promise<AuthorBook | null> {
  const bare = bareHandle(handle);
  const cleanSlug = slug.toLowerCase();
  if (!bare || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(cleanSlug)) return null;
  return authorBookFrom(await publicRpc("get_boks_author_book", { p_handle: bare, p_slug: cleanSlug }, { timeoutMs: 3000, ...options }));
}
