import { describe, expect, it } from "vitest";
import { coverTone, groundColours, groundFor, hslHex } from "./card-ground";

/** A cover of `parts` flat colours, each a share of the pixels. */
function cover(parts: Array<[number, number, number, number]>, size = 10000) {
  const rgba = new Uint8Array(size * 4);
  let at = 0;
  for (const [r, g, b, share] of parts) {
    const end = Math.min(size, at + Math.round(share * size));
    for (; at < end; at += 1) rgba.set([r, g, b, 255], at * 4);
  }
  for (; at < size; at += 1) rgba.set([parts[0][0], parts[0][1], parts[0][2], 255], at * 4);
  return rgba;
}

describe("a book card's ground", () => {
  // As the designer chose for Прохоров's five covers (2026-12-13), from tones measured on them.
  it.each([
    ["Метанойя: light, a lot of red", { hue: 6, colourful: 0.34, light: 0.71 }, "crimson"],
    ["Монологи: light grey, blue ink", { hue: 241, colourful: 0.003, light: 0.69 }, "indigo"],
    ["Не/взрослые: dark, warm, colourful", { hue: 28, colourful: 0.1, light: 0.37 }, "teal"],
    ["Не одинокий рай: black and white, red letters", { hue: 3, colourful: 0.015, light: 0.36 }, "brown"],
    ["Верослов: white, blue lines", { hue: 216, colourful: 0.001, light: 0.88 }, "navy"],
    ["a cover with no colour at all", { hue: null, colourful: 0, light: 0.5 }, "brown"],
    ["a green cover", { hue: 120, colourful: 0.4, light: 0.5 }, "forest"],
    ["a light orange cover", { hue: 35, colourful: 0.5, light: 0.7 }, "navy"],
  ] as const)("%s", (_, tone, name) => {
    expect(groundFor(tone).name).toBe(name);
  });

  it("reads a cover's hue, colour and lightness from its pixels", () => {
    const tone = coverTone(cover([[245, 245, 245, 0.6], [220, 30, 30, 0.4]]), 1);
    expect(tone.hue).toBeLessThan(5);
    expect(tone.colourful).toBeCloseTo(0.4, 1);
    expect(tone.light).toBeGreaterThan(0.6);
    expect(coverTone(cover([[128, 128, 128, 1]]), 1).hue).toBeNull();
  });

  it("is dark, a little lighter behind the book", () => {
    expect(hslHex(0, 0, 50)).toBe("#808080");
    expect(hslHex(209, 58, 10.5)).toBe("#0b1b2a");
    const { deep, base, lift } = groundColours(groundFor({ hue: 216, colourful: 0, light: 0.9 }));
    const level = (hex: string) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16);
    expect(level(deep)).toBeLessThan(level(base));
    expect(level(base)).toBeLessThan(level(lift));
  });
});
