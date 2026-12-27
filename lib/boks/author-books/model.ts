import { linkOnlyCover } from "@/lib/boks/link-only";
import { ownCoverPath } from "@/lib/boks/own-cover";

/**
 * An author's printed books (`20261212200000_boks_author_books.sql`): what the
 * database answers, read defensively, and the small rules the pages share -
 * a cover's address, the buy button's words, a work's picture, a new book's
 * address. No React here, so the server pages and the cabinet use the same.
 */

export type BookAvailability = "available" | "upcoming";

export type BookCover = { version: number; width: number; height: number };

export type BookCard = {
  id: string;
  slug: string;
  title: string;
  availability: BookAvailability;
  cover: BookCover | null;
};

export type BookOffer = {
  id: string;
  url: string;
  sellerId: string | null;
  sellerName: string | null;
  buyRu: string | null;
  buyEn: string | null;
};

export type BookWork = {
  id: string;
  title: string;
  slug: string | null;
  coverVersion: number | null;
  series: { storage: "link-only" | "public"; key: string } | null;
};

export type Book = BookCard & {
  description: string | null;
  quote: string | null;
  quoteCredit: string | null;
  quoteUrl: string | null;
  offers: BookOffer[];
  works: BookWork[];
};

/** The author a book page names. */
export type BooksAuthor = { handle: string; name: string | null; photoVersion: number | null };
/** The shelf's own preview picture and loop and the author page's card, all from the link-only store. */
export type BooksShelfCards = { shareCard: string | null; booksShareCard: string | null; booksShareVideo: string | null };

export type AuthorBooks = BooksAuthor & BooksShelfCards & { books: BookCard[] };
export type AuthorBook = BooksAuthor & { book: Book };

export type BookSeller = { id: string; name: string; buyRu: string; buyEn: string; hosts: string[] };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9][a-z0-9-]{0,59}$/;
const handlePattern = /^[a-z0-9_.-]{1,40}$/i;
const shareCardPattern = /^\/l\/[A-Za-z0-9_-]{22,64}\/f\/[a-z0-9-]+-share\.(jpg|webp|gif)$/;
const shareCard = (value: unknown) => (typeof value === "string" && shareCardPattern.test(value) ? value : null);
const shareVideoPattern = /^\/l\/[A-Za-z0-9_-]{22,64}\/f\/[a-z0-9-]+-share\.mp4$/;
const shareVideo = (value: unknown) => (typeof value === "string" && shareVideoPattern.test(value) ? value : null);

type Raw = Record<string, unknown>;
const record = (value: unknown): Raw | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : null);
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);
const list = (value: unknown) => (Array.isArray(value) ? value : []);
const positive = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null);

/** Only a web address is ever put in an href. */
export function safeWebUrl(value: unknown, { secure = false } = {}): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && (secure || url.protocol !== "http:")) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function bookCardFrom(value: unknown): BookCard | null {
  const raw = record(value);
  if (!raw || typeof raw.id !== "string" || !uuid.test(raw.id)) return null;
  const slug = typeof raw.slug === "string" && slugPattern.test(raw.slug) ? raw.slug : null;
  const title = text(raw.title);
  if (!slug || !title) return null;
  const cover = record(raw.cover);
  const version = positive(cover?.version);
  const width = positive(cover?.width);
  const height = positive(cover?.height);
  return {
    id: raw.id.toLowerCase(),
    slug,
    title: title.trim(),
    availability: raw.availability === "upcoming" ? "upcoming" : "available",
    cover: version && width && height ? { version, width, height } : null,
  };
}

function offerFrom(value: unknown): BookOffer | null {
  const raw = record(value);
  const url = safeWebUrl(raw?.url, { secure: true });
  if (!raw || !url) return null;
  return {
    id: typeof raw.id === "string" ? raw.id : url,
    url,
    sellerId: text(raw.sellerId),
    sellerName: text(raw.sellerName),
    buyRu: text(raw.buyRu),
    buyEn: text(raw.buyEn),
  };
}

function workFrom(value: unknown): BookWork | null {
  const raw = record(value);
  if (!raw || typeof raw.id !== "string" || !uuid.test(raw.id) || !text(raw.title)) return null;
  const series = record(raw.series);
  const storage = series?.storage === "link-only" || series?.storage === "public" ? series.storage : null;
  const key = typeof series?.key === "string" && /^[A-Za-z0-9_/-]{3,80}$/.test(series.key) ? series.key : null;
  return {
    id: raw.id.toLowerCase(),
    title: String(raw.title).trim(),
    slug: typeof raw.slug === "string" && /^[a-z0-9-]{1,120}$/.test(raw.slug) ? raw.slug : null,
    coverVersion: positive(raw.coverVersion),
    series: storage && key ? { storage, key } : null,
  };
}

export function bookFrom(value: unknown): Book | null {
  const card = bookCardFrom(value);
  const raw = record(value);
  if (!card || !raw) return null;
  const quote = text(raw.quote);
  return {
    ...card,
    description: text(raw.description),
    quote: quote ? quote.trim() : null,
    quoteCredit: quote ? text(raw.quoteCredit)?.trim() ?? null : null,
    quoteUrl: quote ? safeWebUrl(raw.quoteUrl) : null,
    offers: list(raw.offers).map(offerFrom).filter((offer): offer is BookOffer => Boolean(offer)),
    works: list(raw.works).map(workFrom).filter((work): work is BookWork => Boolean(work)),
  };
}

function authorFrom(raw: Raw): BooksAuthor | null {
  const handle = typeof raw.handle === "string" && handlePattern.test(raw.handle) ? raw.handle : null;
  if (!handle) return null;
  return { handle, name: text(raw.name)?.trim() ?? null, photoVersion: positive(raw.photoVersion) };
}

