import type { SeriesCollection, SeriesPiece } from "@/components/boks/series/series-catalogue";

/**
 * What the home page draws, worked out from the Series shelf as it is
 * arranged (`arrangeSeriesShelf`). Pure, so the rules are tested apart from
 * the page: which pieces are premieres, which sections are the classics,
 * which pieces come from the authors a reader follows.
 */

export type DrawnSection = { id: string; pieces: SeriesPiece[]; collection: SeriesCollection };
export type ShelfAuthor = { handle: string; name: string; photo: string | null };

export type HomeSections = {
  /** Living authors' own sections, in the shelf's order. */
  authors: DrawnSection[];
  /** Sections under a group heading (the classics), by group id. */
  groups: Map<string, DrawnSection[]>;
  /** Sections without an author and outside a group: a dated collection such as Halloween. */
  collections: DrawnSection[];
};

/**
 * Splits the arranged shelf. `groupShelfSections` puts a group's authors at
 * the end, the first of them carrying `groupStart`: every section from there
 * on belongs to that group until the next one starts.
 */
export function splitHomeSections(drawn: readonly DrawnSection[], groupIds: ReadonlySet<string> = new Set(["classics"])): HomeSections {
  const authors: DrawnSection[] = [];
  const groups = new Map<string, DrawnSection[]>();
  const collections: DrawnSection[] = [];
  let group: string | null = null;
  for (const section of drawn) {
    if (section.collection.groupStart) group = section.collection.groupStart.id;
    // A group whose poets' own sections did not load stays one titled
    // section (`groupShelfSections`): it is still that group.
    const whole = !group && !section.collection.author && groupIds.has(section.id) ? section.id : null;
    if (group || whole) {
      const key = (group ?? whole)!;
      const list = groups.get(key) ?? [];
      list.push(section);
      groups.set(key, list);
    } else if (section.collection.author) authors.push(section);
    else collections.push(section);
  }
  return { authors, groups, collections };
}

/** Newest first by the day it premiered; the shelf's own order breaks a tie. */
export function byPremiere(pieces: readonly SeriesPiece[]): SeriesPiece[] {
  return pieces
    .map((piece, index) => ({ piece, index }))
    .sort((a, b) => (b.piece.premieredOn || "").localeCompare(a.piece.premieredOn || "") || a.index - b.index)
    .map(({ piece }) => piece);
}

/** The premieres: everything published that is not a classic, newest first. */
export function premieres(pieces: readonly SeriesPiece[], classics: ReadonlySet<string>): SeriesPiece[] {
  return byPremiere(pieces.filter((piece) => !classics.has(piece.storyId) && piece.premieredOn));
}

/** Monday of the week a calendar day falls in, as a day. UTC arithmetic: a clock change cannot move it. */
export function weekStart(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

export type PremiereWeek = { start: string; thisWeek: boolean; pieces: SeriesPiece[] };

/**
 * The premieres page, a group per week that had any; empty weeks are skipped
 * rather than drawn. A day after `today` is not a premiere yet.
 */
export function premiereWeeks(pieces: readonly SeriesPiece[], today: string): PremiereWeek[] {
  const current = weekStart(today);
  const weeks = new Map<string, PremiereWeek>();
  for (const piece of byPremiere(pieces)) {
    if (!piece.premieredOn || piece.premieredOn > today) continue;
    const start = weekStart(piece.premieredOn);
    const week = weeks.get(start) ?? { start, thisWeek: start === current, pieces: [] };
    week.pieces.push(piece);
    weeks.set(start, week);
  }
  return [...weeks.values()];
}

/** A week's heading: "This week", else the actual span of its days ("1–4 декабря", "28 ноября"). */
export function premiereHeading(week: PremiereWeek, locale: string, thisWeek: string, year = new Date().getUTCFullYear()) {
  if (week.thisWeek) return thisWeek;
  const days = week.pieces.map((piece) => piece.premieredOn).sort();
  const first = new Date(`${days[0]}T00:00:00Z`);
  const last = new Date(`${days[days.length - 1]}T00:00:00Z`);
  const format = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC", year: first.getUTCFullYear() === year ? undefined : "numeric" });
  return first.getTime() === last.getTime() ? format.format(first) : format.formatRange(first, last);
}

/** The newest pieces of the authors a reader follows, by @handle; nothing without follows. */
export function followedPieces(authors: readonly DrawnSection[], handles: ReadonlySet<string>, limit = 12): SeriesPiece[] {
  if (handles.size === 0) return [];
  const followed = authors.filter((section) => section.collection.author && handles.has(section.collection.author.handle.toLowerCase()));
  return byPremiere(followed.flatMap((section) => section.pieces)).slice(0, limit);
}

/** A piece's length as a clock, "0:37", "12:05"; nothing when the length is not known. */
export function clockLabel(seconds: number) {
  if (!seconds || seconds < 1) return "";
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** One author per section, with how many pieces the section shows. */
export function sectionAuthors(sections: readonly DrawnSection[]): (ShelfAuthor & { count: number })[] {
  const seen = new Set<string>();
  const list: (ShelfAuthor & { count: number })[] = [];
  for (const section of sections) {
    const author = section.collection.author;
    if (!author || seen.has(author.handle)) continue;
    seen.add(author.handle);
    list.push({ handle: author.handle, name: author.name, photo: author.photo, count: section.pieces.length });
  }
  return list;
}
