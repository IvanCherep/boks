"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type SyntheticEvent } from "react";
import { flushSync } from "react-dom";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { authorNameIn } from "@/lib/i18n/latin-name";
import { authorPhotoPath } from "@/lib/boks/author/photo-path";
import { coverVariant } from "@/lib/boks/cover-variant";
import {
  bookCoverPath,
  bookCoverSrcSet,
  bookPath,
  booksPath,
  buyLabel,
  paragraphsOf,
  shownOffer,
  workArtwork,
  workPath,
  type AuthorBook,
  type AuthorBooks,
  type BookCard,
  type BookWork,
} from "@/lib/boks/author-books/model";
import { promoArt, promoFor, type BookPromo } from "@/lib/boks/author-books/promo";
import { forgetStageOpen, rememberStageOpen } from "@/lib/boks/author-books/stage-return";
import { booksShareUrl, russianShareUrl } from "@/lib/boks/share-link";
import { ShareLinkPair } from "@/components/boks/share/share-link-pair";
import { loadAuthorBook, loadAuthorBooks } from "@/lib/boks/author-books/load";
import { arrive, depart, settleFlight } from "./books-flight";
import { booksWords, type BooksWords } from "./words";

/**
 * An author's printed books (handoff "boks · Книги автора", 2026-12-12): the
 * gallery at `/@<handle>/books` and a page per book. Light paper apart from
 * the dark author page. Every link is a real address, so a new tab, a
 * copied link and a reload all work.
 *
 * Between the shelf and its books the reader stays in one document
 * (`BooksBrowser`): the cover flies to its place (`books-flight.ts`), the
 * next screen's data is fetched ahead on hover, touch or idle and kept for
 * the visit, and Back and Forward replay the move from memory. No
 * cross-document view transition: it took no taps while it ran and could
 * leave a cover hidden on a page restored by Back.
 */

/** Back by the browser's own history when the reader came from there, so its scroll and state return. */
function backThroughHistory(event: MouseEvent<HTMLAnchorElement>, cameFrom: (referrer: URL) => boolean) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  try {
    const referrer = new URL(document.referrer);
    if (referrer.origin === window.location.origin && cameFrom(referrer) && window.history.length > 1) {
      event.preventDefault();
      window.history.back();
    }
  } catch {
    // No referrer: the link goes where it says.
  }
}

function isAuthorPage(referrer: URL, handle: string) {
  const bare = handle.toLowerCase();
  const path = referrer.pathname.toLowerCase().replace(/\/$/, "");
  return path === `/@${bare}` || path === `/a/${bare}` || ((path === "" || path === "/") && referrer.searchParams.get("author")?.toLowerCase() === bare);
}

function Arrow() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5m6-6-6 6 6 6" /></svg>;
}

function ShareIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 4 19 8-19 8 4-8zm4 8h15" /></svg>;
}

/**
 * Share, as on the author page and a bok: a sheet with two links, for social
 * networks in Russia (tryboks.com) and international ones (go.tryboks.com,
 * which Telegram can reach), each opening the phone's own share sheet where
 * there is one and copying elsewhere (`ShareLinkPair`).
 */
/** The page's origin; the server renders the sheet closed, so its guess is never shown. */
function pageOrigin() {
  return typeof window === "undefined" ? "https://tryboks.com" : window.location.origin;
}

function useShareSheet() {
  const [open, setOpen] = useState(false);
  return { open, show: () => setOpen(true), hide: () => setOpen(false) };
}

