import { seriesPieceFor } from "@/components/boks/series/series-catalogue";
import { hiddenSeriesCoverFor } from "@/components/boks/series/live-series";
import { catalogueArtworkVersion, catalogueBokArtwork } from "@/lib/boks/catalogue-artwork";
import { ownCoverPath } from "@/lib/boks/own-cover";

function artworkFor(bokId?: string) {
  if (!bokId) return null;
  const series = seriesPieceFor(bokId);
  // Preserve both the existing image and the reader's centred Series crop.
  // The Series shelf continues to own its separate authored coverFocus.
  if (series) return { cover: series.cover, coverFocus: "50% 50%" };
  const artwork = Object.prototype.hasOwnProperty.call(catalogueBokArtwork, bokId) ? catalogueBokArtwork[bokId] : undefined;
  if (artwork) return { cover: `/covers/${bokId}-${catalogueArtworkVersion}.webp`, ...artwork };
  // A Series the team hid reads as a text, but its picture stays the cover.
  return hiddenSeriesCoverFor(bokId);
}

/**
 * Artwork is resolved by exact bok ID; Series always keeps its existing cover.
 * After the registries, the bok's own picture, uploaded or drawn by its author
 * (`bok_covers`), when the row says it has one.
 */
export function getBokArtwork(bok: { id?: string; title?: string; authorName?: string; coverVersion?: number | null }): string | null {
  return artworkFor(bok.id)?.cover ?? (bok.id ? ownCoverPath(bok.id, bok.coverVersion, "webp") : null);
}

/**
 * Only this cover has motion; thumbnails and posters keep the still artwork.
 * «Мальчик у Христа на ёлке» lost its loop on 2026-12-26: it was made from the
 * previous picture and would have covered the new one.
 */
export function getBokCoverAnimation(bokId: string): string | null {
  return bokId === "7a67ce67-bceb-4e41-8f66-191718345880"
    ? `/covers/${bokId}.mp4`
    : null;
}

export function bokArtworkFocus(bokId: string) {
  return artworkFor(bokId)?.coverFocus ?? "50% 50%";
}

/** The image renderer needs JPEG; only registered, application-owned paths enter it. */
export function getBokPosterArtwork(bokId: string): string | null {
  const cover = artworkFor(bokId)?.cover;
  // Only the application's own covers have a JPEG twin in /share/art. A
  // link-only Series' cover (`/l/<token>/f/cover.webp`, known from the registry
  // since 2026-12-02) has none: the poster then takes the folder's
  // curtain-share.jpg (`curtainCardFor`). Without this its art was a missing
  // `cover.jpg` and every such poster showed an empty window (2026-12-03).
  if (!cover || !/^\/(?:series|covers)\//u.test(cover)) return null;
  return cover.replace(/^\/(?:series|covers)\//u, "/share/art/").replace(/\.webp$/u, ".jpg");
}

/** The image crop is authored per bok; illustrated cover controls stay white. */
export function bokArtworkStyle(bokId: string) {
  const artwork = artworkFor(bokId);
  return {
    "--bok-art-focus": artwork?.coverFocus ?? "50% 50%",
  };
}
