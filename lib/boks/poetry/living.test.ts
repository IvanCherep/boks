import { describe, expect, it } from "vitest";
import { cameraAt, lidAt, throughCamera } from "@/lib/boks/poetry/living";

const keys = [
  { atMs: 1000, x: 0.2, y: 0.3, zoom: 2 },
  { atMs: 5000, x: 0.6, y: 0.5, zoom: 1 },
];

describe("the camera of a living picture", () => {
  it("stands still before its first key and after its last", () => {
    expect(cameraAt(keys, 0)).toEqual({ x: 0.2, y: 0.3, zoom: 2 });
    expect(cameraAt(keys, 9000)).toEqual({ x: 0.6, y: 0.5, zoom: 1 });
    expect(cameraAt([], 10)).toBeNull();
    expect(cameraAt(undefined, 10)).toBeNull();
  });

  it("travels evenly between keys, zoom by ratio", () => {
    const middle = cameraAt(keys, 3000)!;
    expect(middle.x).toBeCloseTo(0.4);
    expect(middle.zoom).toBeCloseTo(Math.SQRT2);
  });

  it("never shows past the edge of the painting", () => {
    const cover = { scaleX: 0.8, scaleY: 1, offsetX: 0.1, offsetY: 0 };
    for (const camera of [
      { x: 0, y: 0, zoom: 1.5 },
      { x: 1, y: 1, zoom: 3 },
      { x: 0.5, y: 0.9, zoom: 1 },
      { x: 0.5, y: 0.5, zoom: 0.5 },
    ]) {
      const view = throughCamera(cover, camera);
      expect(view.offsetX).toBeGreaterThanOrEqual(0);
      expect(view.offsetY).toBeGreaterThanOrEqual(0);
      expect(view.offsetX + view.scaleX).toBeLessThanOrEqual(1 + 1e-9);
      expect(view.offsetY + view.scaleY).toBeLessThanOrEqual(1 + 1e-9);
    }
    expect(throughCamera(cover, null)).toBe(cover);
  });

  it("closes an eyelid between its keys and leaves it shut", () => {
    const blink = [{ atMs: 0, closed: 0 }, { atMs: 200, closed: 1 }];
    expect(lidAt(blink, 100)).toBeCloseTo(0.5);
    expect(lidAt(blink, 900)).toBe(1);
    expect(lidAt([], 5)).toBe(0);
  });
});
