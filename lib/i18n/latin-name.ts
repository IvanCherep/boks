import type { UiLanguage } from "@/lib/i18n/ui-language";

/**
 * An author's name for the English interface.
 *
 * Russian names stay as they are in Russian; in English a reader who cannot
 * read Cyrillic still needs to tell one poet from another. The team may set
 * the spelling an author is known by (`author_spaces.name_latin`, carried by
 * the Series registry as `latin`); every other name is transliterated here,
 * so no author is ever shown in Cyrillic to an English reader. Authors never
 * see or type this: it is a reading aid, not a field of theirs.
 *
 * The transliteration is the everyday English one (Дмитрий -> Dmitry,
 * Щербаков -> Shcherbakov), not a scholarly system: readable first.
 */

const cyrillic = /[А-Яа-яЁё]/;

const letters: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

const vowels = new Set("аеёиоуыэюяъь");

function transliterateWord(word: string) {
  let out = "";
  const lower = word.toLowerCase();
  for (let index = 0; index < word.length; index += 1) {
    const char = word[index];
    const low = lower[index];
    let latin = letters[low];
    if (latin === undefined) {
      out += char;
      continue;
    }
    const previous = index > 0 ? lower[index - 1] : "";
    const atStart = index === 0 || !letters[previous];
    // Е at the start of a word or after a vowel sounds "ye" (Елена -> Yelena, Андреевич -> Andreyevich).
    if (low === "е" && (atStart || vowels.has(previous))) latin = "ye";
    // -ий / -ый at the end of a word, as English spells them: Дмитрий -> Dmitry, Маяковский -> Mayakovsky.
    const endsHere = index + 1 === lower.length - 1 && lower[index + 1] === "й";
    if (low === "й" && index === lower.length - 1 && (previous === "ы" || previous === "и")) latin = "";
    if ((low === "ы" || low === "и") && endsHere) latin = "y";
    // A soft sign before о: Мальо -> Malyo.
    if (low === "ь" && lower[index + 1] === "о") latin = "y";
    const upper = char !== low;
    if (upper && latin) {
      const next = word[index + 1];
      const nextUpper = next !== undefined && next !== next.toLowerCase();
      latin = nextUpper ? latin.toUpperCase() : latin.charAt(0).toUpperCase() + latin.slice(1);
    }
    out += latin;
  }
  return out;
}

/** «Дмитрий Воденников» -> "Dmitriy Vodennikov". Text without Cyrillic comes back unchanged. */
export function transliterate(name: string) {
  if (!cyrillic.test(name)) return name;
  return name.replace(/[А-Яа-яЁё]+/g, transliterateWord);
}

export type LatinNames = ReadonlyMap<string, string>;

/**
 * The name to show: as written in Russian, and in English the team's Latin
 * spelling, else a transliteration. An initial («А. Блок») follows the full
 * name the team set when there is one («A. Blok»).
 */
export function authorNameIn(language: UiLanguage, name: string, latinNames?: LatinNames | null) {
  if (language === "ru" || !cyrillic.test(name)) return name;
  const trimmed = name.trim();
  const chosen = latinNames?.get(trimmed);
  if (chosen) return chosen;
  return transliterate(trimmed);
}

/** The registry's `latin` object, checked: Cyrillic names to Latin ones, nothing else. */
export function readLatinNames(value: unknown): Map<string, string> {
  const names = new Map<string, string>();
  if (!value || typeof value !== "object" || Array.isArray(value)) return names;
  for (const [name, latin] of Object.entries(value as Record<string, unknown>)) {
    if (typeof latin !== "string") continue;
    const clean = latin.trim();
    if (!clean || clean.length > 60 || cyrillic.test(clean)) continue;
    names.set(name.trim(), clean);
  }
  return names;
}
