import { describe, expect, it } from "vitest";
import { journeyAttribution } from "@/lib/boks/journey";
import { sharedBokTarget } from "@/lib/boks/shared-bok-redirect";

const id = "99ee280f-faf5-4026-99fc-9cbec9d79a2a";

describe("a visit through a shared link", () => {
  it("keeps the tracked link, the source and a sent line", () => {
    expect(sharedBokTarget({ id, search: "?link=msu", referrer: "https://vk.com/feed", hostname: "tryboks.com" })).toBe(
      `/?bok=${id}&from=share&ref=vk.com&link=msu`
    );
    expect(sharedBokTarget({ id, search: "?line=0123456789abcdef", referrer: "", hostname: "tryboks.com" })).toContain("line=0123456789abcdef");
  });

  it("does not call boks its own source, nor an unreadable referrer one", () => {
    expect(sharedBokTarget({ id, search: "?other=x", referrer: "https://tryboks.com/", hostname: "tryboks.com" })).toBe(`/?bok=${id}&from=share`);
    expect(sharedBokTarget({ id, search: "", referrer: "not a url", hostname: "tryboks.com" })).toBe(`/?bok=${id}&from=share`);
  });

  it("is counted as a visit to that bok", () => {
    const target = sharedBokTarget({ id, search: "?utm_source=tg", referrer: "https://t.me/", hostname: "tryboks.com" });
    expect(journeyAttribution(new URL(target, "https://tryboks.com").href, "https://t.me/")).toMatchObject({
      landing: "shared_bok", landingBokId: id, referrerHost: "t.me", utmSource: "tg",
    });
  });

  it("is the home page without an id", () => {
    expect(sharedBokTarget({ id: "", search: "", referrer: "", hostname: "tryboks.com" })).toBe("/");
  });
});
