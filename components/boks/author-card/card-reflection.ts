/**
 * Light on a painted визитка (designer's `reflection.js`, v152): small changes
 * of brightness across a brushstroke are read as relief, and opposite sides of
 * a stroke catch the light at opposite tilts. Two pictures are made once from
 * the decoded artwork; a frame only changes their opacity.
 */

type Context = CanvasRenderingContext2D;

/** The artwork alone, in the same crop as `app/card-print.css`. */
function drawArtwork(ctx: Context, id: string, image: HTMLImageElement) {
  const { width: w, height: h } = ctx.canvas;
  const ratio = image.naturalHeight / image.naturalWidth;
  const place = (x: number, y: number, width: number) => ctx.drawImage(image, x * w, y * w, width * w, width * w * ratio);
  switch (id) {
    case "red": return place(-0.01, 0, 1.02);
    case "nocturne": return place(0.07, (h / w - 0.93 * ratio) * 0.33, 0.93);
    case "demon": return ctx.drawImage(image, 0.234 * w, 0, h / ratio, h);
    case "queen": return place(0.393, 0, 0.87);
    case "letter": return place(0.355, -0.037, 0.88);
    case "feather": return place(0.491, -0.02, 0.528);
    case "buyan":
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 0.3545 * w, h);
      ctx.clip();
      place(-0.0145, -0.0018, 0.7308);
      ctx.restore();
      ctx.beginPath();
      ctx.rect(0.86 * w, 0, 0.14 * w, h);
      ctx.clip();
      return place(0.86 - 0.5762, -0.0041, 0.7308);
    default: ctx.drawImage(image, 0, 0, w, h);
  }
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));
/** Where a composite's artwork fades into its ground, in parts of the width. */
const fades: Record<string, readonly [number, number]> = {
  nocturne: [0.07, 0.19], demon: [0.235, 0.38], queen: [0.395, 0.65], letter: [0.355, 0.5], feather: [0.51, 0.52],
};

export function reliefLayers({ data: src, width: w, height: h }: Pick<ImageData, "data" | "width" | "height">, left: Uint8ClampedArray, right: Uint8ClampedArray, id: string) {
  const [start, end] = fades[id] ?? [2 / w, 2 / w + 0.04];
  const luma = new Uint8Array(w * h);
  for (let j = 0, i = 0; j < luma.length; j += 1, i += 4) luma[j] = (src[i] * 3 + src[i + 1] * 6 + src[i + 2]) / 10;
  for (let y = 3; y < h - 3; y += 1) {
    const fade = clamp(Math.min(y - 3, h - 4 - y) / (h * 0.07));
    for (let x = 3; x < w - 3; x += 1) {
      const j = y * w + x;
      const i = j * 4;
      if (src[i + 3] !== 255) continue;
      const l = luma[j - 2], r = luma[j + 2], t = luma[j - 2 * w], b = luma[j + 2 * w];
      const center = (4 * luma[j] + luma[j - 1] + luma[j + 1] + luma[j - w] + luma[j + w]) / 8;
      const ridge = center - (l + r + t + b) * 0.25;
      if (ridge <= 2) continue;
      let edge = fade * clamp(Math.min((x / w - start) / (end - start), (w - 4 - x) / (w * 0.04)));
      if (id === "buyan") edge *= clamp(x < w / 2 ? (0.3545 - x / w) / 0.014 : (x / w - 0.86) / 0.02);
      // Less at hard contours, so a figure's outline is not traced.
      const slope = (r - l) * 0.72 + (b - t) * 0.28;
      const facing = slope / (Math.abs(slope) + 24);
      const texture = (((ridge - 2) / (ridge + 16)) * 110) / (110 + ridge);
      const strength = edge * texture * clamp((center - 20) / 76);
      left[i] = right[i] = 255;
      left[i + 1] = right[i + 1] = 247;
      left[i + 2] = right[i + 2] = 229;
      left[i + 3] = strength * 62 * (1 + facing);
      right[i + 3] = strength * 62 * (1 - facing);
    }
  }
}

/** How strongly each side is lit at a tilt: nothing when flat, and the same for the same pose. */
export function exposure(x: number, y: number): [number, number] {
  const top = 0.28 * (Math.hypot(x, y) - y);
  return [clamp(top + 0.68 * x), clamp(top - 0.68 * x)];
}

export function makeReflection(id: string, image: HTMLImageElement): HTMLCanvasElement[] {
  const width = Math.min(image.naturalWidth, 800);
  const height = Math.round(width * 0.57);
  const layers = [0, 1].map(() => Object.assign(document.createElement("canvas"), { width, height }));
  const a = layers[0].getContext("2d", { willReadFrequently: true });
  const b = layers[1].getContext("2d");
  if (!a || !b) return [];
  drawArtwork(a, id, image);
  const left = a.createImageData(width, height);
  const right = b.createImageData(width, height);
  reliefLayers(a.getImageData(0, 0, width, height), left.data, right.data, id);
  a.putImageData(left, 0, 0);
  b.putImageData(right, 0, 0);
  return layers;
}
