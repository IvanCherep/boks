import { afterEach, describe, expect, it } from "vitest";
import { isBoksSeriesPiece } from "@/components/boks/cinema/series";
import { poemManifestFor, poemStoryIds, sandboxPoems } from "@/components/boks/poetry/poems";
import { readSeriesRegistry, setLiveSeries, setSeriesRegistry, type SeriesRegistry } from "@/components/boks/series/live-series";
import { fixtureRegistry } from "@/components/boks/series/registry-test-setup";
import { getBokArtwork, getBokPosterArtwork } from "@/components/boks/reader/bok-artwork";
import { seriesCollections, seriesPieceFor, seriesPieces, seriesShelfOrder, shelfRegistry } from "@/components/boks/series/series-catalogue";

const classic = seriesPieces().find((piece) => piece.format === "poem" && piece.storyId && poemManifestFor(piece.storyId)?.startsWith("/poetry/"))!;
const lion = seriesPieces().find((piece) => piece.format === "cinema")!;
const fresh = "0f0f0f0f-1111-4222-8333-444444444444";
const token = "AbcdefghijklmnopqrstuV";

const answer = {
  pieces: [
    { bokId: fresh, format: "poem", manifest: `/l/${token}/f/manifest.json`, language: "ru", title: "Новая", author: "Автор", cover: null, coverFocus: "50% 30%", seconds: 61.4, scenes: 7, moments: 0, premieredOn: "2026-12-02" },
    { bokId: classic.storyId, format: "poem", manifest: "/poetry/other/manifest.json", title: "moved" },
    { bokId: "not-a-uuid", format: "poem", manifest: `/l/${token}/f/manifest.json` },
    { bokId: "1f0f0f0f-1111-4222-8333-444444444444", format: "poem", manifest: "https://evil.example/manifest.json" },
    { bokId: "2f0f0f0f-1111-4222-8333-444444444444", format: "cinema", manifest: null, title: "cinema without code" },
  ],
  hidden: [lion.storyId, "nonsense"],
  sections: [
    { id: "night", title: "Ночь", storyIds: [fresh], from: "2026-12-01", until: null, position: 1 },
    { id: "author-someone", author: { handle: "someone", name: "Кто-то", photo: "/l/AbcdefghijklmnopqrstuV/f/p.webp" }, storyIds: null, from: "2000-01-01", position: 0 },
    { id: "Bad Id", storyIds: [] },
    { id: "evil", author: { handle: "x", photo: "https://evil.example/p.jpg" }, storyIds: null, from: "2000-01-01", position: 2 },
  ],
};

function use(registry: SeriesRegistry) {
  setSeriesRegistry(registry);
  setLiveSeries([]);
}

afterEach(() => use(fixtureRegistry()));

describe("the Series registry is the only list", () => {
  it("takes only well-formed pieces, hidden ids and sections", () => {
    const registry = readSeriesRegistry(answer);
    expect([...registry.pieces.keys()].sort()).toEqual([fresh, classic.storyId, "2f0f0f0f-1111-4222-8333-444444444444"].sort());
    expect([...registry.hidden]).toEqual([lion.storyId]);
    const piece = registry.pieces.get(fresh)!;
    expect(piece.cover).toBe(`/l/${token}/f/cover.webp`);
    expect(piece.durationSeconds).toBe(61);
    expect(registry.sections.map((section) => section.id)).toEqual(["night", "author-someone", "evil"]);
    expect(registry.sections[2].author).toBeUndefined();
    expect(registry.sections[1].author?.photo).toBe("/l/AbcdefghijklmnopqrstuV/f/p.webp");
    expect(readSeriesRegistry("garbage").pieces.size).toBe(0);
  });

  it("opens what it lists, and nothing it does not", () => {
    expect(poemManifestFor(classic.storyId)).toMatch(/^\/poetry\/[a-z0-9-]+\/manifest\.json$/);
    expect(isBoksSeriesPiece(lion.storyId)).toBe(true);
    expect(seriesPieceFor(fresh)).toBeNull();
    expect(poemManifestFor(fresh)).toBeNull();
  });

  it("follows the live answer over the build's snapshot", () => {
    use(readSeriesRegistry(answer));
    expect(poemManifestFor(classic.storyId)).toBe("/poetry/other/manifest.json");
    expect(poemManifestFor(fresh)).toBe(`/l/${token}/f/manifest.json`);
    expect(seriesPieceFor(fresh)?.title).toBe("Новая");
    expect(seriesCollections().map((collection) => collection.id)).toEqual(["night"]);
    expect(seriesShelfOrder()).toEqual(["author-someone", "night", "evil"]);
  });

  it("reads a hidden Series as an ordinary text", () => {
    use(readSeriesRegistry({ ...answer, pieces: [], hidden: [classic.storyId, lion.storyId] }));
    expect(poemManifestFor(classic.storyId)).toBeNull();
    expect(isBoksSeriesPiece(lion.storyId)).toBe(false);
    expect(seriesPieceFor(classic.storyId)).toBeNull();
  });

  it("keeps a hidden Series' picture as the bok's cover", () => {
    const other = "3f0f0f0f-1111-4222-8333-444444444444";
    use(readSeriesRegistry({
      ...answer, pieces: [], hidden: [classic.storyId],
      hiddenCovers: {
        [classic.storyId]: { cover: "/series/winter-morning.webp", coverFocus: "40% 30%" },
        [other]: { cover: "/series/not-hidden.webp" },
        [lion.storyId]: { cover: "https://evil.example/x.webp" },
      },
    }));
    expect(seriesPieceFor(classic.storyId)).toBeNull();
    expect(getBokArtwork({ id: classic.storyId })).toBe("/series/winter-morning.webp");
    expect(getBokPosterArtwork(classic.storyId)).toBe("/share/art/winter-morning.jpg");
    expect(getBokArtwork({ id: other })).toBeNull();
    expect(readSeriesRegistry({ ...answer, hidden: [lion.storyId], hiddenCovers: { [lion.storyId]: { cover: "https://evil.example/x.webp" } } }).hiddenCovers?.size).toBe(0);
  });

  it("draws each piece once on the shelf, none hidden, no cinema without code", () => {
    const registry = readSeriesRegistry(answer);
    const shelf = shelfRegistry([], registry);
    const ids = shelf.map((piece) => piece.storyId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(fresh);
    expect(ids).not.toContain(lion.storyId);
    expect(ids).not.toContain("2f0f0f0f-1111-4222-8333-444444444444");
    expect(shelfRegistry([], fixtureRegistry()).map((piece) => piece.storyId)).toEqual(seriesPieces().map((piece) => piece.storyId));
  });

  it("offers the sandbox every registered poem and the one with no bok", () => {
    expect(sandboxPoems()).toContain("/poetry/farewell-russia/manifest.json");
    expect(sandboxPoems().length).toBe(poemStoryIds().length + 1);
  });
});
