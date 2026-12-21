import { describe, expect, it } from "vitest";
import { authorFromPath, authorPath, birthdayPath, bokPath, feedPath, homeSurfaceFromPath, homeSurfacePath, isBokPath, isStartPath, startPath } from "@/lib/boks/reader-address";

describe("the reader's sections", () => {
  it("opens the home page at / and at the shelf's old addresses", () => {
    expect(homeSurfaceFromPath("/")).toBe("home");
    expect(homeSurfaceFromPath("/series")).toBe("home");
    expect(homeSurfaceFromPath("/series/")).toBe("home");
    expect(homeSurfaceFromPath("/series/classics")).toBe("home");
  });

  it("keeps the home page under the introduction at /start", () => {
    expect(homeSurfaceFromPath(startPath)).toBe("home");
    expect(homeSurfaceFromPath(birthdayPath)).toBe("home");
    expect(homeSurfacePath("home")).toBe("/");
    expect(isStartPath("/start")).toBe(true);
    expect(isStartPath("/start/")).toBe(true);
    expect(isStartPath("/")).toBe(false);
    expect(isStartPath("/started")).toBe(false);
  });

  it("knows search, premieres, authors and the classics, and nothing else", () => {
    expect(homeSurfaceFromPath("/search")).toBe("search");
    expect(homeSurfaceFromPath("/premieres")).toBe("premieres");
    expect(homeSurfaceFromPath("/authors/")).toBe("authors");
    // The classic poets; their landing, `/classics`, is a page of its own.
    expect(homeSurfaceFromPath("/authors/classics")).toBe("classics");
    expect(homeSurfaceFromPath("/classics")).toBeNull();
    expect(homeSurfaceFromPath("/authors/blok")).toBeNull();
    expect(homeSurfaceFromPath(feedPath)).toBeNull();
    expect(homeSurfaceFromPath("/b/kosa-prokhorov")).toBeNull();
    expect(homeSurfaceFromPath("/@prokhorov")).toBeNull();
    expect(homeSurfaceFromPath("/author")).toBeNull();
  });

  it("gives each section one address", () => {
    expect(homeSurfacePath("home")).toBe("/");
    expect(homeSurfacePath("search")).toBe("/search");
    for (const surface of ["home", "search", "premieres", "authors", "classics"] as const) expect(homeSurfaceFromPath(homeSurfacePath(surface))).toBe(surface);
  });
});

describe("the address while reading", () => {
  it("names an author as /@handle and reads it back", () => {
    expect(authorPath("@prokhorov")).toBe("/@prokhorov");
    expect(authorFromPath("/@prokhorov")).toBe("prokhorov");
    expect(authorFromPath("/%40prokhorov")).toBeNull();
    expect(authorFromPath("/@pro/khorov")).toBeNull();
    expect(authorFromPath("/series")).toBeNull();
  });

  it("names a bok by its slug", () => {
    expect(bokPath("kosa-prokhorov")).toBe("/b/kosa-prokhorov");
    expect(isBokPath("/b/kosa-prokhorov")).toBe(true);
    expect(isBokPath("/b/kosa/image")).toBe(false);
    expect(isBokPath("/")).toBe(false);
  });
});