function ShareSheet({ open, onClose, heading, title, url, book, w }: {
  open: boolean;
  onClose: () => void;
  heading: string;
  title: string;
  url: string;
  book?: BookCard;
  w: BooksWords;
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = sheet.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  const shown = russianShareUrl(url).replace(/^https?:\/\//, "").replace(/\?.*$/, "");
  return (
    <dialog ref={sheet} className="bk-sheet" aria-label={heading} onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      {open && (
        <div className="bk-sheet__body">
          <span className="bk-sheet__handle" aria-hidden="true" />
          <header className="bk-sheet__header">
            <h2>{heading}</h2>
            <button type="button" className="bk-icon" onClick={onClose} aria-label={w.close}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg>
            </button>
          </header>
          <div className="bk-sheet__what">
            {book && bookCoverPath(book) && book.cover && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={bookCoverPath(book, "s")!} alt="" width={book.cover.width} height={book.cover.height} />
            )}
            <div>
              <strong>{title}</strong>
              <span>{shown}</span>
            </div>
          </div>
          <ShareLinkPair url={url} share={{ title, onShared: onClose }} className="bk-sheet__pair" />
        </div>
      )}
    </dialog>
  );
}

/** The top bar and the screen; the page itself (`.bk`) belongs to `BooksBrowser`, which outlives screens. */
function Shell({ back, tools, children }: { back: ReactNode; tools?: ReactNode; children: ReactNode }) {
  const w = useMessages(booksWords);
  return (
    <>
      <header className="bk-top">
        {back}
        <a className="bk-brand" href="/" aria-label={w.home}>boks</a>
        {/* No language switch: the pages speak the language the reader already chose in boks. */}
        <span className="bk-tools">{tools}</span>
      </header>
      {children}
    </>
  );
}

function shownName(language: "ru" | "en", name: string | null, handle: string) {
  return name ? authorNameIn(language, name) : `@${handle}`;
}

// ------------------------------------------------------------------ gallery

function BooksGallery({ data, handle }: { data: AuthorBooks | null; handle: string }) {
  const w = useMessages(booksWords);
  const { firstScreen } = useContext(BooksVisit);
  const language = useUiLanguage();
  const sharing = useShareSheet();
  const authorHandle = data?.handle ?? handle;
  const authorHref = `/@${authorHandle}`;
  const name = shownName(language, data?.name ?? null, authorHandle);
  const photo = data ? authorPhotoPath(data.handle, data.photoVersion, "s") : null;

  const back = (
    <a className="bk-icon" href={authorHref} aria-label={w.backToAuthor}
      onClick={(event) => {
        rememberStageOpen(authorHandle);
        // The browser's Back only from the screen this visit began on: after a move it would land on a book.
        if (firstScreen) backThroughHistory(event, (referrer) => isAuthorPage(referrer, authorHandle));
      }}>
      <Arrow />
    </a>
  );

  return (
    <Shell back={back} tools={data && data.books.length > 0 ? (
      <button type="button" className="bk-icon" onClick={sharing.show} aria-label={w.shareBooks} title={w.share}><ShareIcon /></button>
    ) : null}>
      <main className="bk-library">
        <div className="bk-library__heading">
          <h1>{w.books}<span className="bk-dot">.</span></h1>
          {data && (
            <a className="bk-author" href={authorHref} onClick={() => forgetStageOpen()}>
              {photo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={photo} alt="" width={64} height={64} />
                : <span className="bk-author__monogram" aria-hidden="true">{Array.from(name.replace(/^@/, ""))[0]?.toUpperCase()}</span>}
              <span>{name}</span>
            </a>
          )}
        </div>
        {!data ? (
          <p className="bk-empty">{w.notFoundAuthor} <a href="/">{w.toBoks}</a></p>
        ) : data.books.length === 0 ? (
          <p className="bk-empty">{w.noBooks} <a href={authorHref}>{name}</a></p>
        ) : (
          <ul className="bk-shelf">
            {data.books.map((book, index) => (
              <li key={book.id}>
                <a className="bk-edition" href={bookPath(authorHandle, book.slug)} data-books-to={bookPath(authorHandle, book.slug)}>
                  <Cover book={book} title={book.title} w={w} eager={index < 4} />
                  <span className="bk-edition__name">
                    {book.title}
                    {book.availability === "upcoming" && <em className="bk-release">{w.upcoming}</em>}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
      {data && data.books.length > 0 && (
        <ShareSheet open={sharing.open} onClose={sharing.hide} heading={w.shareBooks} w={w}
          title={w.booksOf(name)} url={booksShareUrl(authorHandle, null, pageOrigin())} />
      )}
    </Shell>
  );
}

/** How wide a cover is shown: on the shelf (two columns on a phone, four on a computer) or on its own page. */
const coverSizes = {
  shelf: "(max-width: 700px) 46vw, (max-width: 1240px) 22vw, 270px",
  book: "(max-width: 850px) min(72vw, 420px), 420px",
};

function Cover({ book, title, w, eager = false, shown = "shelf" }: { book: BookCard; title: string; w: BooksWords; eager?: boolean; shown?: keyof typeof coverSizes }) {
  // The smaller copies (`cover-sizes.ts`): the shelf of five books was 940 KB at full size.
  const src = bookCoverPath(book, shown === "book" ? "m" : "s");
  return (
    <span className="bk-binding" data-book={book.id}>
      {src && book.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} srcSet={bookCoverSrcSet(book)} sizes={coverSizes[shown]} alt={w.coverOf(title)} width={book.cover.width} height={book.cover.height}
          // The book's own cover is the page: fetched first and painted with it, not after.
          loading={eager ? "eager" : "lazy"} decoding={shown === "book" ? "auto" : "async"} fetchPriority={shown === "book" ? "high" : undefined} />
      ) : (
        <span className="bk-binding__blank" role="img" aria-label={w.coverOf(title)}><span>{title}</span></span>
      )}
    </span>
  );
}

// ------------------------------------------------------------------ one book

/** The clipboard, else the old copy command (an http page, an older Safari). False when neither worked. */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const focused = document.activeElement as HTMLElement | null;
    const field = document.createElement("textarea");
    field.readOnly = true;
    // 16px: iOS zooms into a smaller field.
    field.style.cssText = "font-size:16px;position:fixed;left:0;top:0;opacity:0";
    field.value = text;
    document.body.appendChild(field);
    field.select();
    field.setSelectionRange(0, text.length);
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      field.remove();
      focused?.focus({ preventScroll: true });
    }
  }
}

/**
 * The shop's promo code under the buy button (`promo.ts`): the discount, its
 * terms, the code in a garland and one button to copy it. The whole block is
 * the button's target. Where nothing can be copied, the code is shown
 * selected, to copy by hand.
 */
function BookGift({ promo, language, w }: { promo: BookPromo; language: "ru" | "en"; w: BooksWords }) {
  const [state, setState] = useState<"copy" | "copied" | "manual">("copy");
  const manual = useRef<HTMLParagraphElement>(null);
  const request = useRef(0);
  const reset = useRef<number | undefined>(undefined);
  const words = promo.words[language];
  const art = promoArt(promo);

  useEffect(() => () => window.clearTimeout(reset.current), []);
  useEffect(() => {
    const code = manual.current;
    if (state !== "manual" || !code) return;
    code.focus({ preventScroll: true });
    window.getSelection()?.selectAllChildren(code);
  }, [state]);

  async function copy() {
    const mine = ++request.current;
    window.clearTimeout(reset.current);
    const copied = await copyText(promo.code);
    if (mine !== request.current) return;
    if (!copied) {
      setState("manual");
      return;
    }
    setState("copied");
    reset.current = window.setTimeout(() => setState("copy"), 2500);
  }

  return (
    <aside className={`bk-gift${state === "manual" ? " bk-gift--manual" : ""}`} aria-labelledby="bk-gift-heading">
      <div className="bk-gift__info">
        <h2 className="bk-gift__heading" id="bk-gift-heading">{words.discount}</h2>
        <p className="bk-gift__terms">{words.terms}</p>
      </div>
      <span className="bk-gift__art">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={art.src} srcSet={art.srcSet} sizes="(max-width: 700px) min(90vw, 320px), 400px"
          width={1200} height={400} alt={promo.code} draggable={false} decoding="async" />
      </span>
      <div className="bk-gift__control">
        <button type="button" className="bk-copy" onClick={copy} aria-label={w.copyPromoNamed(promo.code)}>
          {state === "copied" ? (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect width="12" height="14" x="8.5" y="7.5" rx="2" /><path d="M15.5 4.5v-.4a1.6 1.6 0 0 0-1.6-1.6H5a2 2 0 0 0-2 2v10A1.5 1.5 0 0 0 4.5 16H5" /></svg>
          )}
          <span aria-live="polite">{state === "copied" ? w.promoCopied : state === "manual" ? w.selectPromo : w.copyPromo}</span>
        </button>
        <p ref={manual} className="bk-gift__code" hidden={state !== "manual"} tabIndex={0}>{promo.code}</p>
      </div>
    </aside>
  );
}

function BookView({ data, handle, slug }: { data: AuthorBook | null; handle: string; slug: string }) {
  const w = useMessages(booksWords);
  const language = useUiLanguage();
  const sharing = useShareSheet();
  const [zoomed, setZoomed] = useState(false);
  const zoom = useRef<HTMLDialogElement>(null);
  const enlarge = useRef<HTMLButtonElement>(null);
  const authorHandle = data?.handle ?? handle;
  const galleryHref = booksPath(authorHandle);

  useEffect(() => {
    const dialog = zoom.current;
    if (!dialog) return;
    if (zoomed && !dialog.open) dialog.showModal();
    if (!zoomed && dialog.open) dialog.close();
  }, [zoomed]);

  const back = (
    <a className="bk-icon" href={galleryHref} aria-label={w.backToBooks} data-books-to={galleryHref} data-books-back="">
      <Arrow />
    </a>
  );

  if (!data) {
    return (
      <Shell back={back}>
        <main className="bk-book">
          <p className="bk-empty">{w.notFound} <a href={galleryHref}>{w.backToBooks}</a></p>
        </main>
      </Shell>
    );
  }

  const { book } = data;
  const name = shownName(language, data.name, authorHandle);
  const offer = shownOffer(book);
  const promo = promoFor(offer);
  const cover = bookCoverPath(book);
  const paragraphs = paragraphsOf(book.description);

  return (
    <Shell back={back}>
      <main className="bk-book" data-slug={slug}>
        <div className="bk-spread">
          <div className="bk-artwork">
            {cover ? (
              <button ref={enlarge} type="button" className="bk-enlarge" aria-label={w.enlarge} onClick={() => setZoomed(true)}>
                <Cover book={book} title={book.title} w={w} eager shown="book" />
              </button>
            ) : (
              <span className="bk-enlarge"><Cover book={book} title={book.title} w={w} eager shown="book" /></span>
            )}
          </div>
          <div className="bk-description">
            <a className="bk-byline" href={`/@${authorHandle}`} onClick={() => forgetStageOpen()}>{name}</a>
            <h1>{book.title}<span className="bk-dot">.</span></h1>
            {book.availability === "upcoming" && <p className="bk-release bk-release--book">{w.upcoming}</p>}
            <div className={`bk-purchase${offer ? " bk-purchase--buy" : ""}`}>
              {offer && (
                <a className="bk-buy" href={offer.url} target="_blank" rel="noopener noreferrer" aria-describedby="bk-shop-note">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8Zm3 0V6a3 3 0 0 1 6 0v2" /></svg>
                  <span>{buyLabel(offer, language)}</span>
                </a>
              )}
              <button type="button" className="bk-share" onClick={sharing.show} aria-label={w.shareBook} title={w.share}>
                <ShareIcon /><span>{w.share}</span>
              </button>
              {offer && <span id="bk-shop-note" hidden>{w.opensShop}</span>}
            </div>
            {promo && <BookGift key={`${book.id}:${promo.code}`} promo={promo} language={language} w={w} />}
            {(paragraphs.length > 0 || book.quote) && (
              <div className="bk-prose">
                {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
                {/* A quote with no description of its own is the book's description: plain text, its author signed below. */}
                {book.quote && paragraphs.length === 0 && (
                  <figure className="bk-blurb">
                    <p>{book.quote}</p>
                    {book.quoteCredit && (
                      <figcaption>
                        {book.quoteUrl
                          ? <a href={book.quoteUrl} target="_blank" rel="noopener noreferrer">{book.quoteCredit}</a>
                          : book.quoteCredit}
                      </figcaption>
                    )}
                  </figure>
                )}
                {book.quote && paragraphs.length > 0 && (
                  <figure className="bk-quote">
                    <blockquote>{book.quote}</blockquote>
                    {book.quoteCredit && (
                      <figcaption>
                        {book.quoteUrl
                          ? <a href={book.quoteUrl} target="_blank" rel="noopener noreferrer">{book.quoteCredit}</a>
                          : book.quoteCredit}
                      </figcaption>
                    )}
                  </figure>
                )}
              </div>
            )}
          </div>
        </div>
        {book.works.length > 0 && (
          <section className="bk-contents" aria-labelledby="bk-works">
            <h2 id="bk-works">{w.works}</h2>
            <ol>
              {book.works.map((work) => <WorkRow key={work.id} work={work} w={w} />)}
            </ol>
          </section>
        )}
        {cover && book.cover && (
          <dialog ref={zoom} className="bk-zoom" aria-label={book.title}
            onClose={() => { setZoomed(false); enlarge.current?.focus(); }}
            onClick={(event) => { if (event.target === event.currentTarget || (event.target as Element).tagName === "IMG") setZoomed(false); }}>
            {zoomed && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover} alt={w.coverOf(book.title)} width={book.cover.width} height={book.cover.height} />
            )}
            <button type="button" className="bk-icon" onClick={() => setZoomed(false)} aria-label={w.close}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg>
            </button>
          </dialog>
        )}
        <ShareSheet open={sharing.open} onClose={sharing.hide} heading={w.shareBook} w={w} book={book}
          title={`${book.title} · ${name}`} url={booksShareUrl(authorHandle, book.slug, pageOrigin())} />
      </main>
    </Shell>
  );
}

