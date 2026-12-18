"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type React from "react";
import { Wordmark } from "@/components/boks/home/brand-mark";
import { useAuthorName } from "@/components/boks/author-name";
import { useReaderPreferences } from "@/components/boks/reader-preferences";
import { loadFollowedAuthors, searchBoks, searchBoksAuthors, type BokSearchResult } from "@/components/boks/supabase-browser-data";
import { getBokArtwork } from "@/components/boks/reader/bok-artwork";
import { coverVariant } from "@/lib/boks/cover-variant";
import { authorPath, homeSurfacePath, type HomeSurface } from "@/lib/boks/reader-address";
import { ReaderBookIcon, ReaderChevronIcon, ReaderChevronLeftIcon, ReaderCloseIcon, ReaderPlayIcon, ReaderSearchIcon } from "@/components/boks/reader/reader-icons";
import { SeriesLanguageSheet, useSeriesShelf } from "@/components/boks/series/series-view";
import type { SeriesCollection, SeriesPiece } from "@/components/boks/series/series-catalogue";
import { authorSearchTargetKey, type AuthorSearchResult } from "@/components/boks/author-search/author-search-controller";
import { AuthorCard, bokCount, inPageClick, Shelf, WorkCard } from "./home-cards";
import { clockLabel, followedPieces, premiereHeading, premieres, premiereWeeks, sectionAuthors, splitHomeSections, type DrawnSection } from "./home-data";
import { PromoBanner } from "./promo-banner";
import { useHomeWords } from "./home-words";
import { ThemeButton } from "./theme-button";

/**
 * The reader's pages that are not the feed (redesign v130, 2026-12-16): the
 * home page, the premieres, the authors and search. They are one surface over
 * the feed, the way the Series shelf was, so a piece opened here plays in the
 * same reader and ends with the same like, share and aftertaste.
 *
 * A Series piece opens with a choice: listen (the Series) or read the text.
 */
export type OpenMode = "listen" | "read";

export type HomeSurfaceProps = {
  surface: HomeSurface;
  heard: ReadonlySet<string>;
  focusCollection?: SeriesCollection["id"] | null;
  openingStoryId: string | null;
  signedIn: boolean;
  onPiecesChanged: (pieces: SeriesPiece[]) => void;
  /** A Series piece, how to open it, and the row it was in: what plays next. */
  onOpenPiece: (piece: SeriesPiece, mode: OpenMode, sequence: SeriesPiece[]) => void;
  /** A bok found by search that is not a Series piece: it opens in the feed. */
  onOpenBok: (bokId: string) => void;
  onOpenAuthor: (handle: string, name?: string) => void;
  onNavigate: (surface: HomeSurface) => void;
  /** Everything over the surface (dialogs, sheets) keeps it out of reach. */
  inert?: boolean;
  /** Under the You page the side column stays in reach (`readerNav`); the page itself does not. */
  navLive?: boolean;
  nav: React.ReactNode;
};

const classicsGroup = "classics";
const classicsLanding = "/classics";

/** Touches on these pages are never a swipe through the feed underneath. */
function stop(event: React.SyntheticEvent) {
  event.stopPropagation();
}

