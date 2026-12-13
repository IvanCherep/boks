import { hslHex, type Ground } from "./card-ground";
import { resizePixels } from "./cover-sizes";

/**
 * Paints the pictures of a book's link card straight into pixels: the
 * ground, the moire, the bound cover, the ribbon. The image renderer is
 * left only the words (`book-card.tsx`), on a transparent layer laid over
 * last. Each layer is the kit's CSS done by hand: the radial ground, the
 * moire's `screen` blend, the binding's gradients (`binding.css`), so a card
 * costs some 1.6 million additions instead of a vector rasteriser filling
 * 1200 x 630 several times over.
 */

export const cardWidth = 1200;
export const cardHeight = 630;

/** RGBA, straight alpha, 1200 x 630. */
export type Canvas = Uint8Array;

type Stop = readonly [at: number, r: number, g: number, b: number, a: number];

const hex = (value: string) => [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16)) as [number, number, number];

/** A CSS gradient's colour at `t` (0..1 along it), interpolated with premultiplied alpha, as browsers do. */
export function gradientAt(stops: readonly Stop[], t: number): [number, number, number, number] {
  if (t <= stops[0][0]) return [stops[0][1], stops[0][2], stops[0][3], stops[0][4]];
  for (let index = 1; index < stops.length; index += 1) {
    const [b, br, bg, bb, ba] = stops[index];
    if (t <= b) {
      const [a, ar, ag, ab, aa] = stops[index - 1];
      const f = b === a ? 1 : (t - a) / (b - a);
      const alpha = aa + (ba - aa) * f;
      if (alpha <= 0) return [0, 0, 0, 0];
      const mix = (x: number, y: number) => (x * aa + (y * ba - x * aa) * f) / alpha;
      return [mix(ar, br), mix(ag, bg), mix(ab, bb), alpha];
    }
  }
  const last = stops[stops.length - 1];
  return [last[1], last[2], last[3], last[4]];
}

/** Lays colour `c` (straight alpha `a`, 0..1) over the opaque pixel at `index`. */
function over(canvas: Canvas, index: number, r: number, g: number, b: number, a: number) {
  if (a <= 0) return;
  canvas[index] = canvas[index] + (r - canvas[index]) * a;
  canvas[index + 1] = canvas[index + 1] + (g - canvas[index + 1]) * a;
  canvas[index + 2] = canvas[index + 2] + (b - canvas[index + 2]) * a;
}

/**
 * The kit's ground: `radial-gradient(ellipse 45% 84% at 80% 48%, lift,
 * 12% at 72%, 9% at 130%)`, then the moire (white at its alpha: `screen`).
 */
export function paintGround(ground: Ground, moire: Uint8Array): Canvas {
  const { tone, saturation, lift } = ground;
  const stops: Stop[] = [
    [0, ...hex(hslHex(tone, saturation, lift)), 1],
    [0.72, ...hex(hslHex(tone, saturation, 12)), 1],
    [1.3, ...hex(hslHex(tone, saturation, 9)), 1],
  ];
  // The gradient's colour for every tenth of a percent of its radius: a table, not a sum per pixel.
  const steps = 1400;
  const table = new Float32Array(steps * 3);
  for (let step = 0; step < steps; step += 1) {
    const [r, g, b] = gradientAt(stops, step / 1000);
    table.set([r, g, b], step * 3);
  }
  const canvas = new Uint8Array(cardWidth * cardHeight * 4);
  const cx = 0.8 * cardWidth;
  const cy = 0.48 * cardHeight;
  const rx = 0.45 * cardWidth;
  const ry = 0.84 * cardHeight;
  for (let y = 0; y < cardHeight; y += 1) {
    const dy = (y + 0.5 - cy) / ry;
    for (let x = 0; x < cardWidth; x += 1) {
      const dx = (x + 0.5 - cx) / rx;
      const t = Math.min(steps - 1, Math.round(Math.sqrt(dx * dx + dy * dy) * 1000)) * 3;
      const pixel = y * cardWidth + x;
      const a = moire[pixel] / 255;
      const index = pixel * 4;
      canvas[index] = table[t] + (255 - table[t]) * a;
      canvas[index + 1] = table[t + 1] + (255 - table[t + 1]) * a;
      canvas[index + 2] = table[t + 2] + (255 - table[t + 2]) * a;
      canvas[index + 3] = 255;
    }
  }
  return canvas;
}

const c = (r: number, g: number, b: number, a: number, at: number): Stop => [at, r, g, b, a];

/**
 * The binding's layers (`binding.css`), back to front. In CSS the first of
 * several backgrounds lies on top, and `::after` over `::before`: so the light
 * from above, then the hinge, then the spine and fore-edge, then head and foot.
 * Each runs across the cover (x) or down it (y); stops in fractions.
 */
