/**
 * The short format (owner, 2026-12-02): a Boks Series lasts up to five
 * minutes, because few people watch anything longer. A poem is read whole; from
 * longer prose the author sends a passage. Five minutes is the default, not a
 * law of the platform: the editors lift it for an author or for one piece on
 * request (`author_spaces.max_minutes`, `bok_workshop.max_minutes`, Studio
 * «Длина работ»), up to the platform's own ceiling of fifteen minutes
 * (`bok_voices.duration_ms`, 20 000 characters).
 *
 * The database checks the same numbers when a piece is sent to the editors
 * (`20261202140000_boks_short_format.sql`, `boks_short_format_gate`).
 */

import { defineMessages, plural } from "@/lib/i18n/messages";
import type { UiLanguage } from "@/lib/i18n/ui-language";

export const defaultMaxMinutes = 5;

/** What Studio offers: the default and the two longer allowances. */
export const lengthChoices = [5, 10, 15] as const;

/** A reading may run this much over the limit: people breathe, pause, start again. */
export const recordingGraceSeconds = 30;

/** The text's length is only an estimate of the reading, so it gets a wider margin. */
export const textGrace = 1.2;

export const minutesOrDefault = (minutes: number | null | undefined) =>
  typeof minutes === "number" && Number.isFinite(minutes) && minutes >= 1 ? Math.min(15, Math.round(minutes)) : defaultMaxMinutes;

/** The longest recording accepted under a limit of `minutes`. */
export const recordingLimitMs = (minutes: number) => (minutes * 60 + recordingGraceSeconds) * 1000;

/** The longest estimated reading (`readingSeconds`) accepted under a limit of `minutes`. */
export const textLimitSeconds = (minutes: number) => Math.round(minutes * 60 * textGrace);

const words = defineMessages(
  {
    minutes: (minutes: number) => `${minutes} ${plural("en", minutes, { one: "minute", other: "minutes" })}`,
    tooLong: (limit: string, what: "text" | "recording") =>
      what === "recording"
        ? `The recording is longer than ${limit}. A boks Series lasts up to ${limit}: read a passage. If you need a longer one, write to the editors.`
        : `The text takes longer than ${limit} to read aloud. A boks Series lasts up to ${limit}: keep the passage you want heard. If you need a longer one, write to the editors.`,
  },
  {
    ru: {
      minutes: (minutes: number) => `${minutes} минут`,
      tooLong: (limit: string, what: "text" | "recording") =>
        what === "recording"
          ? `Запись длиннее ${limit}. Серия boks длится до ${limit}: прочитайте фрагмент. Если нужен выпуск длиннее, напишите редакции.`
          : `Текст длиннее ${limit} чтения. Серия boks длится до ${limit}: оставьте фрагмент, который хочется услышать. Если нужен выпуск длиннее, напишите редакции.`,
    },
  }
);

/** «5 минут», «10 минут», «15 минут»; "5 minutes" in English. Studio's words are Russian, hence the default. */
export const minutesWord = (minutes: number, language: UiLanguage = "ru") => words[language].minutes(minutes);

/** What the author reads when a piece is longer than its limit. */
export function tooLongNote(minutes: number, what: "text" | "recording", language: UiLanguage = "ru") {
  return words[language].tooLong(minutesWord(minutes, language), what);
}
