import { clamp } from "./curtain-shape";

export function duration() {
  return 1720;
}
export const seconds = () => 2.8;

// One pull. Start promptly, transfer the load ahead of the midpoint,
// then brake continuously. No constant-speed stretch or extra bounce.
export function travelAt(t: number) {
  const u = t + 0.205 * t * (1 - t);
  const s = Math.sin(0.5 * Math.PI * u);
  const smooth = u * u * u * (10 + u * (-15 + 6 * u));
  return 0.74 * s * s + 0.26 * smooth;
}
export function openingAt(t: number) {
  return travelAt(clamp((t * 1000) / duration()));
}
