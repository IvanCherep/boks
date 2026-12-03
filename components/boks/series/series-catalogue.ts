import { poemManifestFor } from "@/components/boks/poetry/poems";
import { isBoksSeriesPiece } from "@/components/boks/cinema/series";
import { isSeriesHidden, liveSeriesPieceFor, registryPieceFor, seriesRegistry } from "@/components/boks/series/live-series";
import { plural } from "@/lib/i18n/messages";
import type { UiLanguage } from "@/lib/i18n/ui-language";

/**
 * boks series: the pieces made in the new format, gathered in one place.
 *
 * A series piece still lives in the ordinary feed - it is a boks like any
 * other, and the feed may offer it to anyone. Only part of the catalogue will
 * ever be produced this way, so the series tab is where a reader who wants
 * *these* finds them, rather than waiting for the ranker to deal one.
 *
 * Which boks are Series, their cards, the sections above the shelf and their
 * order all come from the Series registry (`docs/series-registry.md`): the
 * build's snapshot first, the live answer as soon as it arrives
 * (`live-series.ts`). Nothing here lists a piece. What a piece is opened in is
 * still asked of the two formats - `poemManifestFor` for verse,
 * `isBoksSeriesPiece` for the cinema.
 */

export type SeriesFormat = "cinema" | "poem";

/**
 * The language a piece is read in: any tag, `"it"` and `"sr"` included. The
 * shelf's filter offers whatever languages the pieces on it carry, so a new
 * language needs no change outside its pieces (`lib/i18n/content-languages.ts`
 * names it).
 */
export type SeriesLanguage = string;

export type SeriesPiece = {
  /** The boks id - the same id the feed, likes and comments use. */
  storyId: string;
  format: SeriesFormat;
  language: SeriesLanguage;
  title: string;
  author: string;
  /** A downsized frame of the piece's own art, `public/series/<name>.webp`. */
  cover: string;
  /** Where the subject of the cover sits, as CSS `object-position`. */
  coverFocus: string;
  /** Dark wordmark for a bright upper image; otherwise the cover uses light ink. */
  /** Length of the recording, from its alignment or manifest. Tested. */
  durationSeconds: number;
  /** Pictures the piece moves through. Tested against the format's registry. */
  scenes: number;
  /** Places where the story stops and asks the reader to do something. */
  moments: number;
  /** The day it opened to readers, `YYYY-MM-DD`. Newest leads the shelf. */
  premieredOn: string;
};

/**
 * Every piece on the shelf now, as the registry orders them: newest premiere
 * first, and pieces that opened on the same day in the order the team gave
 * them (`series.shelf_rank`).
 */
export function seriesPieces(): SeriesPiece[] {
  return [...seriesRegistry().pieces.values()];
}

export function seriesPieceFor(storyId: string | null | undefined): SeriesPiece | null {
  if (!storyId || isSeriesHidden(storyId)) return null;
  return registryPieceFor(storyId) ?? liveSeriesPieceFor(storyId);
}

/**
 * Every piece the shelf may draw: the registry's, then any from the authors'
 * sections it does not know yet (`live-series.ts`), each once; none the team hid.
 */
export function shelfRegistry(
  live: readonly { pieces: readonly SeriesPiece[] }[],
  registry: { pieces: ReadonlyMap<string, SeriesPiece & { manifest?: string | null }>; hidden: ReadonlySet<string> }
): SeriesPiece[] {
  const seen = new Set<string>();
  const all: SeriesPiece[] = [];
  const add = (piece: SeriesPiece) => {
    if (seen.has(piece.storyId) || registry.hidden.has(piece.storyId)) return;
    seen.add(piece.storyId);
    all.push(piece);
  };
  // Cinema opens only where its code (narration and scenes) exists.
  registry.pieces.forEach((piece) => { if (piece.format === "poem" || isBoksSeriesPiece(piece.storyId)) add(piece); });
  live.forEach((section) => section.pieces.forEach(add));
  return all;
}

/** The format a boks is opened in, from the registries that actually open it. */
export function seriesFormatOf(storyId: string): SeriesFormat | null {
  if (poemManifestFor(storyId)) return "poem";
  if (isBoksSeriesPiece(storyId)) return "cinema";
  return null;
}

