import { describe, expect, it } from "vitest";
import { bookCardPath } from "./book-card";

const book = { id: "9c0e1d2a-3b4c-4d5e-8f60-718293a4b5c6", slug: "veroslov", title: "Верослов", availability: "available" as const, cover: { version: 2, width: 440, height: 683 } };

describe("book link cards", () => {
  it("are served by the app under /a/, with a version that follows the cover", () => {
    expect(bookCardPath("prokhorov", book, "Алексей Прохоров")).toMatch(/^\/a\/prokhorov\/books\/veroslov\/card\.jpg\?v=[0-9a-f]+$/);
    expect(bookCardPath("prokhorov", { ...book, cover: { ...book.cover, version: 3 } }, "Алексей Прохоров")).not.toBe(bookCardPath("prokhorov", book, "Алексей Прохоров"));
    expect(bookCardPath("prokhorov", { ...book, title: "Веро слов" }, "Алексей Прохоров")).not.toBe(bookCardPath("prokhorov", book, "Алексей Прохоров"));
  });
});
