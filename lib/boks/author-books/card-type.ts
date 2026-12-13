import { serifMetrics } from "./card-type-metrics";

/**
 * Sets the author and the title of a book's link card the way the designer's
 * preview kit does (boks-book-preview-kit v1.1 `layout.mjs`, 2026-12-13),
 * without a browser: widths come from a table of the face's own advances
 * (`card-type-metrics.ts`), so a layout is a few hundred additions.
 *
 * - The column is 653 px wide, its bottom 108 px above the card's, its top
 *   no higher than 170 px.
 * - The author: 48 px on one line, down to 36; else two lines down to 31;
 *   else three down to 26; never larger than two thirds of the title.
 * - The title: 94 px on one line, down to 70; then 2 lines to 62, 3 to 48,
 *   4 to 36, 6 to 28, 8 to 23, with lines balanced.
 * - A wrapped title is set tight (0.92) unless a descender and the next
 *   line's accent would touch; the author then stands 0.8 em above it.
 * - One-letter prepositions keep to their word; the red full stop keeps to
 *   the last letter and is left out after the title's own punctuation.
 */

export const column = { left: 61, bottom: 108, width: 653, highest: 170 } as const;

type Glyph = { advance: number; top: number; bottom: number };

let glyphs: Map<number, Glyph> | undefined;

function glyphOf(char: string): Glyph {
  glyphs ??= new Map(
    serifMetrics.glyphs.split(" ").map((entry) => {
      const [code, advance, top, bottom] = entry.split(":");
      const unit = serifMetrics.unitsPerEm;
      return [parseInt(code, 16), { advance: Number(advance) / unit, top: Number(top) / unit, bottom: Number(bottom) / unit }];
    })
  );
  // A character the face lacks is drawn by a fallback: count it as a wide letter.
  return glyphs.get(char.codePointAt(0)!) ?? { advance: 0.6, top: 0.7, bottom: 0 };
}

/** Width in em. */
export function em(text: string) {
  let width = 0;
  for (const char of text) width += glyphOf(char).advance;
  return width;
}

/** How far the ink of `text` rises above and falls below the baseline, in em. */
function ink(text: string) {
  let top = 0;
  let bottom = 0;
  for (const char of text) {
    const glyph = glyphOf(char);
    top = Math.max(top, glyph.top);
    bottom = Math.min(bottom, glyph.bottom);
  }
  return { top, bottom: -bottom };
}

const nbsp = String.fromCharCode(0xa0);

/** Keeps one-letter prepositions and short particles with the next word. */
export function glue(text: string) {
  return text.replace(/(^|\s)([авикосуя]|на|из|по|от|до|со|за|не|во|об|для|a|an|to|of|in|at|on|the|and) (?=\S)/giu, `$1$2${nbsp}`);
}

/** The red full stop: 0.19 em, 0.15 em after the last letter. */
export const stop = { size: 0.19, gap: 0.15, drop: 0.07 } as const;

/** Lines of `text` no wider than `width` em, broken at spaces; `extra` em ride on the last word. */
function wrap(words: string[], width: number, extra: number) {
  const rows: string[] = [];
  let current = "";
  words.forEach((word, index) => {
    const tail = index === words.length - 1 ? extra : 0;
    const candidate = current ? `${current} ${word}` : word;
    if (!current || em(candidate) + tail <= width) current = candidate;
    else {
      rows.push(current);
      current = word;
    }
  });
  if (current) rows.push(current);
  return rows;
}

function widest(rows: string[], extra: number) {
  return Math.max(0, ...rows.map((row, index) => em(row) + (index === rows.length - 1 ? extra : 0)));
}

/**
 * The lines at `size` px, at most `lines` of them and none wider than the
 * column, balanced as a browser's `text-wrap: balance` does: the narrowest
 * measure that needs no more lines than the column itself. Null if it does
 * not fit.
 */
function setAt(words: string[], size: number, lines: number, extra: number) {
  const room = column.width / size;
  const greedy = wrap(words, room, extra);
  if (greedy.length > lines || widest(greedy, extra) > room) return null;
  if (greedy.length === 1) return greedy;
  let low = widest(greedy, extra) / greedy.length;
  let high = room;
  for (let step = 0; step < 12; step += 1) {
    const middle = (low + high) / 2;
    if (wrap(words, middle, extra).length <= greedy.length) high = middle;
    else low = middle;
  }
  return wrap(words, high, extra);
}