/**
 * A seasonal collection: a few pieces meant to be heard together, in a set
 * order, shown first on the shelf for a while and then gone.
 *
 * Its name and line live in `series-view.tsx`'s message table under `id`, so
 * they come in every interface language. While it is up, its pieces appear in
 * it and nowhere else on the shelf; the visible order - collection first - is
 * also the order Series next walks.
 */
/**
 * A row of pieces drawn above the rest of the shelf, in its own order.
 *
 * Two kinds: a seasonal one, up between two days of the reader's calendar
 * (Halloween), and a poet's own section, up from the day it opened with no
 * end (Алексей Прохоров). Its name is in `collectionMessages` in
 * `series-view.tsx`, under its `id`.
 */
export type SeriesCollection = {
  /**
   * A section in code (`halloween`, `prokhorov`, `malyo-subbotina`), or an
   * author's own section from the database, `author-<handle>` (`live-series.ts`).
   */
  id: string;
  /** The section's name when it has no entry in `collectionMessages`: an author's own section. */
  title?: string;
  /** In the order they are meant to be heard. */
  storyIds: readonly string[];
  /** First day shown, and the first day it is no longer shown, `YYYY-MM-DD`, in the reader's own calendar. No `until`: it stays. */
  from: string;
  until?: string;
  /**
   * The poet a section belongs to: their photo beside the section's name, and
   * a tap on either opens their author page (@handle). The photo is the
   * author's, so it is held in link-only storage like the poems
   * (`docs/link-only-pieces.md`), not in this public repository.
   */
  author?: { handle: string; name: string; photo: string | null };
  /** An author's own section: `tokenPrint` of each of its link-only folders, which the author cannot change. */
  prints?: readonly string[];
  /** Set by `groupShelfSections` on the first author section of a group (Классики): the heading drawn above it. */
  groupStart?: { id: string; title?: string };
};

/** An author's own sections (`live-series.ts`) as shelf sections, above the ones in code. */
export function liveCollections(
  sections: readonly { id: string; handle: string; name: string; photo: string | null; pieces: readonly { storyId: string; token?: string }[] }[],
  inCode: readonly SeriesCollection[] = seriesCollections()
): SeriesCollection[] {
  const codeHandles = new Set(inCode.flatMap((collection) => (collection.author ? [collection.author.handle.toLowerCase()] : [])));
  return sections
    .filter((section) => !codeHandles.has(section.handle.toLowerCase()))
    .map((section) => ({
      id: section.id,
      title: section.name,
      storyIds: section.pieces.map((piece) => piece.storyId),
      from: "2000-01-01",
      author: { handle: section.handle, name: section.name, photo: section.photo },
      prints: section.pieces.flatMap((piece) => (piece.token ? [tokenPrint(piece.token)] : [])),
    }));
}

/**
 * Sections in code that belong to an author (`author.handle`) also take that
 * author's Series published later from their page (`live-series.ts`), after
 * the ones the code lists. Without this a poet whose section is in code
 * (Алексей Прохоров) publishes a new Series and it never reaches their
 * section: `liveCollections` drops the live section with the same handle.
 */
export function withLivePieces(
  inCode: readonly SeriesCollection[],
  sections: readonly { handle: string; pieces: readonly { storyId: string }[] }[]
): SeriesCollection[] {
  const byHandle = new Map(sections.map((section) => [section.handle.toLowerCase(), section]));
  return inCode.map((collection) => {
    const section = collection.author ? byHandle.get(collection.author.handle.toLowerCase()) : undefined;
    if (!section) return collection;
    const listed = new Set(collection.storyIds);
    const added = section.pieces.map((piece) => piece.storyId).filter((id) => !listed.has(id));
    return added.length ? { ...collection, storyIds: [...collection.storyIds, ...added] } : collection;
  });
}

/**
 * The sections made by hand (`series_shelf_sections` with their own pieces):
 * a season's collection, or a poet's section in a set order. An author's own
 * section from their page is not here; it comes with the authors' sections.
 */
export function seriesCollections(): SeriesCollection[] {
  return seriesRegistry().sections
    .filter((section) => section.storyIds)
    .map((section) => ({
      id: section.id,
      ...(section.title ? { title: section.title } : {}),
      storyIds: section.storyIds!,
      from: section.from,
      ...(section.until ? { until: section.until } : {}),
      ...(section.author ? { author: section.author } : {}),
    }));
}

