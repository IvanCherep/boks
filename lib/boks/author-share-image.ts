import { authorPortraitFor } from "@/components/boks/author-portraits";

/**
 * The picture an author's page previews with in a messenger, in this order:
 * the page's own card (set in Studio, kept through a rename), a portrait card
 * registered in code (design v48), the photo set in the cabinet, else boks.
 * Shared by the author page and the author's books shelf, which previews
 * with the page's picture unless it has one made for it.
 */
export type ShareImage = { url: string; width: number; height: number; type?: string; large: boolean };

export function authorShareImage(
  origin: string,
  author: { handle: string; photoVersion: number | null; shareCard: string | null }
): ShareImage {
  const card = author.shareCard ?? authorPortraitFor(author.handle)?.share ?? null;
  if (card) return cardImage(origin, card);
  if (author.photoVersion) return { url: `${origin}/a/${author.handle}/photo?v=${author.photoVersion}`, width: 640, height: 640, type: "image/jpeg", large: false };
  return { url: `${origin}/og-default.jpg`, width: 1200, height: 630, large: true };
}

/** A 1200x630 card at an application path. */
export function cardImage(origin: string, path: string): ShareImage {
  const type = path.endsWith(".webp") ? "image/webp" : path.endsWith(".gif") ? "image/gif" : "image/jpeg";
  return { url: `${origin}${path}`, width: 1200, height: 630, type, large: true };
}