export function HomeSurfaceView(props: HomeSurfaceProps) {
  const { surface, heard, focusCollection = null, onPiecesChanged, inert = false, navLive = false, nav } = props;
  const words = useHomeWords();
  const shelf = useSeriesShelf({ heard, focusCollection, onPiecesChanged });
  const [choice, setChoice] = useState<{ piece: SeriesPiece; sequence: SeriesPiece[]; trigger: HTMLElement | null } | null>(null);
  const [languagesOpen, setLanguagesOpen] = useState(false);
  // A sheet belongs to the page it was opened on: Back, Forward or a section closes it.
  const [sheetsOn, setSheetsOn] = useState(surface);
  if (sheetsOn !== surface) {
    setSheetsOn(surface);
    setChoice(null);
    setLanguagesOpen(false);
  }
  const scroller = useRef<HTMLDivElement>(null);
  const sections = useMemo(() => splitHomeSections(shelf.arranged.collections as DrawnSection[]), [shelf.arranged.collections]);
  const classicIds = useMemo(() => new Set((sections.groups.get(classicsGroup) ?? []).flatMap((section) => section.pieces.map((piece) => piece.storyId))), [sections]);
  const newest = useMemo(() => premieres(shelf.shelf, classicIds), [shelf.shelf, classicIds]);

  // Each section starts at its top; the home page keeps its place while a piece plays over it.
  const shown = useRef(surface);
  useEffect(() => {
    if (shown.current === surface) return;
    shown.current = surface;
    scroller.current?.scrollTo({ top: 0 });
  }, [surface]);

  function open(piece: SeriesPiece, trigger: HTMLElement, sequence: SeriesPiece[]) {
    setChoice({ piece, sequence, trigger });
  }
  const context: SurfaceContext = { ...props, sections, classicIds, newest, open, shelfState: shelf };

  return (
    <div
      className="bx-surface"
      data-surface={surface}
      role="region"
      aria-label={surface === "home" ? words.homeTitle : surface === "search" ? words.searchTitle : surface === "premieres" ? words.premieres : surface === "classics" ? words.classics : words.authorsTitle}
      onTouchStart={stop}
      onTouchMove={stop}
      onTouchEnd={stop}
      onPointerDown={stop}
      onPointerUp={stop}
      onPointerMove={stop}
      inert={inert && !navLive || undefined}
    >
      {/* The sections first, as on screen: Tab reaches them before the page's cards. */}
      {nav}
      <div className="bx-surface__scroll" ref={scroller} inert={inert && navLive || undefined}>
        <div className="bx-shell">
          {surface === "home" && <HomePage context={context} onLanguages={() => setLanguagesOpen(true)} />}
          {surface === "premieres" && <PremieresPage context={context} />}
          {surface === "authors" && <AuthorsPage context={context} />}
          {surface === "classics" && <ClassicsPage context={context} />}
          {surface === "search" && <SearchPage context={context} />}
        </div>
      </div>
      {choice && (
        <WorkChoice
          piece={choice.piece}
          onClose={() => {
            const trigger = choice.trigger;
            setChoice(null);
            if (trigger?.isConnected) trigger.focus({ preventScroll: true });
          }}
          onChoose={(mode) => {
            const { piece, sequence } = choice;
            setChoice(null);
            props.onOpenPiece(piece, mode, sequence);
          }}
        />
      )}
      {languagesOpen && <SeriesLanguageSheet languages={shelf.languages} activeFilter={shelf.activeFilter} changeFilter={shelf.changeFilter} onClose={() => setLanguagesOpen(false)} />}
    </div>
  );
}

type SurfaceContext = HomeSurfaceProps & {
  sections: ReturnType<typeof splitHomeSections>;
  classicIds: ReadonlySet<string>;
  newest: SeriesPiece[];
  open: (piece: SeriesPiece, trigger: HTMLElement, sequence: SeriesPiece[]) => void;
  shelfState: ReturnType<typeof useSeriesShelf>;
};

/** Loading and failure, the same on every page that lists Series. */
function ShelfStatus({ context }: { context: SurfaceContext }) {
  const words = useHomeWords();
  if (context.shelfState.status === "loading") return <div className="bx-status" role="status"><span className="bx-status__pulse" aria-hidden="true" />{words.loading}</div>;
  if (context.shelfState.status === "error") return (
    <div className="bx-status" role="alert">
      <p>{words.failed}</p>
      <button type="button" className="bx-button" onClick={context.shelfState.retry}>{words.retry}</button>
    </div>
  );
  return null;
}

/** `lead`: how many cards open the first screen, their covers fetched at once. */
function WorkRow({ pieces, context, numbered = false, lead = 0 }: { pieces: SeriesPiece[]; context: SurfaceContext; numbered?: boolean; lead?: number }) {
  return pieces.map((piece, index) => (
    <WorkCard
      key={piece.storyId}
      piece={piece}
      index={index}
      numbered={numbered}
      lead={index < lead}
      opening={context.openingStoryId === piece.storyId}
      busy={context.openingStoryId !== null}
      onOpen={(chosen, trigger) => context.open(chosen, trigger, pieces)}
    />
  ));
}