/** The reader's own calendar day, `YYYY-MM-DD`. Halloween is local. */
export function localDay(today: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
}

/** The collections up today, in the order they are declared. */
export function activeCollections(
  today: Date,
  collections: readonly SeriesCollection[] = seriesCollections()
): SeriesCollection[] {
  const day = localDay(today);
  return collections.filter((collection) => collection.from <= day && (!collection.until || day < collection.until));
}

/**
 * The sections in the order the team set for the shelf (Studio -> All
 * Series), hand-made or an author's own (`author-<handle>`, following their
 * current @handle). An author not placed goes to the bottom of the authors,
 * after the last placed section, in the order they published (2026-11-23: a
 * new author used to open the shelf); hand-made sections nobody placed come
 * after them.
 */
export function seriesShelfOrder(): string[] {
  return seriesRegistry().sections
    .filter((section) => section.position != null)
    .sort((a, b) => a.position! - b.position!)
    .map((section) => section.id);
}

/**
 * FNV-1a, 32 bits, as 8 hex digits: a fingerprint of a link-only folder. The
 * repository is public and the folders of unpublished pieces are not, so the
 * shelf order names an author's section by these instead of by its links.
 */
export function tokenPrint(token: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < token.length; i++) hash = Math.imul(hash ^ token.charCodeAt(i), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, "0");
}

/**
 * Folder fingerprints that once placed an author's section whatever their
 * @handle. The registry ties a section to the author's page instead, so
 * nothing is placed by fingerprint any more; kept for the shape of
 * `shelfSections`.
 */
export const seriesShelfPrints: Readonly<Record<string, readonly string[]>> = {};

/** The shelf's sections: live ones (`liveCollections`) and today's in code, in `seriesShelfOrder`. */
export function shelfSections(
  live: readonly SeriesCollection[],
  inCode: readonly SeriesCollection[],
  order: readonly string[] = seriesShelfOrder(),
  prints: Readonly<Record<string, readonly string[]>> = seriesShelfPrints
): SeriesCollection[] {
  const rank = (collection: SeriesCollection) => {
    const byPrint = order.findIndex((id) => collection.prints?.some((print) => prints[id]?.includes(print)));
    return byPrint >= 0 ? byPrint : order.indexOf(collection.id);
  };
  const listed = [...live, ...inCode].filter((collection) => rank(collection) >= 0).sort((a, b) => rank(a) - rank(b));
  // The database answers newest first; the newest unlisted author goes last.
  const newcomers = live.filter((collection) => rank(collection) < 0).reverse();
  return [...listed, ...newcomers, ...inCode.filter((collection) => rank(collection) < 0)];
}

/**
 * A group of authors (2026-12-03, «Классики»): a section made by hand, with a
 * title, whose pieces all belong to authors' own sections. It is not drawn as
 * a section: those authors' sections leave their places and stand at the end
 * of the shelf, in the order of the group's pieces, under the group's heading
 * (`groupStart` on the first). Without the authors' sections (they did not
 * load) the group stays an ordinary section with all its pieces.
 */
export function groupShelfSections(sections: readonly SeriesCollection[]): SeriesCollection[] {
  const authors = sections.filter((section) => section.author && section.storyIds.length > 0);
  const groups = sections.filter((section) => !section.author && section.title && section.storyIds.length > 0
    && section.storyIds.every((id) => authors.some((author) => author.storyIds.includes(id))));
  if (groups.length === 0) return [...sections];
  const taken = new Set<SeriesCollection>(groups);
  const tail: SeriesCollection[] = [];
  for (const group of groups) {
    const members = authors
      .filter((author) => !taken.has(author) && author.storyIds.every((id) => group.storyIds.includes(id)))
      .sort((a, b) => Math.min(...a.storyIds.map((id) => group.storyIds.indexOf(id))) - Math.min(...b.storyIds.map((id) => group.storyIds.indexOf(id))));
    members.forEach((member, index) => {
      taken.add(member);
      tail.push(index === 0 ? { ...member, groupStart: { id: group.id, ...(group.title ? { title: group.title } : {}) } } : member);
    });
  }
  return [...sections.filter((section) => !taken.has(section)), ...tail];
}

