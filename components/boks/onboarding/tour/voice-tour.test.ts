import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isLinkOnlyFile } from "@/lib/boks/link-only";
import { authors, nextPlace } from "./voice-authors";
import { at, records } from "./voice-excerpts";
import { joinWords } from "./voice-join";
import { chapters, nextChapter, swipedChapter } from "./voice-tour";

describe("the film", () => {
  it("keeps the order of the three voices", () => {
    expect([0, 11.03, 11.04, 19.01, 19.02, 25.5].map((time) => records[at(time)].handle))
      .toEqual(["vodennikov", "vodennikov", "prokhorov", "prokhorov", "sorokin", "sorokin"]);
  });
});

describe("the scenes", () => {
  it("end with the account", () => {
    expect(chapters).toEqual(["feed", "community", "events", "kids", "account"]);
    expect(nextChapter("feed", -1)).toBe("feed");
    expect(nextChapter("account", 1)).toBe("account");
  });
  it("give every author a turn in front", () => {
    let places = authors.map((_, index) => index);
    const front = new Set<string>();
    for (let turn = 0; turn < authors.length; turn++) {
      front.add(authors[places.indexOf(0)].handle);
      places = places.map((place) => nextPlace[place]);
    }
    expect(front.size).toBe(authors.length);
  });
  it("turn on a sideways swipe only", () => {
    expect(swipedChapter("community", -28, 8, 390)).toBe("community");
    expect(swipedChapter("community", -55, 80, 390)).toBe("community");
    expect(swipedChapter("community", -83, 12, 390)).toBe("events");
    expect(swipedChapter("community", 90, 9, 390)).toBe("feed");
  });
});

describe("what belongs to living authors", () => {
  it("is served from the closed folder under names it accepts", () => {
    for (const address of [...authors.map((author) => author.face), ...records.map((record) => record.image)]) {
      const match = /^\/l\/[A-Za-z0-9_-]{22}\/f\/(.+)$/.exec(address);
      expect(match, address).not.toBeNull();
      expect(isLinkOnlyFile(match![1]), address).toBe(true);
    }
  });
  it("is not in this repository", () => {
    expect(readdirSync(join(process.cwd(), "public/voices")).sort()).toEqual([
      "grain.svg", "invitation-night-1448.webp", "invitation-night-square-828.webp", "invitation-night-square.webp",
      "invitation-night.webp", "kids.svg", "letters.svg", "prelude.mp3", "start-share-malenko.jpg", "start-share.jpg", "winter.webp",
      "wordmark.svg",
    ]);
  });
});

describe("the sign-up", () => {
  it("is the real one, not the prototype's", () => {
    expect(`${joinWords.ru.emailHelp} ${joinWords.en.emailHelp}`).not.toMatch(/пример|sample/i);
    expect(readFileSync(join(process.cwd(), "components/boks/onboarding/tour/voice-join.tsx"), "utf8")).not.toMatch(/readOnly|demoCode/);
  });
});
