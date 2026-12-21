import type { SeriesPiece } from "@/components/boks/series/series-catalogue";
import type { DrawnSection } from "./home-data";

/**
 * Dmitry Vodennikov's birthday on the home page (designer's scene, 2026-12-21):
 * one day, 22 December 2026 by Moscow time wherever the reader is. Pure, so
 * the day and the choice of works are tested apart from the page; it comes and
 * goes by the clock, without a release.
 */
export const birthday = {
  handle: "vodennikov",
  name: "Дмитрий Воденников",
  day: "2026-12-22",
  startsAt: Date.parse("2026-12-22T00:00:00+03:00"),
  endsAt: Date.parse("2026-12-23T00:00:00+03:00"),
} as const;

/** The four works in the scene's order, each cover framed for the scene's cards. */
export const birthdayWorks: readonly { storyId: string; coverFocus: string }[] = [
  { storyId: "bd41a468-73f9-4eb4-9531-b5155add941f", coverFocus: "50% 0%" }, // Полетели утки-гуси, полетели…
  { storyId: "1ebde7ed-c624-49ce-80c7-050bcb76ce19", coverFocus: "50% 80%" }, // Снегурочка
  { storyId: "cb7ed214-f284-43ea-a1a9-1737aff55436", coverFocus: "50% 40%" }, // Так дымно здесь
  { storyId: "fe869366-784b-456b-96c4-c560f4ef3a1e", coverFocus: "50% 14%" }, // Бедный Данечка
];

export function isBirthday(now = Date.now()) {
  return now >= birthday.startsAt && now < birthday.endsAt;
}

/** How long until the day begins or ends; null once it is over. */
export function untilBirthdayChange(now: number) {
  if (now < birthday.startsAt) return birthday.startsAt - now;
  return now < birthday.endsAt ? birthday.endsAt - now : null;
}

/** The author's section and the four works; null when the shelf does not offer every one of them. */
export function selectBirthday(authors: readonly DrawnSection[]): { section: DrawnSection; pieces: SeriesPiece[] } | null {
  const section = authors.find((item) => item.collection.author?.handle.toLowerCase() === birthday.handle);
  if (!section) return null;
  const pieces: SeriesPiece[] = [];
  for (const { storyId, coverFocus } of birthdayWorks) {
    const piece = section.pieces.find((item) => item.storyId === storyId);
    if (!piece) return null;
    // A non-breaking hyphen: «утки-гуси» stays on one line.
    pieces.push({ ...piece, coverFocus, title: piece.title.replace("утки-гуси", "утки\u2011гуси") });
  }
  return { section, pieces };
}
