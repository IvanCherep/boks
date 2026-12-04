# The almanac of the daily letter

The day's holiday and the poet of the day in the letter
(`components/boks/daily/letter.tsx`) come from static files,
`public/almanac/days/<YYYY-MM-DD>.json`, one per date.

- `lib/boks/daily/holidays.ts`: the holidays, written by hand. Fixed dates and moving ones
  (Orthodox Easter, Mother's Day). `ru: true` shows only on the Russian
  interface. Better no holiday than an invented one.
- `poets-by-day.json`: the poet of every calendar day, per interface language,
  with two more names. Made by `choose_poets.py` from Wikidata.
- `public/almanac/photos/<Qid>.webp`: grayscale portraits, 240x300, only
  from Commons files that are public domain, CC0, CC BY or CC BY-SA (the last
  two carry their credit, printed under the poet).
- `build.mts`: writes the per-date files.

```bash
npx tsx --tsconfig tsconfig.json scripts/almanac/build.mts --from 2026-12-01 --to 2027-12-31
```

The files end at `--to`: rebuild before then. A date without a file shows the
letter without the almanac.

## Choosing the poets again

`choose_poets.py <work folder>` reads `entities.json` (Wikidata entities of
poets: labels, descriptions, P569, P570, P18, P27, P1412, ruwiki/enwiki
titles) and `links.json` (sitelink count per Qid, the measure of fame) from
the work folder. The 2026-12-05 harvest took every poet (P106 = Q49757) with
30+ sitelinks, and Russian Empire / USSR / Russia citizens with 8+, through
the Wikidata API (the query service was rate-limited to one query a minute).
The rules are at the top of the script. Wikimedia rate-limits hard: the
script batches licence lookups 50 at a time and honours Retry-After.
