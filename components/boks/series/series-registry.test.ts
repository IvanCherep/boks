import { afterEach, describe, expect, it } from "vitest";
import { isBoksSeriesPiece } from "@/components/boks/cinema/series";
import { poemManifestFor } from "@/components/boks/poetry/poems";
import { readSeriesRegistry, setLiveSeries, setSeriesRegistry, type SeriesRegistry } from "@/components/boks/series/live-series";
import { seriesPieceFor, seriesPieces, shelfRegistry } from "@/components/boks/series/series-catalogue";

const classic = seriesPieces.find((piece) => piece.format === "poem")!;
const lion = seriesPieces.find((piece) => piece.format === "cinema")!;
const fresh = "0f0f0f0f-1111-4222-8333-444444444444";
const token = "AbcdefghijklmnopqrstuV";

const answer = {
  pieces: [
    { bokId: fresh, format: "poem", manifest: `/l/${token}/f/manifest.json`, language: "ru", title: "Новая", author: "Автор", cover: null, coverFocus: "50% 30%", seconds: 61.4, scenes: 7, moments: 0, premieredOn: "2026-12-02" },
    { bokId: classic.storyId, format: "poem", manifest: "/poetry/other/manifest.json", title: "same id as code" },
    { bokId: "not-a-uuid", format: "poem", manifest: `/l/${token}/f/manifest.json` },
    { bokId: "1f0f0f0f-1111-4222-8333-444444444444", format: "poem", manifest: "https://evil.example/manifest.json" },
    { bokId: "2f0f0f0f-1111-4222-8333-444444444444", format: "cinema", manifest: null, title: "cinema without code" },
  ],
  hidden: [lion.storyId, "nonsense"],
};

function use(registry: SeriesRegistry) {
  setSeriesRegistry(registry);
  setLiveSeries([]);
}

afterEach(() => use(readSeriesRegistry(null)));

describe("the Series registry on the site", () => {
  it("takes only well-formed pieces and hidden ids", () => {
    const registry = readSeriesRegistry(answer);
    expect([...registry.pieces.keys()].sort()).toEqual([fresh, classic.storyId, "2f0f0f0f-1111-4222-8333-444444444444"].sort());
    expect([...registry.hidden]).toEqual([lion.storyId]);
    const piece = registry.pieces.get(fresh)!;
    expect(piece.cover).toBe(`/l/${token}/f/cover.webp`);
    expect(piece.durationSeconds).toBe(61);
    expect(readSeriesRegistry("garbage").pieces.size).toBe(0);
  });

  it("changes nothing until it answers", () => {
    expect(poemManifestFor(classic.storyId)).toBeTruthy();
    expect(isBoksSeriesPiece(lion.storyId)).toBe(true);
    expect(seriesPieceFor(fresh)).toBeNull();
  });

  it("keeps what code says for a piece code knows", () => {
    use(readSeriesRegistry(answer));
    expect(poemManifestFor(classic.storyId)).not.toBe("/poetry/other/manifest.json");
    expect(seriesPieceFor(classic.storyId)).toBe(classic);
  });

  it("opens a piece only the registry knows", () => {
    use(readSeriesRegistry(answer));
    expect(poemManifestFor(fresh)).toBe(`/l/${token}/f/manifest.json`);
    expect(seriesPieceFor(fresh)?.title).toBe("Новая");
  });

  it("reads a hidden Series as an ordinary text", () => {
    use(readSeriesRegistry({ pieces: [], hidden: [classic.storyId, lion.storyId] }));
    expect(poemManifestFor(classic.storyId)).toBeNull();
    expect(isBoksSeriesPiece(lion.storyId)).toBe(false);
    expect(seriesPieceFor(classic.storyId)).toBeNull();
  });

  it("draws each piece once on the shelf, none hidden, no cinema without code", () => {
    const registry = readSeriesRegistry(answer);
    const shelf = shelfRegistry([], registry);
    const ids = shelf.map((piece) => piece.storyId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(fresh);
    expect(ids).not.toContain(lion.storyId);
    expect(ids).not.toContain("2f0f0f0f-1111-4222-8333-444444444444");
    expect(shelf.find((piece) => piece.storyId === classic.storyId)).toBe(classic);
    expect(shelfRegistry([], readSeriesRegistry(null)).map((piece) => piece.storyId)).toEqual(seriesPieces.map((piece) => piece.storyId));
  });
});
