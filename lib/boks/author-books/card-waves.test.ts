import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { waveAlpha, waveLayer, waveSize, whitePng } from "./card-waves";

describe("the wave lines behind a book card", () => {
  it("are fine lines: most of the picture clear, some lit, none solid", () => {
    const alpha = waveAlpha();
    expect(alpha).toHaveLength(waveSize.width * waveSize.height);
    let lit = 0;
    let max = 0;
    for (const value of alpha) {
      if (value > 24) lit += 1;
      max = Math.max(max, value);
    }
    expect(lit / alpha.length).toBeGreaterThan(0.05);
    expect(lit / alpha.length).toBeLessThan(0.6);
    expect(max).toBeLessThan(255);
  });

  it("make a valid white PNG with that alpha, drawn once", () => {
    const png = whitePng(new Uint8Array([0, 128, 255, 7]), 2, 2);
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const view = new DataView(png.buffer);
    expect([view.getUint32(16), view.getUint32(20), png[24], png[25]]).toEqual([2, 2, 8, 4]);
    const length = view.getUint32(33);
    const raw = inflateSync(png.subarray(41, 41 + length));
    expect([...raw]).toEqual([0, 255, 0, 255, 128, 0, 255, 255, 255, 7]);
    expect(waveLayer()).toBe(waveLayer());
    expect(waveLayer().startsWith("data:image/png;base64,iVBORw0KGgo")).toBe(true);
  });
});
