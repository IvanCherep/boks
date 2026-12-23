import type { CardDesign } from "./designs";
import { printMetrics } from "./print-type-metrics";

/**
 * Sets an author's name, role and address on a визитка (the designer's
 * `typesetter`, Boks-Author-Card v152), without a browser: widths come from a
 * table of the faces' own advances, so the server prints the card whole and
 * nothing moves when the fonts arrive. The link picture uses the same layout.
 *
 * All sizes are cqi: percent of the card's width. The card is 100 x 57.
 */

export const cardRatio = 0.57;
/** Height kept for the role under the name. */
const roleSpace = 5.4;
/** An address smaller than this cannot be read on a phone: it is left off the picture (copying the link stays). */
const smallestAddress = 3.02;

type Face = keyof typeof printMetrics;
const tables = new Map<Face, Map<number, number>>();

function advance(face: Face, char: string) {
  let table = tables.get(face);
  if (!table) {
    table = new Map(printMetrics[face].split(" ").map((entry) => {
      const [code, width] = entry.split(":");
      return [parseInt(code, 16), Number(width) / 1000];
    }));
    tables.set(face, table);
  }
  // A character the face lacks is drawn by a fallback: count it as a wide letter.
  return table.get(char.codePointAt(0)!) ?? 0.7;
}

/** Width in em, with letter spacing. */
export function printWidth(text: string, face: Face, tracking = 0) {
  const chars = Array.from(text);
  return chars.reduce((sum, char) => sum + advance(face, char), 0) + tracking * Math.max(0, chars.length - 1);
}

const nameWidth = (text: string) => printWidth(text, "display", -0.03);
const lightWidth = (text: string) => printWidth(text, "italic", -0.018) * 0.8;

function letters(token: string): string[] {
  return typeof Intl.Segmenter === "function" ? Array.from(new Intl.Segmenter().segment(token), (part) => part.segment) : Array.from(token);
}

/** Splits one word too long for the line, into even parts, after a hyphen when it can. */
function slices(token: string, max: number): string[] {
  if (nameWidth(token) <= max) return [token];
  const rest = letters(token);
  const rows: string[] = [];
  while (rest.length > 1 && nameWidth(rest.join("")) > max) {
    const total = nameWidth(rest.join(""));
    const count = Math.ceil(total / max);
    const target = total / count;
    const lower = total - (count - 1) * max;
    let best = 1;
    let cost = Infinity;
    let part = "";
    for (let index = 0; index < rest.length - 1; index += 1) {
      part += rest[index];
      const width = nameWidth(part);
      if (width > max) break;
      const bonus = /[-‐_]$/.test(part) ? 0.36 : 0;
      const value = Math.abs(width - target) / target - bonus + Math.max(0, lower - width) * 1.8;
      if (value < cost) {
        cost = value;
        best = index + 1;
      }
    }
    rows.push(rest.splice(0, best).join(""));
  }
  if (rest.length) rows.push(rest.join(""));
  return rows;
}

