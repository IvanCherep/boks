import { linkOnlyContentType } from "./link-only";

/**
 * Ten minutes fresh, then served from the browser's copy while it asks again
 * in the background. Asking again costs a 304 with no body: the browser's
 * validators reach the store, and its "not modified" comes back as it is.
 */
export const linkOnlyCacheControl = "public, max-age=600, stale-while-revalidate=86400";

/** The request headers worth passing to the store: a range and the browser's validators. */
export function upstreamHeaders(request: Request) {
  const headers = new Headers();
  for (const name of ["Range", "If-None-Match", "If-Modified-Since"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

/** The answer's headers, from the store's answer for `file`. */
export function answerHeaders(file: string, upstream: Response) {
  const headers = new Headers({
    "Content-Type": linkOnlyContentType(file),
    "Cache-Control": linkOnlyCacheControl,
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  });
  // A link preview card is meant to be fetched by every messenger; nothing
  // else in a folder is.
  if (!/-share\.(jpg|gif|webp|mp4)$/.test(file)) headers.set("X-Robots-Tag", "noindex, nofollow");
  for (const name of ["Content-Length", "Content-Range", "ETag", "Last-Modified"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}
