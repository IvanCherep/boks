import { describe, expect, it } from "vitest";
import {
  authorBookFrom,
  authorBooksFrom,
  bookCoverPath,
  bookPath,
  booksPath,
  buyLabel,
  coverRatio,
  normalizeShopUrl,
  paragraphsOf,
  safeWebUrl,
  sellerForUrl,
  shelfRatio,
  shownOffer,
  slugFromTitle,
  workArtwork,
  workPath,
} from "./model";
import { forgetStageOpen, rememberStageOpen, stageWasOpened } from "./stage-return";
import { authorPathTarget } from "@/lib/boks/share-link";

const id = "9c0e1d2a-3b4c-4d5e-8f60-718293a4b5c6";
const bok = "0b00b000-0000-4000-8000-000000000001";
const zebra = { id: "zebrae", name: "«Зебра Е»", buyRu: "Купить в «Зебре Е»", buyEn: "Buy from Zebra E", hosts: ["zebrae.net"] };

const answer = {
  handle: "prokhorov",
  name: "Алексей Прохоров",
  photoVersion: 3,
  book: {
    id,
    slug: "veroslov",
    title: "Верослов",
    availability: "available",
    cover: { version: 2, width: 440, height: 683 },
    description: "Первый абзац.\r\n\r\nВторой\nс переносом.\n\n\n",
    quote: null,
    quoteCredit: "ignored without a quote",
    offers: [
      { id: "o1", url: "https://zebrae.net/product/689/", sellerId: "zebrae", sellerName: "«Зебра Е»", buyRu: "Купить в «Зебре Е»", buyEn: "Buy from Zebra E" },
      { id: "o2", url: "javascript:alert(1)" },
    ],
    works: [
      { id: bok, title: "азбука веры", slug: "azbuka-very-prokhorov", coverVersion: null, series: { storage: "link-only", key: "AbCdEfGhIjKlMnOpQrStUv" } },
      { id: "not-a-uuid", title: "broken" },
    ],
  },
};

describe("author books model", () => {
  it("reads one book defensively", () => {
    const data = authorBookFrom(answer)!;
    expect(data.handle).toBe("prokhorov");
    expect(data.book.offers).toHaveLength(1);
    expect(data.book.works).toHaveLength(1);
    expect(data.book.quoteCredit).toBeNull();
    expect(paragraphsOf(data.book.description)).toEqual(["Первый абзац.", "Второй\nс переносом."]);
  });

  it("drops a gallery entry without an address or title, and an unknown page", () => {
    const data = authorBooksFrom({ handle: "prokhorov", books: [answer.book, { id, slug: "Bad Slug", title: "x" }, { id: "x", slug: "a", title: "b" }] })!;
    expect(data.books.map((book) => book.slug)).toEqual(["veroslov"]);
    expect(authorBooksFrom(null)).toBeNull();
    expect(authorBooksFrom({ handle: "../etc", books: [] })).toBeNull();
  });

  it("keeps the shelf's preview pictures only when they are link-only store cards", () => {
    const card = "/l/AbCdEfGhIjKlMnOpQrStUv/f/prokhorov-books-share.jpg";
    const data = authorBooksFrom({ handle: "prokhorov", shareCard: "https://example.com/x-share.jpg", booksShareCard: card, books: [] })!;
    expect(data.booksShareCard).toBe(card);
    expect(data.shareCard).toBeNull();
  });

  it("keeps the shelf's loop only when it is a link-only store MP4", () => {
    const loop = "/l/AbCdEfGhIjKlMnOpQrStUv/f/malenkovlad-books-share.mp4";
    expect(authorBooksFrom({ handle: "malenkovlad", booksShareVideo: loop, books: [] })!.booksShareVideo).toBe(loop);
    expect(authorBooksFrom({ handle: "malenkovlad", booksShareVideo: "https://example.com/x-share.mp4", books: [] })!.booksShareVideo).toBeNull();
    expect(authorBooksFrom({ handle: "malenkovlad", booksShareVideo: "/l/AbCdEfGhIjKlMnOpQrStUv/f/x-share.jpg", books: [] })!.booksShareVideo).toBeNull();
    expect(authorBooksFrom({ handle: "malenkovlad", books: [] })!.booksShareVideo).toBeNull();
  });

  it("builds addresses", () => {
    expect(booksPath("prokhorov")).toBe("/@prokhorov/books");
    expect(bookPath("prokhorov", "veroslov")).toBe("/@prokhorov/books/veroslov");
    expect(bookCoverPath({ id, cover: { version: 2, width: 1, height: 1 } })).toBe(`/books/${id}/cover?v=2`);
    expect(bookCoverPath({ id, cover: null })).toBeNull();
    const work = authorBookFrom(answer)!.book.works[0];
    expect(workPath(work)).toBe("/b/azbuka-very-prokhorov");
    expect(workPath({ ...work, slug: null })).toBe(`/b/${bok}`);
    expect(workArtwork(work)).toBe("/l/AbCdEfGhIjKlMnOpQrStUv/f/cover.webp");
    expect(workArtwork({ ...work, series: null, coverVersion: 4 })).toBe(`/b/${bok}/cover.webp?v=4`);
    expect(workArtwork({ ...work, series: null })).toBeNull();
  });

  it("labels the buy button by its seller and hides it for an upcoming book", () => {
    const book = authorBookFrom(answer)!.book;
    expect(buyLabel(book.offers[0], "ru")).toBe("Купить в «Зебре Е»");
    expect(buyLabel(book.offers[0], "en")).toBe("Buy from Zebra E");
    expect(buyLabel({ buyRu: null, buyEn: null }, "ru")).toBe("Купить");
    expect(shownOffer(book)?.url).toBe("https://zebrae.net/product/689/");
    expect(shownOffer({ ...book, availability: "upcoming" })).toBeNull();
  });

  it("only ever links to web addresses", () => {
    expect(safeWebUrl("javascript:alert(1)")).toBeNull();
    expect(safeWebUrl("http://example.org")).toBe("http://example.org/");
    expect(safeWebUrl("http://example.org", { secure: true })).toBeNull();
  });

  it("makes an address from a title", () => {
    expect(slugFromTitle("Не одинокий рай")).toBe("ne-odinokiy-ray");
    expect(slugFromTitle("Монологи чувств и вещей")).toBe("monologi-chuvstv-i-veshchey");
    expect(slugFromTitle("Дорога длиною в сто двадцать семь лет и ещё немного сверху")).toBe("doroga-dlinoyu-v-sto-dvadtsat-sem-let-i-eshche");
    expect(slugFromTitle("а".repeat(80))).toBe("a".repeat(50));
    expect(slugFromTitle("Не/взрослые")).toBe("ne-vzroslye");
    expect(slugFromTitle("Ёлка, щука и Café")).toBe("elka-shchuka-i-cafe");
    expect(slugFromTitle("«»")).toBe("book");
    expect(slugFromTitle("а".repeat(80)).length).toBeLessThanOrEqual(50);
  });

  it("reads a shop link as an author types it and finds its seller", () => {
    expect(normalizeShopUrl("zebrae.net/product/689/")).toBe("https://zebrae.net/product/689/");
    expect(normalizeShopUrl("http://www.zebrae.net/product/1")).toBe("https://www.zebrae.net/product/1");
    expect(normalizeShopUrl("ftp://zebrae.net")).toBeNull();
    expect(normalizeShopUrl("not a link")).toBeNull();
    expect(normalizeShopUrl("   ")).toBeNull();
    expect(sellerForUrl("https://www.zebrae.net/product/689/", [zebra])?.id).toBe("zebrae");
    expect(sellerForUrl("https://shop.zebrae.net/x", [zebra])?.id).toBe("zebrae");
    expect(sellerForUrl("https://notzebrae.net/x", [zebra])).toBeNull();
  });
});

