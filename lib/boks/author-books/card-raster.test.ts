import { describe, expect, it } from "vitest";
import { bookBox, cardHeight, cardWidth, gradientAt, paintBook, paintGround, paintPicture } from "./card-raster";

const pixel = (canvas: Uint8Array, x: number, y: number) => {
  const at = (Math.round(y) * cardWidth + Math.round(x)) * 4;
  return [...canvas.subarray(at, at + 4)];
};

describe("a book card painted in pixels", () => {
  it("interpolates gradients with premultiplied alpha, as browsers do", () => {
    // Towards transparent white, black stays black (no grey fringe).
    expect(gradientAt([[0, 0, 0, 0, 1], [1, 255, 255, 255, 0]], 0.5)).toEqual([0, 0, 0, 0.5]);
    expect(gradientAt([[0, 0, 0, 0, 1], [1, 255, 255, 255, 1]], 0.5)).toEqual([127.5, 127.5, 127.5, 1]);
    expect(gradientAt([[0.2, 10, 20, 30, 1], [0.8, 0, 0, 0, 1]], 0)).toEqual([10, 20, 30, 1]);
  });

  it("lights the ground behind the book and screens the moire over it", () => {
    const ground = { tone: 210, saturation: 56, lift: 30 };
    const plain = paintGround(ground, new Uint8Array(cardWidth * cardHeight));
    const centre = pixel(plain, 960, 302);
    const corner = pixel(plain, 0, 629);
    expect(centre[2]).toBeGreaterThan(corner[2]);
    expect(corner[3]).toBe(255);
    const lines = new Uint8Array(cardWidth * cardHeight).fill(255);
    expect(pixel(paintGround(ground, lines), 0, 629)).toEqual([255, 255, 255, 255]);
  });

  it("stands the book 247 px from the right, at most 360 x 496", () => {
    expect(bookBox({ width: 540, height: 838 })).toEqual({ width: 320, height: 497, left: 793, top: 67 });
    expect(bookBox({ width: 540, height: 540 })).toMatchObject({ width: 360, height: 360, left: 773 });
  });

  it("binds the cover: its middle as it is, the spine darker, the corners rounded off", () => {
    const canvas = paintGround({ tone: 0, saturation: 0, lift: 9 }, new Uint8Array(cardWidth * cardHeight));
    const before = pixel(canvas, 0, 0);
    const cover = { data: new Uint8Array(100 * 150 * 4).fill(200), width: 100, height: 150 };
    paintBook(canvas, cover);
    const box = bookBox(cover);
    const middle = pixel(canvas, box.left + box.width / 2, box.top + box.height / 2);
    expect(Math.abs(middle[0] - 200)).toBeLessThan(8);
    expect(pixel(canvas, box.left, box.top + box.height / 2)[0]).toBeLessThan(middle[0]);
    expect(pixel(canvas, box.left, box.top)[0]).toBeLessThan(120);
    expect(pixel(canvas, 0, 0)).toEqual(before);
  });

  it("lays a picture over the card by its alpha", () => {
    const canvas = new Uint8Array(cardWidth * cardHeight * 4);
    paintPicture(canvas, { data: new Uint8Array([255, 255, 255, 255, 255, 255, 255, 0]), width: 2, height: 1 }, 10, 5);
    expect(pixel(canvas, 10, 5).slice(0, 3)).toEqual([255, 255, 255]);
    expect(pixel(canvas, 11, 5).slice(0, 3)).toEqual([0, 0, 0]);
  });
});
