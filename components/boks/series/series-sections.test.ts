import { describe, expect, it } from "vitest";
import { seriesSectionFromPath, seriesSectionPages } from "@/components/boks/series/series-sections";
import { groupShelfSections, seriesCollections } from "@/components/boks/series/series-catalogue";

describe("a series section's own address", () => {
  it("opens by its slug and its earlier address", () => {
    expect(seriesSectionFromPath("veroslov")?.collection).toBe("prokhorov");
    expect(seriesSectionFromPath("prokhorov")?.slug).toBe("veroslov");
    expect(seriesSectionFromPath("Veroslov")?.slug).toBe("veroslov");
  });

  it("still opens when a messenger glues the message onto the link", () => {
    expect(seriesSectionFromPath(encodeURIComponent("veroslovСлушайте"))?.slug).toBe("veroslov");
    expect(seriesSectionFromPath("veroslov.")?.slug).toBe("veroslov");
  });

  it("is nothing for another word", () => {
    for (const segment of ["", "nobody", "veroslovs", "veroslov-2", "halloween"]) expect(seriesSectionFromPath(segment), segment).toBeNull();
  });

  it("names a real section, and previews from link-only storage as a wide JPEG", () => {
    for (const page of seriesSectionPages) {
      expect(seriesCollections().map((collection) => collection.id)).toContain(page.collection);
      expect(page.share.image).toMatch(/^\/l\/[A-Za-z0-9_-]{22,}\/f\/[a-z0-9-]+-share\.jpg$/);
      expect(page.share.description.length).toBeLessThanOrEqual(200);
      expect(`${page.share.title} ${page.share.description}`).not.toMatch(/—/);
    }
  });
});

describe("groupShelfSections (Классики, 2026-12-03)", () => {
  const author = (handle: string, storyIds: string[]) => ({ id: `author-${handle}`, title: handle, storyIds, from: "2000-01-01", author: { handle, name: handle, photo: null } });
  const living = author("living", ["l1", "l2"]);
  const blok = author("blok", ["b1"]);
  const voloshin = author("voloshin", ["v1", "v2"]);
  const esenin = author("esenin", ["e1"]);
  const group = { id: "classics", title: "Классики", storyIds: ["b1", "e1", "v1", "v2"], from: "2000-01-01" };

  it("moves the group's authors to the end, in the group's order, under one heading", () => {
    const out = groupShelfSections([esenin, living, voloshin, group, blok]);
    expect(out.map((s) => s.id)).toEqual(["author-living", "author-blok", "author-esenin", "author-voloshin"]);
    expect(out[1].groupStart).toEqual({ id: "classics", title: "Классики" });
    expect(out[2].groupStart).toBeUndefined();
  });

  it("keeps the group as a section when the authors' sections are missing", () => {
    expect(groupShelfSections([living, group]).map((s) => s.id)).toEqual(["author-living", "classics"]);
  });
});