function setName(design: CardDesign, name: string, height: number): { lines: string[]; size: number } {
  const [, area, , maxSize] = design.block;
  const words = name.split(" ");
  let lines = [name];
  let best = Infinity;
  for (let at = 1; at < words.length; at += 1) {
    const first = words.slice(0, at).join(" ");
    const second = words.slice(at).join(" ");
    const width = Math.max(design.italic ? lightWidth(first) : nameWidth(first), nameWidth(`${second}.`));
    if (width < best) {
      best = width;
      lines = [first, second];
    }
  }
  const space = area * 0.973;
  const fit = (rows: string[]) =>
    Math.min(maxSize, space / Math.max(...rows.map((row, index) =>
      index === 0 && rows.length === 2 && design.italic ? lightWidth(row) : nameWidth(row + (index === rows.length - 1 ? "." : "")))));
  if (design.wide && fit([name]) >= 5.55) return { lines: [name], size: fit([name]) };
  let size = fit(lines);
  // Whole names whenever possible: three lines break at a space, then at a hyphen; letters are split last.
  if (size < 5.7) {
    const offer = (rows: string[]) => {
      const offered = Math.min(6.3, height / (rows.length * 1.01), fit(rows));
      if (offered > size * 1.07) {
        size = offered;
        lines = rows;
      }
    };
    if (words.length === 3) offer(words);
    if (size < 5.7 && words.length <= 3) {
      for (const [index, word] of words.entries()) {
        const parts = word.match(/[^-‐]+[-‐]?/gu) ?? [];
        if (parts.length > 1 && parts.join("") === word) offer([...words.slice(0, index), ...parts, ...words.slice(index + 1)]);
      }
    }
    if (size < 4.4 || words.length > 3) {
      for (const split of [false, true]) {
        for (let step = 0; step < 40; step += 1) {
          const wanted = 6 - 0.1 * step;
          if (wanted <= size * 1.07) break;
          const limit = space / wanted - 0.28;
          const rows: string[] = [];
          for (const word of words) {
            if (rows.length && nameWidth(`${rows[rows.length - 1]} ${word}`) <= limit) rows[rows.length - 1] += ` ${word}`;
            else if (split) rows.push(...slices(word, limit));
            else rows.push(word);
          }
          if (rows.length * wanted * 1.01 <= height) offer(rows);
        }
        if (size >= 4.05) break;
      }
    }
  }
  return { lines, size };
}

export type PrintLayout = {
  lines: string[];
  /** The name's size. */
  size: number;
  /** The first line is light italic, at 0.8 of the size. */
  italic: boolean;
  left: number;
  width: number;
  /** The middle of the name and role, from the top. */
  centre: number;
  align: "left" | "center";
  role: { size: number; gap: number; italic: boolean; ink: string; tracking: number };
  address: { text: string; size: number; left: number; width: number; centre: number; ink: string } | null;
};

const round = (value: number) => Math.round(value * 1000) / 1000;

export function printLayout(design: CardDesign, person: { name: string; address: string }): PrintLayout {
  const name = person.name.trim().replace(/\s+/g, " ");
  const [left, area, base] = design.block;
  const [top, end] = [design.bounds[0] * cardRatio, design.bounds[1] * cardRatio];
  const addressSize = design.url ? (design.url[1] * 0.977) / printWidth(person.address, "italic") : 0;
  const largest = design.id === "classic" ? 3.06 : 3.35;
  const printed = design.url && addressSize >= smallestAddress ? Math.min(largest, addressSize) : 0;
  const linkHeight = printed * 1.12;
  const gap = printed ? 2.4 : 0;
  const space = end - top - roleSpace - linkHeight - gap;
  const title = setName(design, name, space);
  const italic = Boolean(design.italic && title.lines.length === 2);
  const leading = title.lines.length * 1.01 - (italic ? 0.2 : 0);
  const size = Math.min(title.size, space / leading);
  const height = size * leading + roleSpace;
  const target = (printed ? base : design.solo ?? base) * cardRatio;
  const centre = Math.max(top + height / 2, Math.min(target, end - linkHeight - gap - height / 2));
  return {
    lines: title.lines,
    size: round(size),
    italic,
    left,
    width: area,
    centre: round(centre),
    align: design.center ? "center" : "left",
    role: {
      size: design.role?.size ?? 3.23,
      gap: design.role?.gap ?? 1.7,
      italic: design.role?.italic ?? false,
      ink: design.role?.ink ?? design.ink,
      tracking: design.role?.tracking ?? 0,
    },
    address: printed && design.url
      ? {
          text: person.address,
          size: round(printed),
          left: design.url[0],
          width: design.url[1],
          centre: round(Math.max(centre + height / 2 + gap + linkHeight / 2, design.url[2] * cardRatio)),
          ink: design.addressInk ?? design.role?.ink ?? design.ink,
        }
      : null,
  };
}
