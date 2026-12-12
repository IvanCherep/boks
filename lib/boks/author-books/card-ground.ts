/**
 * The ground of a book's link card (2026-12-13): a dark tone chosen from the
 * cover's own colour. Pure arithmetic on a handful of sampled pixels, no
 * drawing here: `card-waves.ts` makes the line texture, `book-card.tsx` lays
 * the card out.
 *
 * The rule, from the designer's five cards for Прохоров:
 * - a cool cover (blue, violet) gets a deep shade of its own colour;
 * - a light cover with a lot of red gets deep crimson;
 * - a dark, warm, colourful cover gets the contrast: deep teal;
 * - a cover with almost no colour (or a warm accent on black and white)
 *   gets warm brown, like paper in shadow.
 * Every answer is one of a few tested tones, so no cover can land on a muddy
 * olive or a loud purple.
 */

export type CoverTone = {
  /** The cover's main hue, 0..360, weighted to its most colourful pixels; null for a black-and-white cover. */
  hue: number | null;
  /** Share of the cover that is clearly coloured (chroma above 0.3). */
  colourful: number;
  /** Mean lightness, 0..1. */
  light: number;
};

/** A ground: tested hue and saturation; lightness is the card's. */
export type Ground = { name: GroundName; hue: number; saturation: number };

export type GroundName = "crimson" | "brown" | "forest" | "teal" | "navy" | "indigo" | "plum";

export const grounds: Record<GroundName, Ground> = {
  crimson: { name: "crimson", hue: 347, saturation: 56 },
  brown: { name: "brown", hue: 30, saturation: 38 },
  forest: { name: "forest", hue: 150, saturation: 42 },
  teal: { name: "teal", hue: 170, saturation: 58 },
  navy: { name: "navy", hue: 209, saturation: 58 },
  indigo: { name: "indigo", hue: 260, saturation: 36 },
  plum: { name: "plum", hue: 305, saturation: 30 },
};

/**
 * Reads the cover from its RGBA pixels, every `step`-th pixel (a 540 px
 * cover has 460 000; a few thousand say as much about its colour).
 */
export function coverTone(rgba: Uint8Array, step = 23): CoverTone {
  let count = 0;
  let lightSum = 0;
  let vivid = 0;
  let x = 0;
  let y = 0;
  let weight = 0;
  for (let index = 0; index + 2 < rgba.length; index += 4 * step) {
    const r = rgba[index] / 255;
    const g = rgba[index + 1] / 255;
    const b = rgba[index + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const chroma = max - min;
    count += 1;
    lightSum += (max + min) / 2;
    if (chroma < 0.12) continue;
    if (chroma > 0.3) vivid += 1;
    const sector = max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
    const angle = (sector * Math.PI) / 3;
    const w = chroma * chroma;
    x += Math.cos(angle) * w;
    y += Math.sin(angle) * w;
    weight += w;
  }
  if (!count) return { hue: null, colourful: 0, light: 0.5 };
  const hue = weight < count * 0.0005 ? null : Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
  return { hue, colourful: vivid / count, light: lightSum / count };
}

const warm = (hue: number) => hue < 75 || hue >= 330;

/** The ground for a cover (the rule above). */
export function groundFor(tone: CoverTone): Ground {
  const { hue, colourful, light } = tone;
  if (hue === null) return grounds.brown;
  if (warm(hue)) {
    if (colourful < 0.04) return grounds.brown;
    if (light < 0.5) return grounds.teal;
    return hue < 25 || hue >= 330 ? grounds.crimson : grounds.navy;
  }
  if (hue < 165) return grounds.forest;
  if (hue < 190) return grounds.teal;
  if (hue < 230) return grounds.navy;
  if (hue < 285) return grounds.indigo;
  return grounds.plum;
}

/** `#rrggbb` for a hue, saturation and lightness in percent. */
export function hslHex(hue: number, saturation: number, lightness: number) {
  const s = saturation / 100;
  const l = lightness / 100;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** The colours a card draws with on this ground: darkest at the words, a little lighter behind the book. */
export function groundColours(ground: Ground) {
  const { hue, saturation } = ground;
  return {
    deep: hslHex(hue, saturation, 8),
    base: hslHex(hue, saturation, 10.5),
    lift: hslHex(hue, saturation * 0.92, 14),
  };
}