export function authorBooksFrom(value: unknown): AuthorBooks | null {
  const raw = record(value);
  const author = raw && authorFrom(raw);
  if (!raw || !author) return null;
  return {
    ...author,
    shareCard: shareCard(raw.shareCard),
    booksShareCard: shareCard(raw.booksShareCard),
    booksShareVideo: shareVideo(raw.booksShareVideo),
    books: list(raw.books).map(bookCardFrom).filter((book): book is BookCard => Boolean(book)),
  };
}

export function authorBookFrom(value: unknown): AuthorBook | null {
  const raw = record(value);
  const author = raw && authorFrom(raw);
  const book = raw && bookFrom(raw.book);
  return author && book ? { ...author, book } : null;
}

// ------------------------------------------------------------------ addresses

/** The gallery of an author's books. */
export function booksPath(handle: string) {
  return `/@${handle}/books`;
}

/** One book. */
export function bookPath(handle: string, slug: string) {
  return `/@${handle}/books/${slug}`;
}

/**
 * A book's cover; the version in the address changes with every new cover.
 * `size`: a copy 540 (`s`) or 840 (`m`) px wide (`cover-sizes.ts`); without it
 * the stored original, for the enlarged cover and link cards.
 */
export function bookCoverPath(book: Pick<BookCard, "id" | "cover">, size?: "s" | "m"): string | null {
  if (!book.cover || !uuid.test(book.id)) return null;
  return `/books/${book.id}/cover?v=${book.cover.version}${size ? `&s=${size}` : ""}`;
}

/** A cover's width over its height; a book without one is drawn 13:20 (`.bk-binding__blank`). */
export function coverRatio(book: Pick<BookCard, "cover">): number {
  return book.cover ? book.cover.width / book.cover.height : 13 / 20;
}

/**
 * The ratio a shelf's covers share (2026-12-27): each cover stands as tall as
 * the widest one does across its whole column, so a row's covers start and end
 * on one line and a narrower book is narrower, as on a real shelf. Books differ
 * in format (130x165 mm beside 130x200 mm). An album-shaped book would shrink
 * every other one, so past 0.85 a cover fills its column and stands shorter.
 */
export function shelfRatio(books: Pick<BookCard, "cover">[]): number {
  return books.length ? Math.min(0.85, Math.max(...books.map(coverRatio))) : 13 / 20;
}

/** `srcSet` for a cover: both copies, and the original where it is wider still. */
export function bookCoverSrcSet(book: Pick<BookCard, "id" | "cover">): string | undefined {
  if (!book.cover || !uuid.test(book.id)) return undefined;
  const width = book.cover.width;
  const entries = [`${bookCoverPath(book, "s")} ${Math.min(540, width)}w`];
  if (width > 540) entries.push(`${bookCoverPath(book, "m")} ${Math.min(840, width)}w`);
  if (width > 840) entries.push(`${bookCoverPath(book)} ${width}w`);
  return entries.join(", ");
}

/** Where a work from the book opens: its short address when it has one. */
export function workPath(work: BookWork) {
  return `/b/${work.slug ?? work.id}`;
}

/**
 * A work's picture: its Series' cover, else its own picture; a classic's
 * registered artwork is looked up by the caller, which knows the registry.
 */
export function workArtwork(work: BookWork): string | null {
  if (work.series?.storage === "link-only") return linkOnlyCover(work.series.key);
  return ownCoverPath(work.id, work.coverVersion, "webp");
}

/** The description's paragraphs: separated by an empty line. */
export function paragraphsOf(description: string | null) {
  return (description ?? "")
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

/** The buy button: the seller's own words, else a plain "Buy". */
export function buyLabel(offer: Pick<BookOffer, "buyRu" | "buyEn">, language: "ru" | "en") {
  return (language === "ru" ? offer.buyRu : offer.buyEn) ?? (language === "ru" ? "Купить" : "Buy");
}

/** The offer a book page shows: none for a book not yet on sale. */
export function shownOffer(book: Pick<Book, "availability" | "offers">): BookOffer | null {
  return book.availability === "upcoming" ? null : (book.offers[0] ?? null);
}

// ------------------------------------------------------------------ the cabinet

const translit: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
  н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch",
  ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", і: "i", ї: "yi", є: "ye", ґ: "g",
};

/** A new book's address from its title: «Не одинокий рай» -> "ne-odinokiy-ray". */
export function slugFromTitle(title: string) {
  // Cyrillic first (й and ё whole), then accents off the Latin letters.
  const latin = Array.from(title.toLowerCase().normalize("NFC"))
    .map((character) => translit[character] ?? character)
    .join("")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");
  const whole = latin.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  // A long title is cut between words, not inside one.
  const space = whole.slice(0, 51).lastIndexOf("-");
  const cut = whole.length <= 50 ? whole : space > 0 ? whole.slice(0, space) : whole.slice(0, 50);
  const slug = cut.replace(/-+$/, "");
  return slug || "book";
}

/** What an author typed as a shop link, as an address: "zebrae.net/product/1" -> https://… */
export function normalizeShopUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed.replace(/^http:/i, "https:") : `https://${trimmed}`;
  const url = safeWebUrl(withScheme, { secure: true });
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.hostname.includes(".") && !parsed.username && !parsed.password ? url : null;
  } catch {
    return null;
  }
}

/** The seller a link belongs to, by the same host rule as the database (`boks_book_seller_for`). */
export function sellerForUrl(url: string, sellers: BookSeller[]): BookSeller | null {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
  return [...sellers]
    .sort((a, b) => a.id.localeCompare(b.id))
    .find((seller) => seller.hosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))) ?? null;
}
