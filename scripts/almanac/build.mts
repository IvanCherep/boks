/**
 * Builds the almanac of the daily letter: `public/almanac/days/<date>.json`
 * for every date from `--from` to `--to` (default: today to the end of next
 * year), from the holidays in `lib/boks/daily/holidays.ts` and the poets chosen per
 * calendar day in `poets-by-day.json` (see `README.md` here for how that file
 * is made from Wikidata).
 *
 *   npx tsx scripts/almanac/build.mts [--from 2026-12-01] [--to 2027-12-31]
 *
 * Holidays move with the year (Easter, the last Sunday of November), so a
 * file is per date, not per calendar day. Run it again before `--to` runs out.
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AlmanacDay, AlmanacPoet, AlmanacSide } from "../../lib/boks/daily/almanac";
import { holidaysOn, type Holiday } from "../../lib/boks/daily/holidays";

type Side = { main: AlmanacPoet | null; also: AlmanacSide["also"] };
type PoetsByDay = Record<string, { ru: Side; en: Side }>;

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const out = join(root, "public", "almanac", "days");

function argument(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index > 0 ? process.argv[index + 1] : undefined;
}

const today = new Date().toISOString().slice(0, 10);
const from = argument("from") ?? today;
const to = argument("to") ?? `${Number(today.slice(0, 4)) + 1}-12-31`;
const poets = JSON.parse(readFileSync(join(here, "poets-by-day.json"), "utf8")) as PoetsByDay;

mkdirSync(out, { recursive: true });
for (const file of readdirSync(out)) if (file.endsWith(".json")) rmSync(join(out, file));

let written = 0;
for (let time = Date.parse(`${from}T00:00:00Z`); time <= Date.parse(`${to}T00:00:00Z`); time += 86_400_000) {
  const date = new Date(time).toISOString().slice(0, 10);
  const holidays = holidaysOn(date);
  const forRu = holidays[0] ?? null;
  const forEn = holidays.find((holiday) => !holiday.ru) ?? null;
  const day = poets[date.slice(5)];
  const side = (language: "ru" | "en", holiday: Holiday | null): AlmanacSide => ({
    holiday: holiday ? { title: holiday.title[language], note: holiday.note[language] } : null,
    poet: day?.[language].main ?? null,
    also: day?.[language].also ?? [],
  });
  const almanac: AlmanacDay = { date, ru: side("ru", forRu), en: side("en", forEn) };
  writeFileSync(join(out, `${date}.json`), `${JSON.stringify(almanac)}\n`);
  written += 1;
}
console.log(`almanac: ${written} days, ${from} to ${to}, in ${out}`);
