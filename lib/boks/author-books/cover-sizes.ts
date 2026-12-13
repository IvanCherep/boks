/**
 * A printed book's cover at the size a screen shows it (2026-12-13). Covers
 * are stored up to 1000 x 1600 (`author_book_covers`), while the shelf shows
 * them about 220 CSS px wide and a book page about 420: the shelf of five
 * books downloaded 940 KB. The address names a width, `&s=s` (540 px: a
 * shelf card is at most 46vw on a 3x phone, 270 px at 2x) or `&s=m` (840 px:
 * a book page shows its cover up to 420 px); without it the stored original
 * (the enlarged cover, link cards). A cover already that narrow is
 * re-encoded at the copy's quality, when that is smaller. Pure JavaScript (jpeg-js), like the author photos
 * (`lib/boks/author/photo-sizes.ts`): the server build has no native image
 * library. A copy is made once per cover version and kept in memory.
 */
import jpeg from "jpeg-js";

export type CoverSize = "s" | "m";

export const coverSizes: Record<CoverSize, { width: number; quality: number }> = {
  s: { width: 540, quality: 80 },
  m: { width: 840, quality: 82 },
};

function isJpeg(bytes: Uint8Array) {
  return bytes[0] === 0xff && bytes[1] === 0xd8;
}

/** The cover `size` wide, as a JPEG; the original when it is no wider, or not a JPEG. */
export function resizeCover(original: Uint8Array, size: CoverSize): Uint8Array {
  if (!isJpeg(original)) return original;
  const { width: target, quality } = coverSizes[size];
  const decoded = jpeg.decode(original, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 256 });
  const { width, height, data } = decoded;
  if (width <= target) {
    const again = jpeg.encode({ data, width, height }, quality).data;
    return again.byteLength < original.byteLength * 0.9 ? new Uint8Array(again) : original;
  }
  const outWidth = target;
  const outHeight = Math.max(1, Math.round((height * target) / width));
  const out = resizePixels(data, width, height, outWidth, outHeight);
  const encoded = jpeg.encode({ data: out, width: outWidth, height: outHeight }, quality);
  return new Uint8Array(encoded.data);
}

/** RGBA pixels scaled down to `outWidth` x `outHeight` by area averaging (rows first, then columns). */
export function resizePixels(data: Uint8Array, width: number, height: number, outWidth: number, outHeight: number) {
  const columns = weights(width, outWidth);
  const rows = weights(height, outHeight);

  // Rows first: every source row to the new width, three channels.
  const across = new Float32Array(height * outWidth * 3);
  for (let y = 0; y < height; y += 1) {
    const base = y * width * 4;
    for (let x = 0; x < outWidth; x += 1) {
      const { start, w } = columns[x];
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < w.length; k += 1) {
        const at = base + (start + k) * 4;
        r += data[at] * w[k];
        g += data[at + 1] * w[k];
        b += data[at + 2] * w[k];
      }
      const to = (y * outWidth + x) * 3;
      across[to] = r;
      across[to + 1] = g;
      across[to + 2] = b;
    }
  }
  const out = new Uint8Array(outWidth * outHeight * 4);
  for (let y = 0; y < outHeight; y += 1) {
    const { start, w } = rows[y];
    for (let x = 0; x < outWidth; x += 1) {
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < w.length; k += 1) {
        const at = ((start + k) * outWidth + x) * 3;
        r += across[at] * w[k];
        g += across[at + 1] * w[k];
        b += across[at + 2] * w[k];
      }
      const to = (y * outWidth + x) * 4;
      out[to] = clamp(r);
      out[to + 1] = clamp(g);
      out[to + 2] = clamp(b);
      out[to + 3] = 255;
    }
  }
  return out;
}

function clamp(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

/** Area-average weights from `from` samples down to `to` (a box filter with fractional edges). */
function weights(from: number, to: number) {
  const scale = from / to;
  return Array.from({ length: to }, (_, index) => {
    const begin = index * scale;
    const end = begin + scale;
    const start = Math.floor(begin);
    const stop = Math.min(from, Math.ceil(end));
    const w = new Float32Array(stop - start);
    for (let k = start; k < stop; k += 1) w[k - start] = (Math.min(end, k + 1) - Math.max(begin, k)) / scale;
    return { start, w };
  });
}

const made = new Map<string, Uint8Array>();
const keep = 200;

/** `resizeCover`, made once per book, cover version and size (the oldest entries go first). */
export function sizedCover(key: string, original: Uint8Array, size: CoverSize): Uint8Array {
  const id = `${key}\u0000${size}`;
  const hit = made.get(id);
  if (hit) {
    made.delete(id);
    made.set(id, hit);
    return hit;
  }
  const bytes = resizeCover(original, size);
  made.set(id, bytes);
  while (made.size > keep) made.delete(made.keys().next().value as string);
  return bytes;
}
