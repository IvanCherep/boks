// A registration map for the pleats in the actual velvet. Work in cloth
// coordinates once, independent of zoom, drag and the size of the stage.
// This is an estimate of fold relief, not a scan. Softening before taking
// the gradient keeps individual threads out of the cast shadow.
export function reliefPixels(rgba: Uint8ClampedArray, w: number, h: number) {
  const work = reliefSteps(rgba, w, h);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}
/** The same work in slices, so a phone can answer a touch or draw a frame between them. */
function* reliefSteps(rgba: Uint8ClampedArray, w: number, h: number): Generator<void, Uint8Array, void> {
  const n = w * h,
    ridge = new Float32Array(n),
    tmp = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const red = rgba[i * 4] / 255;
    ridge[i] = Math.sqrt(red) * 0.46 + red * 0.54;
  }
  function blur(
    src: Float32Array,
    dst: Float32Array,
    step: number,
    count: number,
    lines: number,
    spacing: number,
  ) {
    for (let line = 0; line < lines; line++) {
      const start = spacing * line;
      let sum = 0;
      for (let t = -3; t <= 3; t++)
        sum += src[start + Math.min(count - 1, Math.max(t, 0)) * step];
      for (let i = 0; i < count; i++) {
        dst[start + i * step] = sum / 7;
        sum +=
          src[start + Math.min(count - 1, i + 4) * step] -
          src[start + Math.max(0, i - 3) * step];
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    yield;
    blur(ridge, tmp, 1, w, h, w);
    yield;
    blur(tmp, ridge, w, h, w, 1);
  }
  // G and B carry the two signed derivatives per unit of material UV.
  const packed = new Uint8ClampedArray(4 * n);
  for (let y = 0; y < h; y++) {
    if (y % 128 === 0) yield;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const dx = ridge[i + Number(x < w - 1)] - ridge[i - Number(x > 0)];
      const dy = ridge[i + (y < h - 1 ? w : 0)] - ridge[i - (y > 0 ? w : 0)];
      packed[i * 4] = 255 * ridge[i];
      packed[i * 4 + 1] = 128 + dx * w;
      packed[i * 4 + 2] = 128 + dy * h;
      packed[i * 4 + 3] = 255;
    }
  }
  return new Uint8Array(packed.buffer);
}
let cache: { w: number; h: number; bytes: Uint8Array; src: string } | undefined;
/** Lets the browser draw and answer before the next slice. */
export const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
export async function velvetRelief(image: HTMLImageElement) {
  if (cache && cache.src === image.src) return cache;
  const w = 768,
    h = 512;
  const buffer = document.createElement("canvas");
  buffer.width = w;
  buffer.height = h;
  const ctx = buffer.getContext("2d")!;
  ctx.drawImage(image, 0, 0, w, h);
  const work = reliefSteps(ctx.getImageData(0, 0, w, h).data, w, h);
  let step = work.next();
  while (!step.done) {
    await breathe();
    step = work.next();
  }
  const bytes = step.value;
  cache = { w, h, bytes, src: image.src };
  return cache;
}
