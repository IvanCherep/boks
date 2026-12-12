import { describe, expect, it } from "vitest";
import jpeg from "jpeg-js";
import { resizeCover, sizedCover } from "./cover-sizes";
import { bookCoverPath, bookCoverSrcSet } from "./model";

function picture(width: number, height: number) {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = (i % width) % 256;
    data[i * 4 + 1] = Math.floor(i / width) % 256;
    data[i * 4 + 2] = 128;
    data[i * 4 + 3] = 255;
  }
  return new Uint8Array(jpeg.encode({ data, width, height }, 90).data);
}

describe("book cover sizes", () => {
  it("makes a smaller JPEG, keeping the proportions", () => {
    const original = picture(1000, 1550);
    const small = resizeCover(original, "s");
    const decoded = jpeg.decode(small);
    expect([decoded.width, decoded.height]).toEqual([540, 837]);
    expect(small.byteLength).toBeLessThan(original.byteLength / 2);
    expect(jpeg.decode(resizeCover(original, "m")).width).toBe(840);
  });

  it("re-encodes a narrow cover only when that saves, and leaves what is not a JPEG", () => {
    const narrow = picture(440, 683);
    const copy = resizeCover(narrow, "s");
    expect(jpeg.decode(copy).width).toBe(440);
    expect(copy.byteLength).toBeLessThanOrEqual(narrow.byteLength);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(resizeCover(webp, "m")).toBe(webp);
  });

  it("makes each copy once", () => {
    const original = picture(900, 1400);
    expect(sizedCover("b:1", original, "s")).toBe(sizedCover("b:1", original, "s"));
  });

  it("offers the copies a cover has", () => {
    const id = "9c0e1d2a-3b4c-4d5e-8f60-718293a4b5c6";
    expect(bookCoverPath({ id, cover: { version: 2, width: 780, height: 1200 } }, "s")).toBe(`/books/${id}/cover?v=2&s=s`);
    expect(bookCoverSrcSet({ id, cover: { version: 2, width: 780, height: 1200 } })).toBe(`/books/${id}/cover?v=2&s=s 540w, /books/${id}/cover?v=2&s=m 780w`);
    expect(bookCoverSrcSet({ id, cover: { version: 2, width: 440, height: 683 } })).toBe(`/books/${id}/cover?v=2&s=s 440w`);
    expect(bookCoverSrcSet({ id, cover: { version: 1, width: 1000, height: 1600 } })).toContain(`/books/${id}/cover?v=1 1000w`);
  });
});