describe("author book addresses", () => {
  const target = (path: string) => authorPathTarget(new URL(`https://tryboks.com${path}`))?.pathname ?? null;
  it("serves the books under the author's address", () => {
    expect(target("/@prokhorov")).toBe("/a/prokhorov");
    expect(target("/@prokhorov/books")).toBe("/a/prokhorov/books");
    expect(target("/@prokhorov/books/")).toBe("/a/prokhorov/books");
    expect(target("/@prokhorov/books/veroslov")).toBe("/a/prokhorov/books/veroslov");
    expect(target("/@prokhorov/books/veroslov/extra")).toBeNull();
    expect(target("/@prokhorov/other")).toBeNull();
  });
  it("serves the визитка under the author's address", () => {
    expect(target("/@prokhorov/card")).toBe("/a/prokhorov/card");
    expect(target("/@prokhorov/card/")).toBe("/a/prokhorov/card");
    expect(target("/@prokhorov/card/materials")).toBe("/a/prokhorov/card/materials");
    expect(target("/@prokhorov/card/card.jpg")).toBeNull();
    expect(target("/@prokhorov/cards")).toBeNull();
  });
});

describe("back to the author page", () => {
  const memory = () => {
    const store = new Map<string, string>();
    return { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) };
  };
  it("keeps the curtain open for the same author, for half an hour", () => {
    const storage = memory();
    rememberStageOpen("Prokhorov", 1000, storage);
    expect(stageWasOpened("prokhorov", 2000, storage)).toBe(true);
    expect(stageWasOpened("vodennikov", 2000, storage)).toBe(false);
    expect(stageWasOpened("prokhorov", 1000 + 31 * 60 * 1000, storage)).toBe(false);
    forgetStageOpen(storage);
    expect(stageWasOpened("prokhorov", 2000, storage)).toBe(false);
  });
});

describe("one height for a shelf's covers", () => {
  const book = (width: number, height: number) => ({ cover: { version: 1, width, height } });

  it("takes a cover's width over its height, 13:20 without a cover", () => {
    expect(coverRatio(book(581, 918))).toBeCloseTo(0.633, 3);
    expect(coverRatio({ cover: null })).toBe(13 / 20);
  });

  it("shares the widest cover's ratio, so every cover stands as tall as that one", () => {
    // Маленко's shelf: «Электрические стихи» is nearly square.
    expect(shelfRatio([book(581, 918), book(594, 870), book(706, 1000), book(702, 846)])).toBeCloseTo(0.83, 2);
    expect(shelfRatio([book(600, 1000), { cover: null }])).toBe(13 / 20);
  });

  it("lets an album-shaped book stand shorter instead of shrinking the rest", () => {
    expect(shelfRatio([book(650, 1000), book(1400, 1000)])).toBe(0.85);
  });

  it("has a ratio for an empty shelf", () => {
    expect(shelfRatio([])).toBe(13 / 20);
  });
});