const binding: Array<{ along: "x" | "y"; stops: Stop[] }> = [
  { along: "y", stops: [c(255, 255, 255, 0.2, 0), c(255, 255, 255, 0, 0.19), c(5, 1, 0, 0.012, 0.55), c(13, 8, 0, 0.063, 0.98), c(16, 9, 0, 0.1, 1)] },
  { along: "x", stops: [c(0, 0, 0, 0.2, 0), c(33, 25, 24, 0.06, 0.0045), c(255, 255, 255, 0.4, 0.0112), c(255, 255, 255, 0.07, 0.017), c(18, 14, 11, 0.1, 0.026), c(17, 14, 11, 0.035, 0.035), c(21, 18, 14, 0.21, 0.0455), c(7, 5, 2, 0.16, 0.049), c(255, 255, 255, 0.33, 0.0585), c(255, 255, 255, 0.07, 0.063), c(255, 255, 255, 0, 0.0705)] },
  { along: "x", stops: [c(16, 10, 4, 0.1, 0), c(16, 10, 4, 0, 0.014), c(255, 255, 255, 0, 0.984), c(255, 255, 255, 0.13, 0.9955), c(28, 22, 10, 0.06, 1)] },
  { along: "y", stops: [c(255, 255, 255, 0.3, 0), c(255, 255, 255, 0, 0.01), c(16, 10, 5, 0, 0.989), c(16, 10, 5, 0.19, 1)] },
];

/** The cover's place on the card: 360 px wide at most, 496 high at most, centred 247 px from the right. */
export function bookBox(cover: { width: number; height: number }) {
  const ratio = cover.width / cover.height;
  const width = Math.round(Math.min(360, 496 * ratio));
  const height = Math.round(width / ratio);
  return { width, height, left: Math.round(cardWidth - 247 - width / 2), top: Math.round((cardHeight - height) / 2) };
}

/** Coverage of a pixel by a rectangle with corners of radius `r` (anti-aliased by distance). */
function cornerCoverage(x: number, y: number, width: number, height: number, r: number) {
  const cx = x < r ? r : x > width - r ? width - r : x;
  const cy = y < r ? r : y > height - r ? height - r : y;
  if (cx === x || cy === y) return 1;
  const distance = Math.hypot(x - cx, y - cy);
  return Math.max(0, Math.min(1, r - distance + 0.5));
}

/** Binds the cover (RGBA, any size; already at `bookBox` size is cheapest) onto the card as the gallery does. */
export function paintBook(canvas: Canvas, cover: { data: Uint8Array; width: number; height: number }) {
  const { width, height, left, top } = bookBox(cover);
  const pixels = cover.width === width && cover.height === height ? cover.data : resizePixels(cover.data, cover.width, cover.height, width, height);
  const radius = Math.max(3, Math.round(width * 0.012));
  // A soft shadow at the foot, unblurred: a gradient band under the lower edge.
  for (let y = 0; y < 18; y += 1) {
    const alpha = 0.28 * (1 - y / 18);
    const row = top + height - 4 + y;
    if (row >= cardHeight) break;
    for (let x = left + 2; x < left + width - 2; x += 1) over(canvas, (row * cardWidth + x) * 4, 0, 0, 0, alpha);
  }
  const across = binding.map((layer) => {
    const size = layer.along === "x" ? width : height;
    return Array.from({ length: size }, (_, at) => gradientAt(layer.stops, (at + 0.5) / size));
  });
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const source = (y * width + x) * 4;
      let r = pixels[source];
      let g = pixels[source + 1];
      let b = pixels[source + 2];
      for (let layer = 0; layer < binding.length; layer += 1) {
        const [lr, lg, lb, la] = across[layer][binding[layer].along === "x" ? x : y];
        r += (lr - r) * la;
        g += (lg - g) * la;
        b += (lb - b) * la;
      }
      // A hairline ring, then the light on the head and the shade on the foot.
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        r += (57 - r) * 0.07;
        g += (37 - g) * 0.07;
        b += (16 - b) * 0.07;
      }
      if (y < 2) {
        const a = 0.4 * (1 - y / 2);
        r += (255 - r) * a;
        g += (255 - g) * a;
        b += (255 - b) * a;
      } else if (y >= height - 2) {
        const a = 0.2 * ((y - height + 3) / 2);
        r -= r * a;
        g -= g * a;
        b -= b * a;
      }
      over(canvas, ((top + y) * cardWidth + left + x) * 4, r, g, b, cornerCoverage(x + 0.5, y + 0.5, width, height, radius));
    }
  }
}

/** Lays a straight-alpha RGBA picture over the card at (`left`, `top`). */
export function paintPicture(canvas: Canvas, picture: { data: Uint8Array; width: number; height: number }, left: number, top: number) {
  for (let y = 0; y < picture.height; y += 1) {
    const row = top + y;
    if (row < 0 || row >= cardHeight) continue;
    for (let x = 0; x < picture.width; x += 1) {
      const column = left + x;
      if (column < 0 || column >= cardWidth) continue;
      const from = (y * picture.width + x) * 4;
      const a = picture.data[from + 3] / 255;
      if (a > 0) over(canvas, (row * cardWidth + column) * 4, picture.data[from], picture.data[from + 1], picture.data[from + 2], a);
    }
  }
}
