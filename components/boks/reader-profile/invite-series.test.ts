import { describe, expect, it } from "vitest";
import type { SeriesPiece } from "@/components/boks/series/series-catalogue";
import { inviteCandidates } from "./invite-series";

const piece = (storyId: string, language = "ru") => ({ storyId, language, title: storyId, author: "a", cover: "", coverFocus: "", format: "poem", durationSeconds: 1, scenes: 1, moments: 0, premieredOn: "2026-12-01" }) as SeriesPiece;

describe("Series to invite with", () => {
  const shelf = [piece("a"), piece("b"), piece("c"), piece("d"), piece("en-1", "en")];

  it("puts the reader's own liked Series first, in the order they liked them", () => {
    const order = inviteCandidates(shelf, ["c", "not-series", "a"], "ru").map((p) => p.storyId);
    expect(order.slice(0, 2)).toEqual(["c", "a"]);
    expect(new Set(order)).toEqual(new Set(["a", "b", "c", "d"]));
  });

  it("offers pieces in the interface language when there are any, all of them otherwise", () => {
    expect(inviteCandidates(shelf, [], "ru").map((p) => p.storyId)).not.toContain("en-1");
    expect(inviteCandidates(shelf, [], "de")).toHaveLength(5);
  });

  it("shuffles the rest", () => {
    const first = inviteCandidates(shelf, [], "ru", () => 0).map((p) => p.storyId);
    const last = inviteCandidates(shelf, [], "ru", () => 0.999).map((p) => p.storyId);
    expect(first).not.toEqual(last);
  });
});
