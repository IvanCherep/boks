"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";
import { useAuthorName } from "@/components/boks/author-name";
import { coverVariant } from "@/lib/boks/cover-variant";
import { plural } from "@/lib/i18n/messages";
import { useReaderPreferences } from "@/components/boks/reader-preferences";
import { ReaderChevronIcon, ReaderChevronLeftIcon } from "@/components/boks/reader/reader-icons";
import type { SeriesPiece } from "@/components/boks/series/series-catalogue";
import { clockLabel, type ShelfAuthor } from "./home-data";
import { homeWords, useHomeWords } from "./home-words";

/** A plain click is the page's; one meant for a new tab or window is the browser's. */
export function inPageClick(event: React.MouseEvent<HTMLAnchorElement>, go: () => void) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  go();
}

/**
 * A Series piece as a poster: the cover, its length, the title and the
 * author. `numbered` is an author's own shelf (01, 02 … and the name in
 * small capitals); a plain card names the author in italics.
 */
export function WorkCard({ piece, index, numbered = false, lead = false, opening = false, busy = false, onOpen }: {
  piece: SeriesPiece;
  index?: number;
  numbered?: boolean;
  /** On the first screen: the cover is fetched at once, the first one before anything else. */
  lead?: boolean;
  opening?: boolean;
  busy?: boolean;
  onOpen: (piece: SeriesPiece, trigger: HTMLElement) => void;
}) {
  const authorName = useAuthorName();
  const words = useHomeWords();
  const length = clockLabel(piece.durationSeconds);
  return (
    <div className="bx-work">
      <button
        type="button"
        className={`bx-poster${opening ? " is-opening" : ""}`}
        data-series-bok-id={piece.storyId}
        disabled={busy}
        aria-haspopup="dialog"
        aria-label={`${piece.title}, ${authorName(piece.author)}${length ? `. ${words.length}: ${length}` : ""}`}
        onClick={(event) => onOpen(piece, event.currentTarget)}
      >
        {/* The 540 px copy: a card is at most about 264 CSS px wide. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverVariant(piece.cover, "s")}
          alt=""
          loading={lead ? "eager" : "lazy"}
          fetchPriority={lead && index === 0 ? "high" : undefined}
          decoding="async"
          style={{ objectPosition: piece.coverFocus || undefined }}
        />
        {numbered && index !== undefined && <span className="bx-poster__order" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>}
        {length && <span className="bx-poster__length" aria-hidden="true">{length}</span>}
        <span className="bx-poster__credit" aria-hidden="true">
          <span className="bx-poster__title">{piece.title}</span>
          <span className={numbered ? "bx-poster__byline bx-poster__byline--caps" : "bx-poster__byline"}>{authorName(piece.author)}</span>
        </span>
      </button>
    </div>
  );
}

/** How many boks, in words: "1 бок", "3 бока", "2 boks". */
export function bokCount(count: number, locale: string) {
  return locale === "ru"
    ? `${count} ${plural("ru", count, { one: "бок", few: "бока", many: "боков", other: "бока" })}`
    : `${count} ${count === 1 ? "bok" : "boks"}`;
}

/** An author as a round black-and-white portrait (every author photo is grayscale), a name and a count. */
export function AuthorCard({ author, onOpen }: { author: ShelfAuthor & { count: number }; onOpen: (handle: string, name: string) => void }) {
  const authorName = useAuthorName();
  const { preferences } = useReaderPreferences();
  const name = authorName(author.name);
  return (
    <a className="bx-author" href={`/@${author.handle}`} onClick={(event) => inPageClick(event, () => onOpen(author.handle, author.name))}>
      {author.photo
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={author.photo} alt="" loading="lazy" decoding="async" />
        : <span className="bx-author__initial" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>}
      <span className="bx-author__name">{name}</span>
      {author.count > 0 && <span className="bx-author__count">{bokCount(author.count, preferences.locale)}</span>}
    </a>
  );
}

/**
 * A shelf: a heading, an optional "all" link, and a row that scrolls
 * sideways. On a computer two arrows step it a screen at a time and fade at
 * either end; on a phone the row is swiped.
 */
export function Shelf({ title, heading = "h2", more, edgeControls = false, headControls = true, className = "", children }: {
  title: React.ReactNode;
  heading?: "h1" | "h2";
  more?: { href: string; label: string; onClick?: () => void };
  /** Arrows over the row's ends instead of beside the heading. */
  edgeControls?: boolean;
  headControls?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const words = useHomeWords();
  const measure = useCallback(() => {
    const row = rail.current;
    if (!row) return;
    const start = row.scrollLeft <= 2;
    const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
    setEdges((previous) => (previous.start === start && previous.end === end ? previous : { start, end }));
  }, []);
  useEffect(() => {
    const row = rail.current;
    if (!row) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [measure, children]);
  function step(direction: -1 | 1) {
    const row = rail.current;
    if (!row) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: direction * row.clientWidth * 0.9, behavior: reduced ? "auto" : "smooth" });
  }
  const Heading = heading;
  const arrows = (
    <>
      <button type="button" className="bx-icon-button" data-step="-1" aria-label={words.previous} disabled={edges.start} onClick={() => step(-1)}><ReaderChevronLeftIcon size={20} /></button>
      <button type="button" className="bx-icon-button" data-step="1" aria-label={words.next} disabled={edges.end} onClick={() => step(1)}><ReaderChevronIcon size={20} /></button>
    </>
  );
  return (
    <section className={`bx-shelf ${className}`}>
      <div className="bx-shelf__head">
        <Heading className="bx-shelf__title">{title}</Heading>
        <div className="bx-shelf__tools">
          {more && <a href={more.href} onClick={more.onClick ? (event) => inPageClick(event, more.onClick!) : undefined}>{more.label}</a>}
          {headControls && !edgeControls && !(edges.start && edges.end) && <div className="bx-rail-buttons">{arrows}</div>}
        </div>
      </div>
      <div className="bx-rail-frame">
        <div className="bx-rail" ref={rail} onScroll={measure}>{children}</div>
        {edgeControls && <div className="bx-rail-edges">{arrows}</div>}
      </div>
    </section>
  );
}

export { homeWords };