function WorkRow({ work, w }: { work: BookWork; w: BooksWords }) {
  const artwork = workArtwork(work);
  return (
    <li>
      <a className="bk-work" href={workPath(work)} aria-label={`${work.title}. ${w.openWork}`}>
        {artwork
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={coverVariant(artwork, "t")} alt="" width={64} height={64} loading="lazy" decoding="async" />
          : <span className="bk-work__letter" aria-hidden="true">{Array.from(work.title)[0]?.toUpperCase()}</span>}
        <span className="bk-work__title">{work.title}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11l9-5.5z" /></svg>
      </a>
    </li>
  );
}

// ------------------------------------------------------------------ moving between screens

export type BooksScreen =
  | { kind: "shelf"; path: string; handle: string; data: AuthorBooks | null }
  | { kind: "book"; path: string; handle: string; slug: string; data: AuthorBook | null };

/** What a screen needs to know about the visit: whether the reader is still on the screen they arrived at. */
const BooksVisit = createContext({ firstScreen: true });

/** `/@h/books[/slug]` (or the served `/a/h/books[/slug]`) as a handle and a slug. */
function placeOf(pathname: string): { handle: string; slug: string | null } | null {
  const match = /^\/(?:@|a\/)([^/]+)\/books(?:\/([^/]+))?\/?$/i.exec(pathname);
  if (!match) return null;
  try {
    return { handle: decodeURIComponent(match[1]).replace(/^@+/, "").toLowerCase(), slug: match[2] ? decodeURIComponent(match[2]).toLowerCase() : null };
  } catch {
    return null;
  }
}