/** An author's own shelf: the portrait and name lead to their page, then their pieces numbered. */
function AuthorShelf({ section, context, id }: { section: DrawnSection; context: SurfaceContext; id?: string }) {
  const authorName = useAuthorName();
  const words = useAuthorShelfWords();
  const author = section.collection.author!;
  const name = authorName(author.name);
  return (
    <Shelf
      className="bx-author-shelf"
      edgeControls
      headControls={section.pieces.length > 1}
      title={
        <a className="bx-author-shelf__link" href={authorPath(author.handle)} id={id} onClick={(event) => inPageClick(event, () => context.onOpenAuthor(author.handle, author.name))}>
          {author.photo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={author.photo} alt="" loading="lazy" decoding="async" />
            : <span className="bx-author-shelf__initial" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>}
          <span className="bx-author-shelf__meta">
            <span className="bx-author-shelf__name"><span>{name}</span><ReaderChevronIcon size={20} /></span>
            <span className="bx-author-shelf__reading">{words.readBy}</span>
          </span>
        </a>
      }
    >
      <WorkRow pieces={section.pieces} context={context} numbered />
    </Shelf>
  );
}

function useAuthorShelfWords() {
  const { t } = useReaderPreferences();
  return { readBy: t("Read by the author", "Читает автор") };
}