/** The largest size from `max` down to each range's floor at which the text fits that many lines. */
function fit(words: string[], max: number, ranges: ReadonlyArray<readonly [number, number]>, extra: number, accept: (size: number, rows: string[]) => boolean) {
  for (const [lines, floor] of ranges) {
    for (let size = max; size >= floor; size -= 1) {
      const rows = setAt(words, size, lines, extra);
      if (rows && accept(size, rows)) return { size, rows };
    }
  }
  return null;
}

export type CardType = {
  author: { size: number; rows: string[]; gap: number };
  title: { size: number; rows: string[]; leading: number; after: number; stop: boolean };
};

const authorRanges = [[1, 36], [2, 31], [3, 26]] as const;
const titleRanges = [[1, 70], [2, 62], [3, 48], [4, 36], [6, 28], [8, 23]] as const;

/** Line spacing of a wrapped title: 0.92, or as much as two lines' ink needs (plus 0.08 em). */
function leadingOf(rows: string[]) {
  let leading = 0.92;
  for (let index = 1; index < rows.length; index += 1) {
    const touch = ink(rows[index - 1]).bottom + ink(rows[index]).top;
    leading = Math.max(leading, Math.ceil(touch * 100 + 8) / 100);
  }
  return leading;
}

/** The card's words, laid out (see above). */
export function cardType(authorText: string, titleText: string): CardType {
  const author = glue(authorText.normalize("NFC").replace(/\s+/g, " ").trim()).split(" ").filter(Boolean);
  const titleClean = glue(titleText.normalize("NFC").replace(/\s+/g, " ").trim());
  const withStop = !/[.!?…:][»”"’)]*$/u.test(titleClean);
  const title = titleClean.split(" ").filter(Boolean);
  const extra = withStop ? stop.gap + stop.size : 0;

  const authorAt = (limit: number) =>
    fit(author, limit, authorRanges.map(([lines, floor]) => [lines, Math.min(floor, limit)] as const), 0, () => true) ?? { size: Math.min(26, limit), rows: wrap(author, column.width / Math.min(26, limit), 0) };

  const heightOf = (byline: { size: number; rows: string[] }, size: number, rows: string[]) => {
    const wrapped = rows.length > 1;
    const leading = wrapped ? leadingOf(rows) : 1.06;
    const after = wrapped ? Math.max(0, (1.06 - leading) / 2) : 0;
    const gap = wrapped ? 0.8 * byline.size : 14;
    return { leading, after, gap, height: byline.rows.length * byline.size * 1.06 + gap + rows.length * size * leading + after * size };
  };

  const titleFor = (byline: { size: number; rows: string[] }) =>
    fit(title, 94, titleRanges, extra, (size, rows) => heightOf(byline, size, rows).height <= 630 - column.bottom - column.highest);

  let byline = authorAt(48);
  let headline = titleFor(byline);
  // Keep the hierarchy: the author no larger than two thirds of the title.
  const cap = Math.max(24, Math.floor((headline?.size ?? 23) * 0.67));
  if (byline.size > cap) {
    byline = authorAt(cap);
    headline = titleFor(byline);
  }
  // Longer than the kit allows: the smallest size, the last line cut after a whole word.
  if (!headline) {
    const rows = wrap(title, column.width / 23, 0).slice(0, 8);
    rows[7] = rows[7] && `${rows[7].replace(/[\s,.;:/—–-]+$/u, "")}…`;
    headline = { size: 23, rows };
  }
  const { leading, after, gap } = heightOf(byline, headline.size, headline.rows);
  return {
    author: { size: byline.size, rows: byline.rows, gap: byline.rows.length ? gap : 0 },
    title: { size: headline.size, rows: headline.rows, leading, after, stop: withStop && headline.rows.at(-1)?.endsWith("…") !== true },
  };
}

/**
 * Where the full stop's top sits below the top of the last title line, in
 * em: the baseline (half the extra leading plus the ascender) less the ball,
 * dropped 0.07 em as the kit's `vertical-align: -.07em` does.
 */
export function stopTop(leading: number) {
  const ascender = serifMetrics.ascender / serifMetrics.unitsPerEm;
  const content = (serifMetrics.ascender - serifMetrics.descender) / serifMetrics.unitsPerEm;
  return (leading - content) / 2 + ascender + stop.drop - stop.size;
}
