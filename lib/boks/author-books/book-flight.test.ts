import { afterEach, describe, expect, it } from "vitest";
import { bookFlightGeometry, bookFlightKey, bookLoopSources } from "./book-flight";
import { bookCurtainKey } from "./book-curtain";

const book = { id: "3d698fed-e3d1-4fac-8f59-4f19a515d0f9", slug: "nevzroslye", title: "Не/взрослые", availability: "available" as const, cover: { version: 2, width: 780, height: 1200 } };
const name = "Алексей Прохоров";

describe("book flight loop", () => {
  const before = process.env.BOKS_LINK_ONLY_BASE_URL;
  afterEach(() => {
    if (before === undefined) delete process.env.BOKS_LINK_ONLY_BASE_URL;
    else process.env.BOKS_LINK_ONLY_BASE_URL = before;
  });

  it("finds the stop right after the title's last letter, as the card draws it", () => {
    const geometry = bookFlightGeometry(book, name)!;
    expect(geometry.key).toBe(bookFlightKey(book, name));
    expect(geometry.rows.map((row) => row.size)).toEqual([48, 94]);
    expect(geometry.rows[1].chars).toHaveLength("Не/взрослые".length);
    const last = geometry.rows[1].chars.at(-1)!;
    expect(geometry.x - geometry.r).toBeGreaterThan(last[1]);
    expect(geometry.x - geometry.r - last[1]).toBeLessThan(20);
    // The card's own stop (measured on its words layer): about 679, 501.
    expect(Math.abs(geometry.x - 679)).toBeLessThan(2);
    expect(Math.abs(geometry.y - 501.5)).toBeLessThan(2);
    expect(geometry.art).toEqual({ x: 792, y: 68, width: 322, height: 495 });
  });

  it("takes a title of two lines, nothing the motion was not made for", () => {
    expect(bookFlightGeometry({ ...book, title: "Монологи чувств и вещей" }, name)?.rows).toHaveLength(3);
    expect(bookFlightGeometry({ ...book, title: "Кто здесь?" }, name)).toBeNull();
    expect(bookFlightGeometry({ ...book, title: "Тишина…" }, name)).toBeNull();
    expect(bookFlightGeometry({ ...book, title: "Стихотворения, поэмы и переводы разных лет с комментариями автора" }, name)).toBeNull();
    expect(bookFlightGeometry(book, "Мария-Антуанетта Константинопольская-Преображенская")).toBeNull();
    expect(bookFlightGeometry({ ...book, cover: null }, name)).toBeNull();
    expect(bookFlightGeometry(book, null)).toBeNull();
  });

  it("is served ahead of the curtain, each under its own key", () => {
    process.env.BOKS_LINK_ONLY_BASE_URL = "http://caddy:8082";
    const sources = bookLoopSources("prokhorov", book, name);
    expect(sources).toEqual([
      { url: `http://caddy:8082/flight/${book.id}-${bookFlightKey(book, name)}.mp4`, path: `/a/prokhorov/books/nevzroslye/loop.mp4?v=${bookFlightKey(book, name)}` },
      { url: `http://caddy:8082/curtain/books/${book.id}-${bookCurtainKey(book, name)}.mp4`, path: `/a/prokhorov/books/nevzroslye/loop.mp4?v=${bookCurtainKey(book, name)}` },
    ]);
    expect(bookFlightKey(book, name)).not.toBe(bookCurtainKey(book, name));
    expect(bookFlightKey({ ...book, title: "Не / взрослые" }, name)).not.toBe(bookFlightKey(book, name));
    // A book the motion does not fit has the curtain alone.
    expect(bookLoopSources("prokhorov", { ...book, title: "Кто здесь?" }, name).map((source) => source.url)).toEqual([
      `http://caddy:8082/curtain/books/${book.id}-${bookCurtainKey({ ...book, title: "Кто здесь?" }, name)}.mp4`,
    ]);
  });
});
