import { describe, expect, it } from "vitest";
import { bookCardPath, bookTitleLayout } from "./book-card";

const book = { id: "9c0e1d2a-3b4c-4d5e-8f60-718293a4b5c6", slug: "veroslov", title: "Верослов", availability: "available" as const, cover: { version: 2, width: 440, height: 683 } };

describe("book link cards", () => {
  it("are served by the app under /a/, with a version that follows the cover", () => {
    expect(bookCardPath("prokhorov", book, "Алексей Прохоров")).toMatch(/^\/a\/prokhorov\/books\/veroslov\/card\.jpg\?v=[0-9a-f]+$/);
    expect(bookCardPath("prokhorov", { ...book, cover: { ...book.cover, version: 3 } }, "Алексей Прохоров")).not.toBe(bookCardPath("prokhorov", book, "Алексей Прохоров"));
  });

  it("set a short title on one line, large", () => {
    expect(bookTitleLayout("Верослов", 660)).toEqual({ size: 88, rows: ["Верослов"], cut: false });
  });

  it("break a longer title into two lines at spaces", () => {
    const layout = bookTitleLayout("Монологи чувств и вещей", 690);
    expect(layout.rows).toEqual(["Монологи", "чувств и вещей"]);
    expect(layout.size).toBeGreaterThanOrEqual(70);
  });

  it("cut a very long title on the second line with an ellipsis", () => {
    const layout = bookTitleLayout("Монологи чувств и вещей, или очень длинное название книги стихов на две строки и больше", 600);
    expect(layout.rows).toHaveLength(2);
    expect(layout.size).toBe(56);
    expect(layout.rows[1]).toMatch(/^[^…]*[а-я]…$/);
    expect(layout.cut).toBe(true);
    // Whole words only: what is shown is the title's start, followed there by a space or a comma.
    const title = "Монологи чувств и вещей, или очень длинное название книги стихов на две строки и больше";
    const shown = layout.rows.join(" ").slice(0, -1);
    expect(title.startsWith(shown)).toBe(true);
    expect([" ", ","]).toContain(title[shown.length]);
  });
});