/** Screens read this visit, by address; a failed read is forgotten so the next attempt asks again. */
const screens = new Map<string, Promise<BooksScreen | null>>();

function screenFor(path: string): Promise<BooksScreen | null> {
  const known = screens.get(path);
  if (known) return known;
  const place = placeOf(path);
  if (!place) return Promise.resolve(null);
  // The same public read as the server's, from the browser (people always browse tryboks.com: go. only redirects them).
  const reading: Promise<BooksScreen | null> = place.slug
    ? loadAuthorBook(place.handle, place.slug).then((data) => data && { kind: "book" as const, path, handle: place.handle, slug: place.slug!, data })
    : loadAuthorBooks(place.handle).then((data) => data && { kind: "shelf" as const, path, handle: place.handle, data });
  const settled = reading.catch(() => null).then((screen) => {
    if (!screen) screens.delete(path);
    return screen;
  });
  screens.set(path, settled);
  return settled;
}

const warmed = new Set<string>();

/** Fetches a cover ahead at the size its screen will ask for, so it is decoded before the move lands. */
function warmCover(book: BookCard, shown: keyof typeof coverSizes) {
  const src = bookCoverPath(book, shown === "book" ? "m" : "s");
  if (!src || warmed.has(src + shown)) return;
  warmed.add(src + shown);
  const image = new Image();
  image.decoding = "async";
  image.sizes = coverSizes[shown];
  const srcSet = bookCoverSrcSet(book);
  if (srcSet) image.srcset = srcSet;
  image.src = src;
  image.decode().catch(() => undefined);
}

