import { deflateSync } from "node:zlib";

/**
 * The fine wave lines behind a book's link card: about 120 thin lines that a
 * few slow sine waves bend, so that where they crowd together a soft fold of
 * light appears, as on a sheet of silk. White on transparency; the card's
 * ground gives them their colour.
 *
 * Drawn once per process (about 30 ms) and kept as a PNG data address; every
 * card then lays the same picture over its own ground, so a card costs
 * nothing extra for it. A change to the drawing here needs a new
 * `bookCardTemplate` (`book-card.tsx`), so the cards' addresses change too.
 */

export const waveSize = { width: 1200, height: 630 } as const;

const lines = 112;
const top = -360;
const bottom = 990;

/**
 * Where line `start` (its height at rest) runs at `x`. Two long waves bend
 * the lines steeply; a fold (a smooth step in `start` along a wavy path from
 * the left middle down towards the book) squeezes them together into one
 * bright crease, the light on a sheet of silk.
 */
function lineAt(x: number, start: number) {
  const path = 300 + 75 * Math.sin(x * 0.005 + 0.5);
  const fold = -70 * Math.tanh((start - path) / 105);
  return (
    start +
    fold +
    150 * Math.sin(x * 0.0047 + start * 0.0016 + 0.3) +
    45 * Math.sin(x * 0.009 - start * 0.0018 + 1.9) +
    30 * Math.sin(x * 0.0021 + start * 0.004 + 4.2)
  );
}

/** How bright the lines are at a point: most towards the upper right, least under the words (bottom left). */
function lightAt(x: number, y: number) {
  const u = x / waveSize.width;
  const v = y / waveSize.height;
  const sweep = 0.22 + 0.78 * Math.min(1, Math.max(0, 0.6 * u + 0.5 * (1 - v)));
  const words = 1 - 0.6 * Math.exp(-(((u - 0.2) / 0.32) ** 2) - (((v - 0.8) / 0.24) ** 2));
  return sweep * words;
}

/** Alpha, one byte a pixel: the lines, anti-aliased, crowding into folds. */
export function waveAlpha(): Uint8Array {
  const { width, height } = waveSize;
  const sum = new Float32Array(width * height);
  const step = 0.5;
  const strength = 0.2;
  for (let line = 0; line < lines; line += 1) {
    const start = top + ((bottom - top) * line) / (lines - 1);
    let previous = lineAt(-step, start);
    for (let x = 0; x < width; x += step) {
      const y = lineAt(x, start);
      const slope = (y - previous) / step;
      previous = y;
      if (y < -1 || y > height) continue;
      // Where neighbouring lines crowd (`spread` below 1) each line shines brighter too: the fold's glow.
      const spread = Math.max(0.2, lineAt(x, start + 1) - y);
      const amount = strength * step * Math.sqrt(1 + slope * slope) * lightAt(x, y) * Math.min(2.1, spread ** -1);
      const column = Math.floor(x);
      const centre = y - 0.5;
      const row = Math.floor(centre);
      const below = centre - row;
      if (row >= 0) sum[row * width + column] += amount * (1 - below);
      if (row + 1 < height) sum[(row + 1) * width + column] += amount * below;
    }
  }
  const alpha = new Uint8Array(width * height);
  for (let index = 0; index < alpha.length; index += 1) {
    // Crowded lines add up, then ease off, so a fold glows without turning solid.
    const value = 1 - Math.exp(-sum[index] * 1.6);
    alpha[index] = Math.round(Math.min(1, value) * 255);
  }
  return alpha;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array) {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array) {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let index = 0; index < 4; index += 1) out[4 + index] = type.charCodeAt(index);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** A white picture with this alpha, as PNG (grey + alpha, 8 bits). */
export function whitePng(alpha: Uint8Array, width: number, height: number) {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, 4, 0, 0, 0], 8);
  const raw = new Uint8Array(height * (1 + width * 2));
  for (let y = 0; y < height; y += 1) {
    const offset = y * (1 + width * 2);
    for (let x = 0; x < width; x += 1) {
      raw[offset + 1 + x * 2] = 255;
      raw[offset + 2 + x * 2] = alpha[y * width + x];
    }
  }
  const signature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const parts = [signature, chunk("IHDR", header), chunk("IDAT", deflateSync(raw, { level: 6 })), chunk("IEND", new Uint8Array())];
  const png = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) {
    png.set(part, at);
    at += part.length;
  }
  return png;
}

let drawn: string | undefined;

/** The wave lines as a PNG data address, drawn on first use. */
export function waveLayer() {
  drawn ??= `data:image/png;base64,${Buffer.from(whitePng(waveAlpha(), waveSize.width, waveSize.height)).toString("base64")}`;
  return drawn;
}
