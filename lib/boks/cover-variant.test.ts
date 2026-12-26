import { describe, expect, it } from "vitest";
import { coverSrcSet, coverVariant } from "./cover-variant";

describe("coverVariant", () => {
  it("names the smaller copy of a shelf or catalogue cover", () => {
    expect(coverVariant("/series/binsey-poplars.webp", "s")).toBe("/series/binsey-poplars.s.webp");
    expect(coverVariant("/covers/1299ae0a-d30f-4601-922b-3cbf1778d69e.webp", "t")).toBe("/covers/1299ae0a-d30f-4601-922b-3cbf1778d69e.t.webp");
  });
  it("names the smaller copy of a link-only cover", () => {
    expect(coverVariant("/l/AAAAAAAAAAAAAAAAAAAAAA/f/cover.webp", "s")).toBe("/l/AAAAAAAAAAAAAAAAAAAAAA/f/cover.s.webp");
  });
  it("leaves everything else alone", () => {
    for (const src of [
      "/series/x.webp?v=2",
      "/series/x.s.webp",
      "/series/x.jpg",
      "/poetry/x/scenes/01.webp",
      "https://tryboks.com/series/x.webp",
      "/l/AAAAAAAAAAAAAAAAAAAAAA/f/scene-01.webp",
      "/a/someone/photo?v=2&s=l",
    ])
      expect(coverVariant(src, "s")).toBe(src);
  });
  it("gives a srcSet only when there is a copy", () => {
    expect(coverSrcSet("/series/x.webp", "s")).toBe("/series/x.s.webp 540w, /series/x.webp 720w");
    const id = "1299ae0a-d30f-4601-922b-3cbf1778d69e";
    expect(coverSrcSet(`/covers/${id}-v3.webp`, "s")).toBe(`/covers/${id}-v3.s.webp 540w, /covers/${id}-v3.webp 941w`);
    expect(coverSrcSet("/poetry/x.webp", "s")).toBeUndefined();
    expect(coverSrcSet(null, "t")).toBeUndefined();
  });
});
