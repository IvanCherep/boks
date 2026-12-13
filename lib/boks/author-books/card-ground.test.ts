import { describe, expect, it } from "vitest";
import { groundFor, groundGradient, hslHex } from "./card-ground";

/** A 128 x 192 cover: `inside` in the middle, `rim` around it (the outer 8 px). */
function cover(inside: [number, number, number], rim: [number, number, number] = inside) {
  const width = 128;
  const height = 192;
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const edge = Math.min(x, y, width - 1 - x, height - 1 - y) < 12;
      rgba.set([...(edge ? rim : inside), 255], (y * width + x) * 4);
    }
  }
  return groundFor(rgba, width, height);
}

describe("a book card's ground (the kit's rule)", () => {
  it("is bronze for a cover with almost no colour", () => {
    expect(cover([200, 200, 200])).toEqual({ tone: 29, saturation: 38, lift: 12 });
  });

  it("keeps a light cover's own hue, crimson for red, violet moved on", () => {
    expect(cover([40, 90, 200], [240, 240, 240]).tone).toBe(225);
    expect(cover([220, 30, 40], [240, 240, 240]).tone).toBe(346);
    expect(cover([110, 40, 200], [240, 240, 240])).toMatchObject({ tone: 290, saturation: 35 });
  });

  it("turns a dark cover's hue 140 degrees and lights up behind it", () => {
    const ground = cover([230, 140, 30], [20, 20, 20]);
    expect(ground.tone).toBe((30 + 140) % 360);
    expect(ground.lift).toBe(31);
  });

  it("writes the kit's gradient in colours the renderer reads", () => {
    expect(hslHex(0, 0, 50)).toBe("#808080");
    expect(groundGradient({ tone: 210, saturation: 56, lift: 12 })).toMatch(/^radial-gradient\(ellipse 58\.5% 109\.2% at 80% 48%, #[0-9a-f]{6} 0%, #[0-9a-f]{6} 55\.4%, #[0-9a-f]{6} 100%\)$/);
  });
});