/** The first collection up today, if any. */
export function activeCollection(
  today: Date,
  collections: readonly SeriesCollection[] = seriesCollections()
): SeriesCollection | null {
  return activeCollections(today, collections)[0] ?? null;
}

/**
 * The shelf as drawn: the collections, the piece that leads, the rest.
 *
 * A collection keeps its own order whatever has been heard, and only shows
 * what is published and in the reader's languages. Fewer than two of its
 * pieces left is not a collection, and they go back to the ordinary shelf.
 * A piece is drawn once, in the first collection that holds it.
 * `order` is everything in the order it appears.
 */
export function arrangeSeriesShelf(
  shelf: readonly SeriesPiece[],
  collections: SeriesCollection | readonly SeriesCollection[] | null,
  /**
   * A section opened by its own address (`/series/<id>`): drawn first, and
   * from `focus.shelf` - every language - so a link the poet shares shows his
   * poems to a reader whose shelf is set to another language.
   */
  focus: { id: SeriesCollection["id"]; shelf: readonly SeriesPiece[] } | null = null
) {
  const given: readonly SeriesCollection[] = collections == null ? [] : "storyIds" in collections ? [collections] : collections;
  const focused = focus ? (given.find((collection) => collection.id === focus.id) ?? seriesCollections().find((collection) => collection.id === focus.id)) : undefined;
  const list = focused ? [focused, ...given.filter((collection) => collection !== focused)] : given;
  const byId = new Map(shelf.map((piece) => [piece.storyId, piece]));
  const focusById = new Map((focus?.shelf ?? []).map((piece) => [piece.storyId, piece]));
  const inside = new Set<string>();
  const drawn: { id: SeriesCollection["id"]; pieces: SeriesPiece[]; collection: SeriesCollection }[] = [];
  for (const collection of list) {
    const source = collection === focused ? focusById : byId;
    const gathered = collection.storyIds.flatMap((storyId) => (inside.has(storyId) ? [] : source.get(storyId) ?? []));
    // An author's own section (from the database) stands with one piece too:
    // the poet published it, and it belongs under his name at the top.
    if (gathered.length < (collection.title ? 1 : 2)) continue;
    for (const piece of gathered) inside.add(piece.storyId);
    drawn.push({ id: collection.id, pieces: gathered, collection });
  }
  const [lead = null, ...rest] = shelf.filter((piece) => !inside.has(piece.storyId));
  return {
    collections: drawn,
    /** The first collection drawn, if any. */
    collection: drawn[0] ?? null,
    lead,
    rest,
    order: [...drawn.flatMap((collection) => collection.pieces), ...(lead ? [lead] : []), ...rest],
  };
}

/** `/series`, or one section of it at `/series/<id>`. */
export function isSeriesPath(pathname: string) {
  return /^\/series(\/[a-z0-9-]+)?\/?$/.test(pathname);
}

/** How many days a piece is a premiere for. */
export const premiereDays = 14;

export function isPremiere(piece: SeriesPiece, today: Date) {
  const opened = Date.parse(`${piece.premieredOn}T00:00:00Z`);
  return today.getTime() - opened < premiereDays * 86_400_000;
}

/**
 * The shelf, in the order it is shown.
 *
 * The shelf opens in the interface language (`initialSeriesFilter`): a
 * Russian device sees the Russian pieces, any other the English ones. The
 * reader widens or narrows it with the shelf's own language filter
 * (`languages`); an empty filter is "all", never "none". The
 * newest first, and a piece already heard drops behind the ones not yet heard
 * - the shelf is for what to listen to next.
 */
export function orderSeries(
  pieces: readonly SeriesPiece[],
  languages: readonly string[],
  heard: ReadonlySet<string>
): SeriesPiece[] {
  const accepted = new Set(languages);
  const reads = (piece: SeriesPiece) => accepted.size === 0 || accepted.has(piece.language);
  const sorted = [...pieces].sort((a, b) => {
    const heardOrder = Number(heard.has(a.storyId)) - Number(heard.has(b.storyId));
    if (heardOrder) return heardOrder;
    if (a.premieredOn !== b.premieredOn) return a.premieredOn < b.premieredOn ? 1 : -1;
    return 0;
  });
  return sorted.filter(reads);
}

