import type { UiLanguage } from "@/lib/i18n/ui-language";
import { plural } from "@/lib/i18n/messages";

/**
 * The almanac part of the daily letter: the day's holiday and a poet born or
 * died on this day. Static files, one per date, built by
 * `scripts/almanac/build.mts` into `public/almanac/days/<YYYY-MM-DD>.json`
 * from hand-written holidays and Wikidata (dates in the Gregorian calendar,
 * as Russian anniversaries are kept). A date without a file has no almanac.
 */
export type AlmanacPoet = {
  /** Wikidata id. */
  id: string;
  name: string;
  /** "русский поэт, дипломат" (Wikidata's description in this language). */
  about: string | null;
  event: "birth" | "death";
  /** Year of the event. */
  year: number;
  born: number | null;
  died: number | null;
  /** A grayscale portrait in `public/almanac/photos/`, and its credit when the licence asks for one. */
  photo: string | null;
  credit: string | null;
  /** The poet's page on boks, if there is one. */
  handle: string | null;
};

export type AlmanacHoliday = { title: string; note: string };

export type AlmanacSide = {
  holiday: AlmanacHoliday | null;
  poet: AlmanacPoet | null;
  /** Others of the day, by name, for one line under the poet. */
  also: { name: string; event: "birth" | "death"; year: number }[];
};

export type AlmanacDay = { date: string } & Record<"ru" | "en", AlmanacSide>;

export const almanacDatePattern = /^\d{4}-\d{2}-\d{2}$/;

export function almanacPath(date: string) {
  return `/almanac/days/${date}.json`;
}

/** The almanac of a date in the interface language; null when the date has none. */
export async function loadAlmanac(date: string, language: UiLanguage, fetcher: typeof fetch = fetch): Promise<AlmanacSide | null> {
  if (!almanacDatePattern.test(date)) return null;
  const response = await fetcher(almanacPath(date));
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`almanac ${response.status}`);
  const day = await response.json() as AlmanacDay;
  const side = day[language === "ru" ? "ru" : "en"];
  return side && (side.holiday || side.poet) ? side : null;
}

/** "1803–1873", "1940–1996", "род. 1937" for the living. */
export function lifeYears(poet: Pick<AlmanacPoet, "born" | "died">, language: UiLanguage) {
  if (poet.born && poet.died) return `${poet.born}–${poet.died}`;
  if (poet.born) return language === "ru" ? `род. ${poet.born}` : `b. ${poet.born}`;
  if (poet.died) return language === "ru" ? `ум. ${poet.died}` : `d. ${poet.died}`;
  return "";
}

/** A round anniversary: every 25 years, and every 5 below 100. */
export function isRoundAnniversary(years: number) {
  if (years <= 0) return false;
  return years % 25 === 0 || (years < 100 && years % 5 === 0);
}

/** "223 года со дня рождения", "50 years since his death" - gender-free in both languages. */
export function anniversary(poet: Pick<AlmanacPoet, "event" | "year">, onYear: number, language: UiLanguage) {
  const years = onYear - poet.year;
  if (years <= 0) return null;
  if (language === "ru") {
    const word = plural("ru", years, { one: "год", few: "года", many: "лет", other: "лет" });
    return `${years} ${word} ${poet.event === "birth" ? "со дня рождения" : "со дня смерти"}`;
  }
  const word = years === 1 ? "year" : "years";
  return poet.event === "birth" ? `born ${years} ${word} ago` : `died ${years} ${word} ago`;
}

/** The headline verb: "Родился" reads wrong for a woman, so Russian says "День рождения" / "День памяти". */
export function eventHeading(event: AlmanacPoet["event"], language: UiLanguage) {
  if (language === "ru") return event === "birth" ? "День рождения" : "День памяти";
  return event === "birth" ? "Born on this day" : "Died on this day";
}
