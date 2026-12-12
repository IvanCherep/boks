"use client";

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { setUiLanguagePreference, useMessages, useUiLanguage } from "@/components/boks/ui-language";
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
import { rememberStageOpen } from "@/lib/boks/author-books/stage-return";
import { booksShareUrl, russianShareUrl } from "@/lib/boks/share-link";
import { ShareLinkPair } from "@/components/boks/share/share-link-pair";
import { booksWords, type BooksWords } from "./words";

/**
 * An author's printed books (handoff "boks · Книги автора", 2026-12-12): the
 * gallery at `/@<handle>/books` and a page per book. Light paper apart from
 * the dark author page; a cover moves from the gallery into its book with a
 * cross-document view transition where the browser has one, and simply
 * appears everywhere else and with reduced motion. Plain links throughout,
 * so a new tab, a copied address and Back all work.
 */

/** Both pages opt in to the browser's own page-to-page transition; the matched cover morphs. */
const transitionStyle = `@view-transition{navigation:auto}
::view-transition-group(*){animation-duration:.36s;animation-timing-function:cubic-bezier(.25,.28,.21,1)}
::view-transition-old(root),::view-transition-new(root){animation-duration:.22s}
@media (prefers-reduced-motion:reduce){@view-transition{navigation:none}}`;

const coverName = (id: string) => ({ viewTransitionName: `bk-${id}` }) as CSSProperties;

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

function isGallery(referrer: URL, handle: string) {
  const path = referrer.pathname.toLowerCase().replace(/\/$/, "");
  return path === booksPath(handle.toLowerCase()) || path === `/a/${handle.toLowerCase()}/books`;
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

function LanguageSwitch({ w }: { w: BooksWords }) {
  const language = useUiLanguage();
  return (
    <button type="button" className="bk-language" aria-label={w.languageLabel} onClick={() => setUiLanguagePreference(language === "ru" ? "en" : "ru")}>
      {w.language}
    </button>
  );
}

function Shell({ back, tools, children }: { back: ReactNode; tools?: ReactNode; children: ReactNode }) {
  const w = useMessages(booksWords);
  return (
    <div className="bk">
      <style>{transitionStyle}</style>
      <header className="bk-top">
        {back}
        <a className="bk-brand" href="/" aria-label={w.home}>boks</a>
        <span className="bk-tools">
          <LanguageSwitch w={w} />
          {tools}
        </span>
      </header>
      {children}
    </div>
  );
}

function shownName(language: "ru" | "en", name: string | null, handle: string) {
  return name ? authorNameIn(language, name) : `@${handle}`;
}

// ------------------------------------------------------------------ gallery

export function BooksGallery({ data, handle }: { data: AuthorBooks | null; handle: string }) {
  const w = useMessages(booksWords);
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
        backThroughHistory(event, (referrer) => isAuthorPage(referrer, authorHandle));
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
            <a className="bk-author" href={authorHref} onClick={() => rememberStageOpen(authorHandle)}>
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
                <a className="bk-edition" href={bookPath(authorHandle, book.slug)}>
                  <Cover book={book} title={book.title} w={w} eager={index < 4} named />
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

function Cover({ book, title, w, eager = false, named = false, shown = "shelf" }: { book: BookCard; title: string; w: BooksWords; eager?: boolean; named?: boolean; shown?: keyof typeof coverSizes }) {
  // The smaller copies (`cover-sizes.ts`): the shelf of five books was 940 KB at full size.
  const src = bookCoverPath(book, shown === "book" ? "m" : "s");
  return (
    <span className="bk-binding" style={named ? coverName(book.id) : undefined}>
      {src && book.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} srcSet={bookCoverSrcSet(book)} sizes={coverSizes[shown]} alt={w.coverOf(title)} width={book.cover.width} height={book.cover.height}
          loading={eager ? "eager" : "lazy"} decoding="async" />
      ) : (
        <span className="bk-binding__blank" role="img" aria-label={w.coverOf(title)}><span>{title}</span></span>
      )}
    </span>
  );
}

// ------------------------------------------------------------------ one book

export function BookView({ data, handle, slug }: { data: AuthorBook | null; handle: string; slug: string }) {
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
    <a className="bk-icon" href={galleryHref} aria-label={w.backToBooks}
      onClick={(event) => backThroughHistory(event, (referrer) => isGallery(referrer, authorHandle))}>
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
  const cover = bookCoverPath(book);
  const paragraphs = paragraphsOf(book.description);

  return (
    <Shell back={back}>
      <main className="bk-book" data-slug={slug}>
        <div className="bk-spread">
          <div className="bk-artwork">
            {cover ? (
              <button ref={enlarge} type="button" className="bk-enlarge" aria-label={w.enlarge} onClick={() => setZoomed(true)}>
                <Cover book={book} title={book.title} w={w} eager named shown="book" />
              </button>
            ) : (
              <span className="bk-enlarge"><Cover book={book} title={book.title} w={w} eager named shown="book" /></span>
            )}
          </div>
          <div className="bk-description">
            <a className="bk-byline" href={`/@${authorHandle}`} onClick={() => rememberStageOpen(authorHandle)}>{name}</a>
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
