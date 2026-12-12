import { describe, expect, it } from "vitest";
import { bookCardPath, bookTitleLayout, shelfCardPath, shelfCardVersion } from "./book-card";

const book = { id: "9c0e1d2a-3b4c-4d5e-8f60-718293a4b5c6", slug: "veroslov", title: "Верослов", availability: "available" as const, cover: { version: 2, width: 440, height: 683 } };

describe("book link cards", () => {
  it("are served by the app under /a/, with a version that follows the cover", () => {
    expect(bookCardPath("prokhorov", book, "Алексей Прохоров")).toMatch(/^\/a\/prokhorov\/books\/veroslov\/card\.jpg\?v=[0-9a-f]+$/);
    expect(shelfCardPath("prokhorov", [book], null)).toMatch(/^\/a\/prokhorov\/books\/shelf\.jpg\?v=[0-9a-f]+$/);
    expect(bookCardPath("prokhorov", { ...book, cover: { ...book.cover, version: 3 } }, "Алексей Прохоров")).not.toBe(bookCardPath("prokhorov", book, "Алексей Прохоров"));
    expect(shelfCardVersion([book, { ...book, id: "x" }, { ...book, id: "y" }, { ...book, id: "z" }], null)).toBe(shelfCardVersion([book, { ...book, id: "x" }, { ...book, id: "y" }], null));
  });

  it("keep a title to two lines", () => {
    expect(bookTitleLayout("Верослов", 600)).toMatchObject({ lines: 1, text: "Верослов" });
    const long = bookTitleLayout("Монологи чувств и вещей, или очень длинное название книги стихов на две строки и больше", 600);
    expect(long.lines).toBe(2);
    expect(long.text.endsWith("…")).toBe(true);
  });
});
