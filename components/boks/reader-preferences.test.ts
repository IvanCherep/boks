import { describe, expect, it } from "vitest";
import { parseReaderPreferences } from "@/components/boks/reader-preferences";
import { bokShareUrl, posterUnits, wrapPosterText } from "@/components/boks/share-card-export";
import { authorShareUrl } from "@/lib/boks/share-link";

describe("device reading preferences", () => {
  it("bounds malformed local preferences without changing the content language", () => {
    expect(parseReaderPreferences({ locale: "fr", textScale: Infinity, lineHeight: -20 })).toEqual({ locale: "en", textScale: 1, lineHeight: 1.3 });
    expect(parseReaderPreferences({ locale: "ru", textScale: 9, lineHeight: 3 })).toEqual({ locale: "ru", textScale: 1.4, lineHeight: 2.1 });
    expect(parseReaderPreferences(null)).toEqual({ locale: "en", textScale: 1, lineHeight: 1.65 });
  });

  it("keeps every value saved before the redesign and steps by 5%", () => {
    // Saved by the old controls: size 85-135 % by tens, spacing 1.5 / 1.65 / 2.1.
    for (const textScale of [0.85, 0.95, 1, 1.05, 1.15, 1.25, 1.35]) expect(parseReaderPreferences({ textScale }).textScale).toBe(textScale);
    for (const lineHeight of [1.5, 1.65, 2.1]) expect(parseReaderPreferences({ lineHeight }).lineHeight).toBe(lineHeight);
    // Redesign v130: 80-140 % and 130-210 %, on a 5 % grid.
    expect(parseReaderPreferences({ textScale: 0.8, lineHeight: 1.3 })).toMatchObject({ textScale: 0.8, lineHeight: 1.3 });
    expect(parseReaderPreferences({ textScale: 1.1200000000000001, lineHeight: 1.7000000000000002 })).toMatchObject({ textScale: 1.1, lineHeight: 1.7 });
  });
});

describe("real bok share poster", () => {
  it("links to the individual bok with its encoded id", () => {
    expect(bokShareUrl({ id: "a/b ?" }, "http://localhost:3000")).toBe("http://localhost:3000/b/a%2Fb%20%3F");
    expect(bokShareUrl({ id: "cc7e3800-3567-42c1-ba08-8554a345e25c", slug: "kosa-prokhorov" }, "https://tryboks.com")).toBe("https://go.tryboks.com/b/kosa-prokhorov");
    expect(bokShareUrl({ id: "cc7e3800-3567-42c1-ba08-8554a345e25c", slug: null }, "https://tryboks.com")).toBe("https://go.tryboks.com/b/cc7e3800-3567-42c1-ba08-8554a345e25c");
    expect(authorShareUrl("@prokhorov", "https://tryboks.com")).toBe("https://go.tryboks.com/@prokhorov");
  });

  it("wraps long words and Cyrillic titles without losing their characters", () => {
    const context = { measureText: (value: string) => ({ width: Array.from(value).length * 10 }) as TextMetrics };
    const title = "Сверхдлинноеназвание и ещё один бок";
    const lines = wrapPosterText(context, title, 80);
    expect(lines.every((line) => context.measureText(line).width <= 80)).toBe(true);
    expect(lines.join("").replaceAll(" ", "")).toBe(title.replaceAll(" ", ""));
  });

  it("never ends a line on a short word or starts one with a dash", () => {
    const context = { measureText: (value: string) => ({ width: Array.from(value).length * 10 }) as TextMetrics };
    expect(wrapPosterText(context, "О доблестях, о подвигах, о славе…", 150)).toEqual(["О доблестях,", "о подвигах,", "о славе…"]);
    expect(posterUnits("Слава — в нас и с нами")).toEqual(["Слава —", "в нас", "и с нами"]);
    // A pair that cannot fit one line is parted rather than cut into letters.
    expect(wrapPosterText(context, "в Сверхдлинноеслово", 120)[0]).toBe("в");
  });
});
