import { describe, expect, it } from "vitest";
import type { SeriesPiece } from "@/components/boks/series/series-catalogue";
import { birthday, birthdayWorks, isBirthday, selectBirthday, untilBirthdayChange } from "./birthday";
import type { DrawnSection } from "./home-data";

const piece = (storyId: string, title = storyId) => ({ storyId, title, author: birthday.name, coverFocus: "50% 40%" }) as SeriesPiece;
const section = (handle: string, pieces: SeriesPiece[]) => ({
  id: handle, pieces, collection: { id: handle, author: { handle, name: handle, photo: null } },
}) as unknown as DrawnSection;
const works = birthdayWorks.map((work) => piece(work.storyId));

describe("the birthday", () => {
  it("lasts 22 December 2026 by Moscow time, whatever the device's time zone", () => {
    expect(isBirthday(Date.parse("2026-12-21T20:59:59Z"))).toBe(false);
    expect(isBirthday(Date.parse("2026-12-21T21:00:00Z"))).toBe(true);
    expect(isBirthday(Date.parse("2026-12-22T20:59:59Z"))).toBe(true);
    expect(isBirthday(Date.parse("2026-12-22T21:00:00Z"))).toBe(false);
    expect(isBirthday(Date.parse("2027-12-22T12:00:00Z"))).toBe(false);
  });

  it("knows when to look again", () => {
    expect(untilBirthdayChange(birthday.startsAt - 5)).toBe(5);
    expect(untilBirthdayChange(birthday.endsAt - 7)).toBe(7);
    expect(untilBirthdayChange(birthday.endsAt)).toBeNull();
  });

  it("takes the four works in the scene's order and leaves the shelf as it was", () => {
    const shelf = [section("other", [piece("x")]), section("vodennikov", [piece("extra"), ...[...works].reverse()])];
    const before = JSON.stringify(shelf);
    const chosen = selectBirthday(shelf);
    expect(chosen?.pieces.map((item) => item.storyId)).toEqual(birthdayWorks.map((work) => work.storyId));
    expect(chosen?.pieces.map((item) => item.coverFocus)).toEqual(birthdayWorks.map((work) => work.coverFocus));
    expect(chosen?.section.id).toBe("vodennikov");
    expect(JSON.stringify(shelf)).toBe(before);
  });

  it("steps aside when the author or one work is not on the shelf", () => {
    expect(selectBirthday([section("other", works)])).toBeNull();
    expect(selectBirthday([section("vodennikov", works.slice(1))])).toBeNull();
  });
});