/** The languages on the shelf, most pieces first, with how many each has. */
export function seriesLanguages(pieces: readonly SeriesPiece[]): { language: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const piece of pieces) counts.set(piece.language, (counts.get(piece.language) ?? 0) + 1);
  return [...counts]
    .map(([language, count]) => ({ language, count }))
    .sort((a, b) => b.count - a.count || a.language.localeCompare(b.language));
}

/**
 * A filter that names only languages the shelf no longer has would hide
 * everything; one that names every language it has is no filter. Both become
 * "all".
 */
export function effectiveSeriesFilter(filter: readonly string[], available: readonly string[]): string[] {
  const kept = filter.filter((language) => available.includes(language));
  return kept.length === 0 || kept.length === available.length ? [] : kept;
}

const seriesFilterKey = "boks-series-languages";

/**
 * The shelf's filter is a view preference, kept on this device. Null when the
 * reader has never chosen; an empty list is a choice too - all languages.
 */
export function storedSeriesFilter(): string[] | null {
  try {
    const raw = window.localStorage.getItem(seriesFilterKey);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : null;
  } catch {
    return null;
  }
}

/**
 * What the shelf shows before the reader has chosen: the interface language -
 * Russian on a Russian device, English on every other. A stored choice,
 * including "all languages", always wins.
 */
export function initialSeriesFilter(stored: readonly string[] | null, interfaceLanguage: string): string[] {
  if (stored) return [...stored];
  return [interfaceLanguage === "ru" ? "ru" : "en"];
}

export function rememberSeriesFilter(languages: readonly string[]) {
  try {
    window.localStorage.setItem(seriesFilterKey, JSON.stringify(languages));
  } catch {
    // Private mode: the filter still holds for this visit.
  }
}

/** The same published, language-filtered order drives the shelf and its Next. */
export function publishedSeriesShelf(
  catalogue: ReadonlyMap<string, { title: string; authorName: string }> | null,
  readerLanguages: readonly string[],
  heard: ReadonlySet<string>,
  registry: readonly SeriesPiece[] = seriesPieces(),
): SeriesPiece[] {
  if (!catalogue) return [];
  const published = registry.filter((piece) => catalogue.has(piece.storyId)).map((piece) => {
    const row = catalogue.get(piece.storyId)!;
    return { ...piece, title: row.title || piece.title, author: row.authorName || piece.author };
  });
  return orderSeries(published, readerLanguages, heard);
}

/** "2 min", "49 sec": a piece under a minute says so rather than rounding up. */
export function seriesDurationLabel(seconds: number, language: UiLanguage = "en") {
  const ru = language === "ru";
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} ${ru ? "сек" : "sec"}`;
  return `${Math.round(seconds / 60)} ${ru ? "мин" : "min"}`;
}

/**
 * What a piece is made of, in the words on its card: "Voice · 6 scenes ·
 * 2 interactive moments". Only what differs between pieces - every piece on
 * the shelf has a voice and pictures, so moments are named only where there
 * are some.
 */
export function seriesFeatures(piece: SeriesPiece, language: UiLanguage = "en"): string[] {
  if (language === "ru") {
    const scenes = plural("ru", piece.scenes, { one: "сцена", few: "сцены", many: "сцен", other: "сцены" });
    const features = ["Голос", `${piece.scenes} ${scenes}`];
    if (piece.moments > 0) {
      const moments = plural("ru", piece.moments, {
        one: "интерактивный момент",
        few: "интерактивных момента",
        many: "интерактивных моментов",
        other: "интерактивных момента",
      });
      features.push(`${piece.moments} ${moments}`);
    }
    return features;
  }
  const features = ["Voice", `${piece.scenes} ${piece.scenes === 1 ? "scene" : "scenes"}`];
  if (piece.moments > 0) {
    features.push(`${piece.moments} interactive ${piece.moments === 1 ? "moment" : "moments"}`);
  }
  return features;
}

/** A short "А. П. Чехов" style byline does not fit every name; initials do. */
export function shortAuthor(author: string) {
  const parts = author.trim().split(/\s+/);
  if (parts.length < 2) return author;
  const last = parts[parts.length - 1];
  const initials = parts
    .slice(0, -1)
    .map((part) => `${part[0]}.`)
    .join(" ");
  return `${initials} ${last}`;
}

