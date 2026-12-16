import { describe, expect, it } from "vitest";
import { bookPromos, promoArt, promoFor } from "./promo";

const zebrae = { sellerId: "zebrae" };
const moscow = (iso: string) => Date.parse(`${iso}+03:00`);

describe("book promo codes", () => {
  it("shows boks2027 beside a «Зебра Е» offer through 31 January 2027, Moscow time", () => {
    expect(promoFor(zebrae, moscow("2026-12-16T12:00:00"))?.code).toBe("boks2027");
    expect(promoFor(zebrae, moscow("2027-01-31T23:59:59"))?.code).toBe("boks2027");
    expect(promoFor(zebrae, moscow("2027-02-01T00:00:00"))).toBeNull();
  });

  it("shows nothing for another shop, an offer with no known seller, or no offer", () => {
    const now = moscow("2026-12-20T12:00:00");
    expect(promoFor({ sellerId: "ozon" }, now)).toBeNull();
    expect(promoFor({ sellerId: null }, now)).toBeNull();
    expect(promoFor(null, now)).toBeNull();
  });

  it("serves the garland in every width it was cut, the widest as the fallback", () => {
    const art = promoArt(bookPromos[0]);
    expect(art.src).toBe("/books/promo-boks2027-1200.webp");
    expect(art.srcSet).toBe("/books/promo-boks2027-400.webp 400w, /books/promo-boks2027-800.webp 800w, /books/promo-boks2027-1200.webp 1200w");
  });

  it("has words in both interface languages", () => {
    for (const promo of bookPromos) {
      for (const language of ["ru", "en"] as const) {
        expect(promo.words[language].discount).not.toBe("");
        expect(promo.words[language].terms).not.toBe("");
      }
    }
  });
});
