import { describe, expect, it } from "vitest";
import type { SeriesCollection, SeriesPiece } from "@/components/boks/series/series-catalogue";
import { byPremiere, clockLabel, followedPieces, premiereHeading, premieres, premiereWeeks, sectionAuthors, splitHomeSections, weekStart, type DrawnSection } from "./home-data";

function piece(storyId: string, premieredOn: string, author = "Автор"): SeriesPiece {
  return { storyId, format: "poem", language: "ru", title: storyId, author, cover: "", coverFocus: "", durationSeconds: 60, scenes: 0, moments: 0, premieredOn } as SeriesPiece;
}
function section(id: string, pieces: SeriesPiece[], extra: Partial<SeriesCollection> = {}): DrawnSection {
  return { id, pieces, collection: { id, storyIds: pieces.map((p) => p.storyId), from: "2000-01-01", ...extra } as SeriesCollection };
}

describe("the home page's sections", () => {
  it("keeps living authors, the classics group and dated collections apart", () => {
    const drawn = [
      section("halloween", [piece("h", "2026-10-30")]),
      section("author-a", [piece("a", "2026-12-01")], { author: { handle: "a", name: "A", photo: null } }),
      section("blok", [piece("b", "2026-12-03")], { author: { handle: "blok", name: "Блок", photo: null }, groupStart: { id: "classics" } }),
      section("bely", [piece("c", "2026-12-03")], { author: { handle: "bely", name: "Белый", photo: null } }),
    ];
    const split = splitHomeSections(drawn);
    expect(split.collections.map((s) => s.id)).toEqual(["halloween"]);
    expect(split.authors.map((s) => s.id)).toEqual(["author-a"]);
    expect(split.groups.get("classics")?.map((s) => s.id)).toEqual(["blok", "bely"]);
  });
});

describe("the authors' shelves on the home page", () => {
  it("stand in the Series shelf's order: Studio's first, new authors at the bottom as they came", () => {
    const author = (handle: string, storyId: string, extra: Partial<SeriesCollection> = {}) =>
      section(`author-${handle}`, [piece(storyId, "2026-12-01")], { author: { handle, name: handle, photo: null }, ...extra });
    // The order `useSeriesShelf` arranges: listed sections, then newcomers oldest first, then the classics group.
    const drawn = [
      author("vodennikov", "v"), author("prokhorov", "p"), author("kubrin", "k"), author("antipov", "an"), author("ragimov", "r"),
      author("blok", "b", { groupStart: { id: "classics", title: "Классики" } }), author("esenin", "e"),
    ];
    const split = splitHomeSections(drawn);
    expect(split.authors.map((s) => s.collection.author?.handle)).toEqual(["vodennikov", "prokhorov", "kubrin", "antipov", "ragimov"]);
    expect(split.groups.get("classics")?.map((s) => s.collection.author?.handle)).toEqual(["blok", "esenin"]);
  });
});

describe("the classics when their poets' sections did not load", () => {
  it("are still the classics group, as one section without portraits", () => {
    const split = splitHomeSections([
      section("author-a", [piece("a", "2026-12-01")], { author: { handle: "a", name: "A", photo: null } }),
      section("classics", [piece("b", "2026-12-03"), piece("c", "2026-12-03")], { title: "Классики" }),
    ]);
    expect(split.groups.get("classics")?.flatMap((s) => s.pieces.map((p) => p.storyId))).toEqual(["b", "c"]);
    expect(split.collections).toEqual([]);
    expect(sectionAuthors(split.groups.get("classics") ?? [])).toEqual([]);
  });
});

describe("premieres", () => {
  it("are newest first, without the classics, ties in the shelf's order", () => {
    const list = [piece("old", "2026-11-01"), piece("x", "2026-12-10"), piece("classic", "2026-12-12"), piece("y", "2026-12-10")];
    expect(premieres(list, new Set(["classic"])).map((p) => p.storyId)).toEqual(["x", "y", "old"]);
    expect(byPremiere(list).map((p) => p.storyId)).toEqual(["classic", "x", "y", "old"]);
  });

  it("group by week, skip empty weeks and the future, and mark this week", () => {
    const weeks = premiereWeeks([piece("a", "2026-12-15"), piece("b", "2026-12-14"), piece("c", "2026-12-01"), piece("later", "2026-12-20")], "2026-12-16");
    expect(weeks.map((w) => [w.start, w.thisWeek, w.pieces.map((p) => p.storyId)])).toEqual([
      ["2026-12-14", true, ["a", "b"]],
      ["2026-11-30", false, ["c"]],
    ]);
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
  });

  it("name a past week by its days", () => {
    const [, past] = premiereWeeks([piece("a", "2026-12-15"), piece("b", "2026-12-04"), piece("c", "2026-12-01")], "2026-12-16");
    expect(premiereHeading(past, "ru", "На этой неделе", 2026)).toMatch(/^1\s?[–-]\s?4 декабря$/);
    const [current] = premiereWeeks([piece("a", "2026-12-15")], "2026-12-16");
    expect(premiereHeading(current, "ru", "На этой неделе", 2026)).toBe("На этой неделе");
    const [single] = premiereWeeks([piece("a", "2025-12-02")], "2026-12-16");
    expect(premiereHeading(single, "ru", "На этой неделе", 2026)).toBe("2 декабря 2025 г.");
  });
});

describe("from the authors a reader follows", () => {
  const authors = [
    section("author-a", [piece("a1", "2026-11-01"), piece("a2", "2026-12-01")], { author: { handle: "Prokhorov", name: "A", photo: null } }),
    section("author-b", [piece("b1", "2026-12-05")], { author: { handle: "b", name: "B", photo: "/b.webp" } }),
  ];
  it("shows nothing without follows, else their newest pieces", () => {
    expect(followedPieces(authors, new Set())).toEqual([]);
    expect(followedPieces(authors, new Set(["prokhorov"])).map((p) => p.storyId)).toEqual(["a2", "a1"]);
  });
  it("counts each author once", () => {
    expect(sectionAuthors([...authors, authors[1]])).toEqual([
      { handle: "Prokhorov", name: "A", photo: null, count: 2 },
      { handle: "b", name: "B", photo: "/b.webp", count: 1 },
    ]);
  });
});

describe("a length as a clock", () => {
  it("reads minutes and seconds, and nothing for an unknown length", () => {
    expect(clockLabel(37)).toBe("0:37");
    expect(clockLabel(725)).toBe("12:05");
    expect(clockLabel(0)).toBe("");
  });
});
