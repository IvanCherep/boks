import type { BookOffer } from "@/lib/boks/author-books/model";

/**
 * A shop's promo code under a book's buy button (designer's mock-up
 * "book.html", 2026-12-16): the discount, its terms, the code drawn in a
 * garland and a button that copies it.
 *
 * The codes live here, not in the database: a campaign is agreed with the shop
 * by the team, and each one ends by itself at `endsAt`. A book shows the promo
 * of the seller its buy button leads to (`book_sellers.id`), so every book of
 * every author sold there gets it, and an upcoming book, with no button, none.
 */
export type BookPromo = {
  code: string;
  sellerId: string;
  /** The first moment it is no longer shown: midnight in Moscow after the last day. */
  endsAt: string;
  /** The code drawn in a garland, 3:1, as `/books/<name>-<width>.webp`. */
  art: { name: string; widths: number[] };
  words: Record<"ru" | "en", { discount: string; terms: string }>;
};

export const bookPromos: BookPromo[] = [
  {
    // boks × «Зебра Е», winter 2026/27: 100 ₽ off one order (the letter of 2026-12-16).
    code: "boks2027",
    sellerId: "zebrae",
    endsAt: "2027-02-01T00:00:00+03:00",
    art: { name: "promo-boks2027", widths: [400, 800, 1200] },
    words: {
      ru: { discount: "−100 ₽ на заказ", terms: "Один раз до 31 января 2027" },
      en: { discount: "100 ₽ off your order", terms: "Once through January 31, 2027" },
    },
  },
];

/** The promo a book page shows beside this offer, or none. */
export function promoFor(offer: Pick<BookOffer, "sellerId"> | null, now = Date.now(), promos = bookPromos): BookPromo | null {
  if (!offer?.sellerId) return null;
  return promos.find((promo) => promo.sellerId === offer.sellerId && now < Date.parse(promo.endsAt)) ?? null;
}

export function promoArt(promo: Pick<BookPromo, "art">) {
  const path = (width: number) => `/books/${promo.art.name}-${width}.webp`;
  const widths = [...promo.art.widths].sort((a, b) => a - b);
  return {
    src: path(widths[widths.length - 1]),
    srcSet: widths.map((width) => `${path(width)} ${width}w`).join(", "),
  };
}
