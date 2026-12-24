/**
 * The author's own photo, for the author's own screens.
 *
 * The public address (`/a/<handle>/photo`) answers only for an open page, so
 * an author whose page is still closed would see an empty avatar there. The
 * owner already holds the photo itself (`get_my_author_page` returns it as
 * base64 JPEG), so their screens draw it from that: one object URL, made once
 * per photo and shared by every avatar on the page.
 */

let current: { key: string; url: string } | null = null;

/** An address for the owner's photo, or null without one (or outside a browser-like runtime). */
export function ownPhotoUrl(base64: string | null | undefined, version?: number | null): string | null {
  if (!base64 || typeof URL.createObjectURL !== "function") return null;
  const key = `${version ?? 0}:${base64.length}:${base64.slice(-48)}`;
  if (current?.key === key) return current.url;
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    const binary = atob(base64.replace(/\s+/g, ""));
    bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  } catch {
    return null;
  }
  if (current) URL.revokeObjectURL(current.url);
  current = { key, url: URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" })) };
  return current.url;
}
