/**
 * The ground of a book's link card: the designer's rule from the preview kit
 * (boks-book-preview-kit v1.1 `palette.mjs`, 2026-12-13), unchanged, on the
 * same 64 x 64 sample of the cover. Arithmetic only, on pixels the server
 * has decoded anyway.
 *
 * - The hue is the strongest of 24 bins, weighted by how coloured a pixel is.
 * - A cover with under 5 % coloured pixels gets warm bronze.
 * - A dark cover (the median brightness of its rim under 95) gets a hue
 *   140 degrees away, so its outline stays clear in a small chat preview.
 * - Violet moves 20 degrees on; red becomes crimson.
 * - The glow behind the book is lighter the darker the cover's rim.
 */

export type Ground = { tone: number; saturation: number; lift: number };

const side = 64;

/** The cover scaled to 64 x 64 by averaging, as a canvas would draw it. */
function sample(rgba: Uint8Array, width: number, height: number) {
  const out = new Float32Array(side * side * 3);
  for (let y = 0; y < side; y += 1) {
    const top = Math.floor((y * height) / side);
    const bottom = Math.max(top + 1, Math.floor(((y + 1) * height) / side));
    for (let x = 0; x < side; x += 1) {
      const left = Math.floor((x * width) / side);
      const right = Math.max(left + 1, Math.floor(((x + 1) * width) / side));
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      // Every other row and column of the block is enough for an average.
      for (let v = top; v < bottom; v += 2) {
        for (let u = left; u < right; u += 2) {
          const index = (v * width + u) * 4;
          r += rgba[index];
          g += rgba[index + 1];
          b += rgba[index + 2];
          count += 1;
        }
      }
      const at = (y * side + x) * 3;
      out[at] = r / count;
      out[at + 1] = g / count;
      out[at + 2] = b / count;
    }
  }
  return out;
}

/** The ground for a cover given as RGBA pixels. */
export function groundFor(rgba: Uint8Array, width: number, height: number): Ground {
  const pixels = sample(rgba, width, height);
  const hues = new Array<number>(24).fill(0);
  const edges: number[] = [];
  let chromatic = 0;
  for (let i = 0; i < side * side; i += 1) {
    const x = i % side;
    const y = Math.floor(i / side);
    const r = pixels[3 * i];
    const g = pixels[3 * i + 1];
    const b = pixels[3 * i + 2];
    if (Math.min(x, y, side - 1 - x, side - 1 - y) < 4) edges.push(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const high = Math.max(r, g, b);
    const spread = high - Math.min(r, g, b);
    if (spread < 23 || high < 45) continue;
    const sector = high === r ? (g - b) / spread : high === g ? 2 + (b - r) / spread : 4 + (r - g) / spread;
    hues[Math.round((sector + 6) * 4) % 24] += spread;
    chromatic += 1;
  }
  edges.sort((a, b) => a - b);
  const edge = edges[Math.floor(edges.length / 2)] ?? 128;
  const hue = 15 * hues.indexOf(Math.max(...hues));
  const neutral = chromatic < side * side * 0.05;
  let tone = hue;
  if (neutral) tone = 29;
  else if (edge < 95) tone = (hue + 140) % 360;
  else if (hue >= 240 && hue <= 285) tone += 20;
  else if (hue <= 15 || hue >= 345) tone = 346;
  const saturation = neutral ? 38 : tone >= 235 && tone <= 305 ? 35 : 56;
  const lift = 12 + Math.round(19 * Math.min(1, Math.max(0, (140 - edge) / 105)));
  return { tone, saturation, lift };
}

/** The ground of a card without a cover: the bronze of a black-and-white one. */
export const plainGround: Ground = { tone: 29, saturation: 38, lift: 12 };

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

/**
 * The kit's background, `radial-gradient(ellipse 45% 84% at 80% 48%, lift,
 * 12% at 72%, 9% at 130%)`, with the ellipse grown 1.3 times so that no stop
 * lies past 100 % (the renderer clamps there).
 */
export function groundGradient({ tone, saturation, lift }: Ground) {
  return `radial-gradient(ellipse 58.5% 109.2% at 80% 48%, ${hslHex(tone, saturation, lift)} 0%, ${hslHex(tone, saturation, 12)} 55.4%, ${hslHex(tone, saturation, 9)} 100%)`;
}