/** Handles of the authors the reader follows, for "From people you follow"; none for a guest. */
function useFollowedHandles(signedIn: boolean) {
  const [handles, setHandles] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    void loadFollowedAuthors()
      .then((authors) => { if (live) setHandles(new Set(authors.map((author) => author.authorHandle.toLowerCase()).filter(Boolean))); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [signedIn]);
  return signedIn ? handles : new Set<string>();
}

function HomePage({ context, onLanguages }: { context: SurfaceContext; onLanguages: () => void }) {
  const words = useHomeWords();
  const { t } = useReaderPreferences();
  const followed = useFollowedHandles(context.signedIn);
  const { sections, newest } = context;
  const latest = newest.slice(0, 12);
  const classics = useMemo(() => sections.groups.get(classicsGroup) ?? [], [sections]);
  const classicPieces = useMemo(() => classics.flatMap((section) => section.pieces), [classics]);
  const following = useMemo(() => followedPieces(sections.authors, followed), [sections.authors, followed]);
  const inside = useMemo(() => new Set(context.shelfState.arranged.collections.flatMap((section) => section.pieces.map((piece) => piece.storyId))), [context.shelfState.arranged.collections]);
  const loose = useMemo(() => context.shelfState.shelf.filter((piece) => !inside.has(piece.storyId) && !context.classicIds.has(piece.storyId)), [context.shelfState.shelf, inside, context.classicIds]);
  const focus = context.focusCollection ?? null;
  const ready = context.shelfState.status === "ready";

  // A section's own address (`/series/<id>`) scrolls to it once the shelf is drawn.
  useEffect(() => {
    if (!focus || !ready) return;
    const target = document.getElementById(`bx-section-${focus}`);
    target?.scrollIntoView({ block: "start" });
  }, [focus, ready]);

  return (
    <div className="bx-home">
      <div className="bx-home__brand">
        <span className="bx-home__mark" aria-hidden="true"><Wordmark /></span>
        <ThemeButton variant="icon" />
      </div>
      <h1 className="sr-only">{words.homeTitle}</h1>
      {!ready && <ShelfStatus context={context} />}
      {latest.length > 0 && (
        <Shelf title={words.latest} className="bx-shelf--new" edgeControls more={{ href: homeSurfacePath("premieres"), label: words.all, onClick: () => context.onNavigate("premieres") }}>
          <WorkRow pieces={latest} context={context} lead={3} />
        </Shelf>
      )}
      <PromoBanner />
      {/* The recordings lead to the classics' landing, «Говорят поэты» (/classics); the portraits to the poets' page. */}
      {classicPieces.length > 0 && (
        <Shelf
          title={<a className="bx-shelf__link" href={classicsLanding} aria-label={words.classicsLanding}>{words.classicsVoices}<ReaderChevronIcon size={22} /></a>}
          className="bx-shelf--wide bx-shelf--classics"
          more={{ href: classicsLanding, label: words.aboutClassics }}
        >
          <WorkRow pieces={classicPieces} context={context} />
        </Shelf>
      )}
      {classics.length > 0 && (
        <Shelf
          title={<a className="bx-shelf__link" href={homeSurfacePath("classics")} onClick={(event) => inPageClick(event, () => context.onNavigate("classics"))}>{words.classics}<ReaderChevronIcon size={22} /></a>}
          className="bx-shelf--portraits"
          headControls={false}
          more={{ href: homeSurfacePath("classics"), label: words.allClassics, onClick: () => context.onNavigate("classics") }}
        >
          {sectionAuthors(classics).map((author) => <AuthorCard key={author.handle} author={author} onOpen={context.onOpenAuthor} />)}
        </Shelf>
      )}
      {following.length > 0 && (
        <Shelf title={words.followed} className="bx-shelf--wide">
          <WorkRow pieces={following} context={context} />
        </Shelf>
      )}
      {sections.collections.map((section) => (
        <div key={section.id} id={`bx-section-${section.id}`}>
          <Shelf title={section.collection.title ?? words.collections}>
            <WorkRow pieces={section.pieces} context={context} />
          </Shelf>
        </div>
      ))}
      {sections.authors.length > 0 && (
        <div className="bx-author-shelves">
          {sections.authors.map((section) => (
            <div key={section.id} id={`bx-section-${section.id}`} className="bx-author-shelves__item">
              <AuthorShelf section={section} context={context} />
            </div>
          ))}
        </div>
      )}
      {loose.length > 0 && (
        <Shelf title={t("More Series", "Ещё Series")}>
          <WorkRow pieces={loose} context={context} />
        </Shelf>
      )}
      {ready && context.shelfState.languages.length > 1 && (
        <p className="bx-home__languages">
          <button type="button" className="bx-text-button" onClick={onLanguages}>{t("Series languages", "Языки Series")}</button>
        </p>
      )}
    </div>
  );
}

function PremieresPage({ context }: { context: SurfaceContext }) {
  const words = useHomeWords();
  const { preferences } = useReaderPreferences();
  // Read once: a page left open over midnight keeps its weeks.
  const [today] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  const weeks = useMemo(() => premiereWeeks(context.newest, today), [context.newest, today]);
  const all = useMemo(() => weeks.flatMap((week) => week.pieces), [weeks]);
  return (
    <div className="bx-page">
      <header className="bx-page__deck">
        <BackHome context={context} />
        <h1>{words.premieres}</h1>
        <p>{words.premieresLead}</p>
      </header>
      <ShelfStatus context={context} />
      {context.shelfState.status === "ready" && weeks.length === 0 && <p className="bx-muted">{words.empty}</p>}
      {weeks.map((week) => (
        <section key={week.start} className="bx-week" aria-labelledby={`bx-week-${week.start}`}>
          <h2 id={`bx-week-${week.start}`}>{premiereHeading(week, preferences.locale, words.thisWeek, Number(today.slice(0, 4)))}</h2>
          <div className="bx-grid">
            {week.pieces.map((piece) => (
              <WorkCard key={piece.storyId} piece={piece} opening={context.openingStoryId === piece.storyId} busy={context.openingStoryId !== null}
                onOpen={(chosen, trigger) => context.open(chosen, trigger, all)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function AuthorsPage({ context }: { context: SurfaceContext }) {
  const words = useHomeWords();
  const living = sectionAuthors(context.sections.authors);
  const classics = sectionAuthors(context.sections.groups.get(classicsGroup) ?? []);
  return (
    <div className="bx-page">
      <header className="bx-page__deck">
        <BackHome context={context} />
        <h1>{words.authorsTitle}</h1>
        <p>{words.authorsLead}</p>
      </header>
      <ShelfStatus context={context} />
      {living.length > 0 && <div className="bx-grid bx-grid--authors">{living.map((author) => <AuthorCard key={author.handle} author={author} onOpen={context.onOpenAuthor} />)}</div>}
      {classics.length > 0 && (
        <section className="bx-week">
          <div className="bx-shelf__head">
            <h2 className="bx-shelf__title">{words.classics}</h2>
            <div className="bx-shelf__tools"><a href={classicsLanding}>{words.allRecordings}</a></div>
          </div>
          <div className="bx-grid bx-grid--authors">{classics.map((author) => <AuthorCard key={author.handle} author={author} onOpen={context.onOpenAuthor} />)}</div>
        </section>
      )}
    </div>
  );
}

/** «‹ Главная» above a page's title, as in the design: the way back without the bar. */
function BackHome({ context }: { context: SurfaceContext }) {
  const words = useHomeWords();
  return <a className="bx-back" href={homeSurfacePath("home")} onClick={(event) => inPageClick(event, () => context.onNavigate("home"))}>
    <ReaderChevronLeftIcon size={19} />{words.backHome}
  </a>;
}

/** The classic poets, portraits as on «Авторы»; their landing («Говорят поэты») tells about the recordings. */
function ClassicsPage({ context }: { context: SurfaceContext }) {
  const words = useHomeWords();
  const classics = sectionAuthors(context.sections.groups.get(classicsGroup) ?? []);
  return (
    <div className="bx-page">
      <header className="bx-page__deck">
        <BackHome context={context} />
        <h1>{words.classics}</h1>
        <p>{words.classicsLead} <a className="bx-page__more" href={classicsLanding}>{words.aboutRecordings}<ReaderChevronIcon size={16} /></a></p>
      </header>
      <ShelfStatus context={context} />
      {context.shelfState.status === "ready" && classics.length === 0 && <p className="bx-muted">{words.empty}</p>}
      {classics.length > 0 && <div className="bx-grid bx-grid--authors">{classics.map((author) => <AuthorCard key={author.handle} author={author} onOpen={context.onOpenAuthor} />)}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ search

type SearchState =
  | { status: "idle" }
  | { status: "searching"; query: string }
  | { status: "done"; query: string; authors: AuthorSearchResult[]; boks: BokSearchResult[]; boksMore: boolean; failed: boolean };

/** Letters and digits only, the way the server reads a query: «, —» and spaces do not start a search. */
function searchTerms(query: string) {
  return (query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");
}

function useSearch(query: string) {
  const [state, setState] = useState<SearchState>({ status: "idle" });
  const terms = searchTerms(query);
  useEffect(() => {
    if (terms.replace(/\s/g, "").length < 2) {
      const timer = window.setTimeout(() => setState({ status: "idle" }), 0);
      return () => window.clearTimeout(timer);
    }
    const controller = new AbortController();
    const start = window.setTimeout(() => setState({ status: "searching", query: terms }), 0);
    // Typing is not a search per letter: the request waits for a pause.
    const timer = window.setTimeout(() => {
      const { signal } = controller;
      void Promise.allSettled([
        searchBoksAuthors(terms, { signal, limit: 8 }),
        searchBoks(terms, { signal, limit: 20 }),
      ]).then(([authors, boks]) => {
        if (signal.aborted) return;
        setState({
          status: "done",
          query: terms,
          authors: authors.status === "fulfilled" ? [...authors.value.results] : [],
          boks: boks.status === "fulfilled" ? boks.value.results : [],
          boksMore: boks.status === "fulfilled" && boks.value.hasMore,
          failed: authors.status === "rejected" && boks.status === "rejected",
        });
      });
    }, 220);
    return () => { window.clearTimeout(start); window.clearTimeout(timer); controller.abort(); };
  }, [terms]);
  return state;
}

/** The query's words marked in a result, as in the design (search.js `highlight`); ё and е match. */
function Marked({ text, terms }: { text: string; terms: string }) {
  const words = terms.split(" ").filter((word) => word.length > 1)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[ёе]/gi, "[её]"));
  if (!words.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(${words.join("|")})`, "giu"));
  return <>{parts.map((part, index) => index % 2 ? <mark key={index}>{part}</mark> : part)}</>;
}

type SearchKind = "all" | "authors" | "boks";

/**
 * The query stays while the tab lives: a reader who opens a result and comes
 * back finds the same results. Set only in the browser, on typing.
 */
let rememberedQuery = "";

function SearchPage({ context }: { context: SurfaceContext }) {
  const words = useHomeWords();
  const authorName = useAuthorName();
  const [query, setQueryState] = useState(rememberedQuery);
  const [kind, setKind] = useState<SearchKind>("all");
  const setQuery = (value: string) => { rememberedQuery = value; setQueryState(value); };
  const input = useRef<HTMLInputElement>(null);
  const state = useSearch(query);
  const pieces = useMemo(() => new Map(context.shelfState.registry.map((piece) => [piece.storyId, piece])), [context.shelfState.registry]);
  const shelfPieces = useMemo(() => new Map(context.shelfState.shelf.map((piece) => [piece.storyId, piece])), [context.shelfState.shelf]);
  const recommended = useMemo(() => context.newest.filter((piece) => !context.heard.has(piece.storyId)).slice(0, 12), [context.newest, context.heard]);
  const latestCover = context.newest[0]?.cover;
  const firstAuthor = context.sections.authors.find((section) => section.collection.author?.photo)?.collection.author;
  const classicCover = (context.sections.groups.get(classicsGroup) ?? []).flatMap((section) => section.pieces)[0]?.cover;

  // The field is ready to type in when the page opens, except on a touch
  // screen, where the keyboard would cover the page before it is seen.
  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches || rememberedQuery) return;
    input.current?.focus({ preventScroll: true });
  }, []);

  function openResult(result: BokSearchResult, trigger: HTMLElement) {
    const piece = shelfPieces.get(result.id) ?? pieces.get(result.id);
    if (piece) context.open(piece, trigger, [piece]);
    else context.onOpenBok(result.id);
  }

  const searching = state.status === "searching" || (state.status === "done" && state.query !== searchTerms(query));
  return (
    <div className="bx-page bx-search">
      <h1 className="bx-search__title">{words.searchTitle}</h1>
      <form className="bx-search__field" role="search" onSubmit={(event) => { event.preventDefault(); input.current?.blur(); }}>
        <ReaderSearchIcon size={22} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          name="q"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={100}
          value={query}
          placeholder={words.searchPlaceholder}
          aria-label={words.searchLabel}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && <button type="button" className="bx-search__clear" aria-label={words.clear} onClick={() => { setQuery(""); input.current?.focus(); }}><span><ReaderCloseIcon size={15} /></span></button>}
        {/* Once there is a query: all results, or only authors, or only boks (the design's «Все типы»). */}
        {state.status !== "idle" && <label className="bx-search__kind">
          <span className="sr-only">{words.searchKind}</span>
          <select value={kind} onChange={(event) => setKind(event.target.value as SearchKind)}>
            <option value="all">{words.kindAll}</option>
            <option value="authors">{words.authorsFound}</option>
            <option value="boks">{words.boksFound}</option>
          </select>
          <ReaderChevronIcon size={15} aria-hidden="true" />
        </label>}
      </form>

      {state.status === "idle" && (
        <>
          {/* The design's coloured tiles: a red one for premieres, green for authors, brown for the classics. */}
          <div className="bx-browse" role="group" aria-label={words.browse}>
            <a className="bx-browse__tile bx-browse__tile--premieres" href={homeSurfacePath("premieres")} aria-label={`${words.premieresCard}. ${words.premieresCardHint}`} onClick={(event) => inPageClick(event, () => context.onNavigate("premieres"))}>
              <span>{words.premieresCard}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {latestCover && <img src={coverVariant(latestCover, "t")} alt="" decoding="async" />}
            </a>
            <a className="bx-browse__tile bx-browse__tile--authors" href={homeSurfacePath("authors")} aria-label={`${words.authorsCard}. ${words.authorsCardHint}`} onClick={(event) => inPageClick(event, () => context.onNavigate("authors"))}>
              <span>{words.authorsCard}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {firstAuthor?.photo && <img src={firstAuthor.photo} alt="" decoding="async" />}
            </a>
            <a className="bx-browse__tile bx-browse__tile--classics" href={homeSurfacePath("classics")} aria-label={`${words.classicsCard}. ${words.classicsCardHint}`} onClick={(event) => inPageClick(event, () => context.onNavigate("classics"))}>
              <span>{words.classicsCard}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {classicCover && <img src={coverVariant(classicCover, "t")} alt="" decoding="async" />}
            </a>
          </div>
          {recommended.length > 0 && (
            <Shelf title={words.recommended} className="bx-shelf--wide">
              <WorkRow pieces={recommended} context={context} />
            </Shelf>
          )}
        </>
      )}

      <div aria-live="polite" aria-busy={searching}>
        {searching && state.status !== "done" && <p className="bx-muted bx-search__note">{words.searching}</p>}
        {state.status === "done" && (
          <div className={searching ? "bx-search__results is-stale" : "bx-search__results"}>
            {state.failed && <p className="bx-muted bx-search__note" role="alert">{words.searchFailed}</p>}
            {!state.failed && (kind === "boks" || state.authors.length === 0) && (kind === "authors" || state.boks.length === 0) && <p className="bx-muted bx-search__note">{words.nothingFound}</p>}
            {kind !== "boks" && state.authors.length > 0 && (
              <section className="bx-search__section">
                <h2>{words.authorsFound}</h2>
                <div className="bx-search__list">
                  {state.authors.map((author) => {
                    const target = author.target;
                    const handle = target.kind === "account" ? target.handle : target.accountHandle;
                    const byline = target.kind === "byline" ? target.byline : undefined;
                    const name = authorName(author.displayName);
                    return (
                      <a key={authorSearchTargetKey(target)} href={authorPath(handle)} onClick={(event) => inPageClick(event, () => context.onOpenAuthor(handle, byline))}>
                        <span className="bx-search__art bx-search__art--round">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {author.avatarUrl ? <img src={author.avatarUrl} alt="" loading="lazy" decoding="async" /> : <span aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>}
                        </span>
                        <span className="bx-search__copy"><strong><Marked text={name} terms={state.query} /></strong><small>@<Marked text={handle} terms={state.query} /></small></span>
                      </a>
                    );
                  })}
                </div>
              </section>
            )}
            {kind !== "authors" && state.boks.length > 0 && (
              <section className="bx-search__section">
                <h2>{words.boksFound}</h2>
                <div className="bx-search__list">
                  {state.boks.map((bok) => {
                    const piece = shelfPieces.get(bok.id) ?? pieces.get(bok.id);
                    const art = piece ? coverVariant(piece.cover, "t") : getBokArtwork({ id: bok.id, coverVersion: bok.coverVersion });
                    return (
                      <button key={bok.id} type="button" aria-haspopup={piece ? "dialog" : undefined} onClick={(event) => openResult(bok, event.currentTarget)}>
                        <span className="bx-search__art">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {art ? <img src={art} alt="" loading="lazy" decoding="async" /> : <span aria-hidden="true">{bok.title.trim().charAt(0).toUpperCase()}</span>}
                        </span>
                        <span className="bx-search__copy">
                          <strong className={bok.line ? "bx-search__line" : undefined}><Marked text={bok.line ?? bok.title} terms={state.query} /></strong>
                          <small>{bok.line ? `${authorName(bok.authorName)} · ${bok.title}` : <Marked text={authorName(bok.authorName)} terms={state.query} />}{piece && piece.durationSeconds > 0 ? ` · Series ${clockLabel(piece.durationSeconds)}` : ""}</small>
                        </span>
                        <ReaderChevronIcon size={18} aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ the choice

/**
 * Listen or read: the choice a Series piece opens with. A centred panel on a
 * computer, a sheet from the bottom on a phone. Esc, the close button and a
 * tap outside close it; focus stays inside while it is open.
 */
function WorkChoice({ piece, onClose, onChoose }: { piece: SeriesPiece; onClose: () => void; onChoose: (mode: OpenMode) => void }) {
  const words = useHomeWords();
  const authorName = useAuthorName();
  const dialog = useRef<HTMLDialogElement>(null);
  const length = clockLabel(piece.durationSeconds);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="bx-choice"
      aria-labelledby="bx-choice-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="bx-choice__panel">
        <header className="bx-choice__heading">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="bx-choice__cover" src={coverVariant(piece.cover, "t")} alt="" draggable={false} style={{ objectPosition: piece.coverFocus || undefined }} />
          <div>
            <h2 id="bx-choice-title">{piece.title}</h2>
            <p>{authorName(piece.author)}</p>
          </div>
          <button type="button" className="bx-icon-button bx-choice__close" aria-label={words.close} onClick={onClose} autoFocus><ReaderCloseIcon size={20} /></button>
        </header>
        <div className="bx-choice__actions">
          <button type="button" className="bx-choice__action bx-choice__action--listen" onClick={() => onChoose("listen")}>
            <ReaderPlayIcon size={21} /><span>{words.listen}</span>{length && <time>{length}</time>}
          </button>
          <button type="button" className="bx-choice__action bx-choice__action--read" onClick={() => onChoose("read")}>
            <ReaderBookIcon size={21} /><span>{words.read}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}

export { bokCount };
