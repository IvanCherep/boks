export const chapters = ["feed", "community", "events", "kids", "account"] as const;
export type Chapter = (typeof chapters)[number];

export function nextChapter(current: Chapter, delta: number) {
  return chapters[Math.max(0, Math.min(chapters.length - 1, chapters.indexOf(current) + delta))];
}

export function swipedChapter(current: Chapter, dx: number, dy: number, width: number) {
  if (Math.abs(dx) < Math.min(74, width * 0.14) || Math.abs(dx) < 1.45 * Math.abs(dy)) return current;
  return nextChapter(current, dx < 0 ? 1 : -1);
}
