import { afterEach, describe, expect, it } from "vitest";
import { bookCurtainKey, bookLoopPath, bookLoopUrl } from "./book-curtain";
import { bookCardPath } from "./book-card";

const book = { id: "3d698fed-e3d1-4fac-8f59-4f19a515d0f9", slug: "veroslov", title: "Верослов", availability: "available" as const, cover: { version: 2, width: 780, height: 1200 } };
const name = "Алексей Прохоров";

describe("book curtain loop", () => {
  const before = process.env.BOKS_LINK_ONLY_BASE_URL;
  afterEach(() => {
    if (before === undefined) delete process.env.BOKS_LINK_ONLY_BASE_URL;
    else process.env.BOKS_LINK_ONLY_BASE_URL = before;
  });

  it("names the loop by eight hex digits that change with anything it shows", () => {
    const key = bookCurtainKey(book, name);
    expect(key).toMatch(/^[0-9a-f]{8}$/);
    expect(bookCurtainKey(book, name)).toBe(key);
    expect(bookCurtainKey({ ...book, title: "Веро слов" }, name)).not.toBe(key);
    expect(bookCurtainKey({ ...book, cover: { ...book.cover, version: 3 } }, name)).not.toBe(key);
    expect(bookCurtainKey(book, "Другой Автор")).not.toBe(key);
    expect(bookCurtainKey({ ...book, cover: null }, name)).not.toBe(key);
  });

  it("is served beside the card, and stored under the job's name for it", () => {
    expect(bookLoopPath("prokhorov", book, name)).toBe(`/a/prokhorov/books/veroslov/loop.mp4?v=${bookCurtainKey(book, name)}`);
    expect(bookCardPath("prokhorov", book, name).startsWith("/a/prokhorov/books/veroslov/")).toBe(true);
    process.env.BOKS_LINK_ONLY_BASE_URL = "http://caddy:8082/";
    expect(bookLoopUrl(book, name)).toBe(`http://caddy:8082/curtain/books/${book.id}-${bookCurtainKey(book, name)}.mp4`);
    expect(bookLoopUrl({ ...book, id: "../../etc" }, name)).toBeNull();
    delete process.env.BOKS_LINK_ONLY_BASE_URL;
    expect(bookLoopUrl(book, name)).toBeNull();
  });
});