function saveData() {
  return Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
}

/** Reads a screen ahead: its data, and for a book its cover. */
function warm(path: string) {
  if (saveData()) return;
  void screenFor(path).then((screen) => {
    if (screen?.kind === "book" && screen.data) warmCover(screen.data.book, "book");
  });
}

function titleOf(screen: BooksScreen, language: "ru" | "en") {
  const w = booksWords[language];
  if (screen.kind === "shelf") return screen.data ? `${shownName(language, screen.data.name, screen.data.handle)} · ${w.books}` : "boks";
  if (!screen.data) return "boks";
  return screen.data.name ? `${screen.data.name} · ${screen.data.book.title}` : screen.data.book.title;
}

const idle = (run: () => void) => {
  const queue = (window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
  if (queue) queue(run, { timeout: 2500 });
  else setTimeout(run, 1200);
};

/**
 * The shelf and its books as one place: both routes render it with the
 * screen they were asked for, and from there the reader moves between the
 * shelf and its books without leaving the document. Addresses stay real
 * (pushed to the history), Back and Forward of this visit replay the move,
 * and anything that is not this author's shelf or book is an ordinary link.
 * The router of the site never sees these entries: they are written with
 * the browser's own History and their popstate is taken first.
 */
export function BooksBrowser({ initial }: { initial: BooksScreen }) {
  const [screen, setScreen] = useState(initial);
  const language = useUiLanguage();
  const page = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const shown = useRef(screen);
  const serial = useRef(0);
  const scrolls = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    shown.current = screen;
  }, [screen]);

  const go = useCallback(async (path: string, traverse: boolean) => {
    const ticket = ++serial.current;
    const from = shown.current;
    if (from.path === path) return;
    const next = await screenFor(path);
    if (ticket !== serial.current) return;
    if (!next) {
      if (traverse) window.location.reload();
      else window.location.assign(path);
      return;
    }
    const opening = next.kind === "book";
    const book = opening ? (next.data as AuthorBook).book : from.kind === "book" ? from.data?.book : null;
    const main = page.current?.querySelector<HTMLElement>("main") ?? null;
    const source = book ? main?.querySelector<HTMLElement>(`[data-book="${book.id}"]`) ?? null : null;
    scrolls.current.set(from.path, window.scrollY);
    const departure = depart(main, source, opening ? next.path : from.path);

    if (!traverse) {
      History.prototype.pushState.call(window.history, { boksBooks: next.path, boksFrom: from.path }, "", next.path);
    }
    flushSync(() => setScreen(next));
    shown.current = next;
    window.scrollTo(0, opening ? 0 : (scrolls.current.get(next.path) ?? 0));

    const incoming = page.current?.querySelector<HTMLElement>("main") ?? null;
    const target = book ? incoming?.querySelector<HTMLElement>(`[data-book="${book.id}"]`) ?? null : null;
    if (target && !opening) {
      const { top, bottom } = target.getBoundingClientRect();
      if (bottom <= 0 || top >= window.innerHeight) target.scrollIntoView({ block: "center", behavior: "instant" });
    }
    if (departure) arrive(departure, target, incoming, layer.current, opening ? next.path : from.path, opening);
  }, []);

  useEffect(() => {
    screens.set(initial.path, Promise.resolve(initial));
    window.history.scrollRestoration = "manual";
    // Back and Forward between this author's shelf and books: ours, before the site's router hears of it.
    const onPop = (event: PopStateEvent) => {
      const place = placeOf(window.location.pathname);
      if (!place || place.handle !== shown.current.handle) return;
      event.stopImmediatePropagation();
      void go(place.slug ? bookPath(place.handle, place.slug) : booksPath(place.handle), true);
    };
    window.addEventListener("popstate", onPop, true);
    return () => {
      window.removeEventListener("popstate", onPop, true);
      settleFlight();
    };
  }, [go, initial]);

  useEffect(() => {
    document.title = titleOf(screen, language);
  }, [screen, language]);

  // Read the likely next screens while the reader looks: the first books of a shelf, or the shelf behind a book.
  useEffect(() => {
    if (saveData()) return;
    let cancelled = false;
    idle(() => {
      if (cancelled) return;
      if (screen.kind === "shelf") {
        for (const book of screen.data?.books.slice(0, 8) ?? []) void screenFor(bookPath(screen.handle, book.slug));
      } else if (screen.data) {
        void screenFor(booksPath(screen.handle));
        warmCover(screen.data.book, "shelf");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [screen]);

  const linkOf = (event: SyntheticEvent) => (event.target as Element).closest?.<HTMLAnchorElement>("a[data-books-to]") ?? null;

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = linkOf(event);
    const to = link?.dataset.booksTo;
    if (!link || !to) return;
    event.preventDefault();
    // Back to the screen this one was opened from: the browser's own Back, so history stays a line.
    if (link.dataset.booksBack !== undefined && (window.history.state as { boksFrom?: string } | null)?.boksFrom === to) {
      window.history.back();
      return;
    }
    void go(to, false);
  };

  const onLook = (event: SyntheticEvent) => {
    const to = linkOf(event)?.dataset.booksTo;
    if (to) warm(to);
  };

  return (
    <div className="bk" ref={page} onClick={onClick} onPointerOver={onLook} onFocus={onLook} onTouchStart={onLook}>
      <BooksVisit.Provider value={{ firstScreen: screen.path === initial.path }}>
        {screen.kind === "shelf"
          ? <BooksGallery key={screen.path} data={screen.data} handle={screen.handle} />
          : <BookView key={screen.path} data={screen.data} handle={screen.handle} slug={screen.slug} />}
      </BooksVisit.Provider>
      <div ref={layer} className="bk-flight" aria-hidden="true" />
    </div>
  );
}
