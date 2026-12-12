"use client";

import { useAuthorName } from "@/components/boks/author-name";
import { coverSrcSet, coverVariant } from "@/lib/boks/cover-variant";
import { Fragment, useEffect, useMemo, useState } from "react";
import type React from "react";
import { ArrowRight, Clock3, Languages, Loader2 } from "lucide-react";
import { authorSearchMessages } from "@/components/boks/author-search/author-search-content";
import { ReaderBookIcon as BookOpen, ReaderFilmIcon as Clapperboard, ReaderPlayIcon as Play, ReaderSearchIcon, ReaderUserIcon as UserRound } from "@/components/boks/reader/reader-icons";
import { BoksLogo } from "@/components/boks/reader/boks-logo";
import { useReaderPreferences } from "@/components/boks/reader-preferences";
import { loadSeriesBoks } from "@/components/boks/supabase-browser-data";
import { ReaderSheet, ReaderSheetHeader } from "@/components/boks/reader-sheet";
import { contentLanguageName } from "@/lib/i18n/content-languages";
import { defineMessages } from "@/lib/i18n/messages";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import {
  effectiveSeriesFilter, initialSeriesFilter, rememberSeriesFilter, seriesLanguages, storedSeriesFilter,
  activeCollections,
  arrangeSeriesShelf,
  groupShelfSections,
  liveCollections,
  withLivePieces,
  shelfSections,
  publishedSeriesShelf,
  seriesCollections,
  seriesPieces,
  shelfRegistry,
  seriesDurationLabel,
  type SeriesCollection,
  type SeriesPiece,
} from "@/components/boks/series/series-catalogue";
import { loadLiveSeries, useLiveSeries } from "@/components/boks/series/live-series";

/** A shelf card: half the reading column on a phone, a third of it from 560 px; the column stops at 680 px. */
const shelfCardSizes = "(max-width: 559px) calc(50vw - 18px), (max-width: 679px) calc(33vw - 16px), 212px";

/**
 * The series tab: every piece made in the new format, on one shelf.
 *
 * Deliberately not a catalogue. One piece leads - the newest the reader has
 * not heard - and the rest sit under it as small cards. All languages are
 * shown by default; the shelf's own language filter is independent of the feed.
 *
 * Opening a piece is the feed's business: it loads the boks, so the like,
 * the share and the aftertaste at the end are the same ones every boks has,
 * and opens it in its format. This component only draws and asks.
 */

/** Titles and bylines keep their own language. */
const seriesMessages = defineMessages({
  series: "boks series", start: "Play", again: "Again", opening: "Opening…", more: "All series",
  empty: "No series pieces in the selected languages yet.", emptyAction: "Change languages",
  account: "Account", feed: "Feed", seriesTab: "Series", newBadge: "new", tabs: "Sections", duration: "Duration",
}, { ru: {
  series: "boks series", start: "Слушать", again: "Ещё раз", opening: "Открываем…", more: "Все серии",
  empty: "Пока нет серий на выбранных языках.", emptyAction: "Изменить языки",
  account: "Аккаунт", feed: "Лента", seriesTab: "Серии", newBadge: "новое", tabs: "Разделы", duration: "Длительность",
} });
function useSeriesWords() { return useMessages(seriesMessages); }

/**
 * A collection's name, by its id in `seriesCollections`, and a line under it
 * only where the cards cannot say it: a poet's section is read by the poet,
 * and so is every author's own section from the database.
 * A name is written in Latin letters in English (`useAuthorName`).
 */
const collectionMessages = defineMessages({
  halloween: "Halloween",
  prokhorov: "Aleksey Prokhorov",
  prokhorovNote: "Read by the poet",
  "malyo-subbotina": "Darya Malyo-Subbotina",
  classics: "Classics",
  classicsNote: "In the poets' own voices",
  classicsMore: "More",
  position: "of",
  openAuthor: "open the author's page",
}, { ru: {
  halloween: "Хэллоуин",
  prokhorov: "Алексей Прохоров",
  prokhorovNote: "Читает автор",
  "malyo-subbotina": "Дарья Мальо-Субботина",
  classics: "Классики",
  classicsNote: "Голоса самих поэтов",
  classicsMore: "Подробнее",
  position: "из",
  openAuthor: "открыть страницу автора",
} });
// Классики (2026-12-03): the poets' own archive recordings, one section under the authors (`series_shelf_sections` key `classics`).
const collectionNotes: Partial<Record<string, "prokhorovNote" | "classicsNote">> = { prokhorov: "prokhorovNote", "malyo-subbotina": "prokhorovNote", classics: "classicsNote" };

type CatalogueAnswer = Map<string, { title: string; authorName: string }> | null;

const filterMessages = defineMessages({ title: "Series languages", hint: "Choose languages for this shelf. Until you choose, it shows the interface language.", all: "All languages", done: "Done" }, { ru: { title: "Языки серий", hint: "Выберите языки для этой полки. Пока вы не выбрали, показан язык интерфейса.", all: "Все языки", done: "Готово" } });

/** One answer per page: the shelf is opened and closed, the catalogue does not change under it. */
let catalogueAnswer: Promise<CatalogueAnswer> | null = null;

function loadCatalogueOnce() {
  catalogueAnswer ??= loadSeriesBoks(seriesPieces().map((piece) => piece.storyId)).catch(() => {
    catalogueAnswer = null;
    return null;
  });
  return catalogueAnswer;
}

export function SeriesView({
  heard,
  openingStoryId,
  onOpenPiece,
  onOpenSearch,
  onPiecesChanged,
  focusCollection = null,
  onOpenAuthor,
}: {
  readerLanguages: readonly string[];
  /** The section the page was opened on (`/series/<id>`): shown first, in every language. */
  focusCollection?: SeriesCollection["id"] | null;
  /** Opens a poet's author page from their section's header. */
  onOpenAuthor?: (handle: string, name: string) => void;
  heard: ReadonlySet<string>;
  /** The piece being loaded, so its card can say so. */
  openingStoryId: string | null;
  onOpenPiece: (piece: SeriesPiece) => void;
  /** The magnifier, top left as on the feed's cover: find an author. Settings live in You. */
  onOpenSearch: () => void;
  onOpenLanguages?: () => void;
  /** Actual hero-first visible order, empty until this language scope is ready. */
  onPiecesChanged?: (pieces: SeriesPiece[]) => void;
}) {
  const words = useSeriesWords();
  const { t, preferences } = useReaderPreferences();
  const filterWords = useMessages(filterMessages);
  const searchWords = useMessages(authorSearchMessages);
  const [filterOpen, setFilterOpen] = useState(false);
  const [languageFilter, setLanguageFilter] = useState<string[]>([]);
  // Until the reader chooses, the shelf follows the interface language.
  const interfaceLanguage = useUiLanguage();
  useEffect(() => { const timer = window.setTimeout(() => setLanguageFilter(initialSeriesFilter(storedSeriesFilter(), interfaceLanguage)), 0); return () => window.clearTimeout(timer); }, [interfaceLanguage]);
  const languageScope = [...languageFilter].sort().join(",");
  const [catalogue, setCatalogue] = useState<{ scope: string; answer: CatalogueAnswer } | null>(null);
  const [catalogueStatus, setCatalogueStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void loadCatalogueOnce().then((answer) => {
      if (live) { setCatalogue({ scope: languageScope, answer }); setCatalogueStatus(answer ? "ready" : "error"); }
    });
    return () => {
      live = false;
    };
  }, [attempt, languageScope]);

  // Authors' own sections, live from the database (`live-series.ts`): the
  // shelf waits for them so a section does not jump in under the reader.
  const live = useLiveSeries();
  useEffect(() => { void loadLiveSeries(); }, []);
  // Code, then the authors' sections, then the registry; none the team hid.
  const registry = useMemo(() => shelfRegistry(live.sections, live.registry), [live.sections, live.registry]);
  // The database answered for the live pieces already: published, with their titles.
  const answer = useMemo(() => {
    const base = catalogue?.answer;
    if (!base) return base ?? null;
    const merged = new Map(base);
    for (const section of live.sections) for (const piece of section.pieces) if (!merged.has(piece.storyId)) merged.set(piece.storyId, { title: piece.title, authorName: piece.author });
    // The registry offers only published boks too.
    for (const piece of live.registry.pieces.values()) if (!merged.has(piece.storyId)) merged.set(piece.storyId, { title: piece.title, authorName: piece.author });
    return merged;
  }, [catalogue, live.sections, live.registry]);
  const currentStatus = catalogue?.scope === languageScope && (live.ready || catalogueStatus === "error") ? catalogueStatus : "loading";
  const languages = useMemo(() => seriesLanguages(registry.filter(piece => answer?.has(piece.storyId))), [answer, registry]);
  const activeFilter = useMemo(() => effectiveSeriesFilter(languageFilter, languages.map(item => item.language)), [languageFilter, languages]);
  const shelf = useMemo(() => {
    return publishedSeriesShelf(currentStatus === "ready" ? answer : null, activeFilter, heard, registry);
  }, [answer, currentStatus, heard, activeFilter, registry]);
  // Read once: a shelf left open over midnight keeps the collections it opened with.
  const [today] = useState(() => new Date());
  const focusShelf = useMemo(
    () => (focusCollection ? publishedSeriesShelf(currentStatus === "ready" ? answer : null, [], heard, registry) : []),
    [focusCollection, answer, currentStatus, heard, registry]
  );
  const arranged = useMemo(
    () => arrangeSeriesShelf(shelf, groupShelfSections(shelfSections(liveCollections(live.sections), withLivePieces(activeCollections(today), live.sections))), focusCollection ? { id: focusCollection, shelf: focusShelf } : null),
    [shelf, today, focusCollection, focusShelf, live.sections]
  );
  function changeFilter(next: string[]) { const value = effectiveSeriesFilter(next, languages.map(item => item.language)); rememberSeriesFilter(value); setLanguageFilter(value); }
  useEffect(() => { onPiecesChanged?.(arranged.order); }, [onPiecesChanged, arranged]);

  const { lead, rest, collections } = arranged;

  return (
    <div
      className="series"
      role="region"
      aria-label={words.series}
      // The feed under this listens for swipes on the page; nothing done on
      // the shelf is a swipe through the feed.
      onTouchStart={stop}
      onTouchMove={stop}
      onTouchEnd={stop}
      onPointerDown={stop}
      onPointerUp={stop}
      onPointerMove={stop}
    >
      <header className="series__top">
        <button
          type="button"
          className="reader-account-trigger"
          onClick={onOpenSearch}
          aria-label={searchWords.title}
          aria-haspopup="dialog"
        >
          <ReaderSearchIcon size={23} />
        </button>
        <h1 className="series__mark" aria-label={words.series}>
          <BoksLogo series />
        </h1>
        <button type="button" className="reader-more" onClick={() => setFilterOpen(true)} aria-label={filterWords.title}>
          <Languages className="size-5" />
        </button>
      </header>

      <div className="series__scroll">

        {collections.map((collection) => (
          <Fragment key={collection.id}>
            {collection.collection.groupStart && <SeriesGroupHeading group={collection.collection.groupStart} />}
            <SeriesCollectionRow
              collection={collection.collection}
              pieces={collection.pieces}
              openingStoryId={openingStoryId}
              onOpenPiece={onOpenPiece}
              onOpenAuthor={onOpenAuthor}
            />
          </Fragment>
        ))}

        {lead && (
          <SeriesHero
            piece={lead}
            heard={heard.has(lead.storyId)}
            opening={openingStoryId === lead.storyId}
            busy={Boolean(openingStoryId)}
            onOpen={() => onOpenPiece(lead)}
          />
        )}

        {rest.length > 0 && (
          <SeriesShelf
            pieces={rest}
            openingStoryId={openingStoryId}
            onOpenPiece={onOpenPiece}
          />
        )}

        {currentStatus === "loading" && <p className="series-empty" role="status">{t("Loading series…", "Загружаем серии…")}</p>}
        {currentStatus === "error" && <div className="series-empty" role="alert"><p>{t("Series could not load.", "Не удалось загрузить серии.")}</p><button type="button" className="series-empty__action" onClick={() => { catalogueAnswer = null; setCatalogueStatus("loading"); setAttempt((value) => value + 1); }}>{t("Try again", "Попробовать снова")}</button></div>}
        {!lead && collections.length === 0 && currentStatus === "ready" && (
          <div className="series-empty">
            <p>{words.empty}</p>
            <button type="button" className="series-empty__action" onClick={() => setFilterOpen(true)}>
              {words.emptyAction}
            </button>
          </div>
        )}

      </div>
      {filterOpen && <ReaderSheet label={filterWords.title} onClose={() => setFilterOpen(false)} className="series-language-filter">
        <ReaderSheetHeader title={filterWords.title} label={filterWords.title} onClose={() => setFilterOpen(false)} />
        <p className="social-muted">{filterWords.hint}</p>
        <div className="series-language-filter__choices">
          <button type="button" aria-pressed={activeFilter.length === 0} onClick={() => changeFilter([])}>{filterWords.all}</button>
          {languages.map(({ language, count }) => <button type="button" key={language} aria-pressed={activeFilter.includes(language)} onClick={() => changeFilter(activeFilter.includes(language) ? activeFilter.filter(value => value !== language) : [...activeFilter, language])}>{contentLanguageName(language, preferences.locale)}<span>{count}</span></button>)}
        </div>
        <button type="button" className="you-wide-button" onClick={() => setFilterOpen(false)}>{filterWords.done}</button>
      </ReaderSheet>}
    </div>
  );
}

function stop(event: React.SyntheticEvent) {
  event.stopPropagation();
}

function SeriesDuration({ seconds }: { seconds: number }) {
  const { preferences } = useReaderPreferences();
  const label = seriesDurationLabel(seconds, preferences.locale);
  // A live section's card may not know its length: then it says nothing.
  if (!seconds) return null;
  return <span className="series-duration" aria-hidden="true"><Clock3 />{label}</span>;
}

function SeriesHero({
  piece,
  heard,
  opening,
  busy,
  onOpen,
}: {
  piece: SeriesPiece;
  heard: boolean;
  opening: boolean;
  busy: boolean;
  onOpen: () => void;
}) {
  const words = useSeriesWords();
  const authorName = useAuthorName();
  const { preferences } = useReaderPreferences();
  return (
    <button
      type="button"
      className={`series-hero${opening ? " is-opening" : ""}`}
      data-series-bok-id={piece.storyId}
      onClick={onOpen}
      disabled={busy}
      aria-label={`${piece.title}, ${authorName(piece.author)}. ${words.duration}: ${seriesDurationLabel(piece.durationSeconds, preferences.locale)}. ${opening ? words.opening : heard ? words.again : words.start}`}
    >
      {/* A plain image: the covers are already sized for the card, and this
          build has no image optimiser to hand them to. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="series-hero__art"
        src={piece.cover}
        alt=""
        style={{ objectPosition: piece.coverFocus }}
        // The first thing on the tab; it is worth asking for early.
        fetchPriority="high"
        decoding="async"
      />
      <span className="series-hero__glow" aria-hidden="true" />
      <span className="series-hero__veil" aria-hidden="true" />
      <SeriesDuration seconds={piece.durationSeconds} />
      <span className="series-hero__body">
        <span className="series-hero__meta">
          {authorName(piece.author)}
        </span>
        <span className="series-hero__title">{piece.title}</span>
        <span className="series-hero__cta" aria-hidden="true">
          {opening ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Play className="size-4" aria-hidden="true" />
          )}
        </span>
      </span>
    </button>
  );
}

function SeriesCollectionRow({
  collection,
  pieces,
  openingStoryId,
  onOpenPiece,
  onOpenAuthor,
}: {
  collection: SeriesCollection;
  pieces: readonly SeriesPiece[];
  openingStoryId: string | null;
  onOpenPiece: (piece: SeriesPiece) => void;
  onOpenAuthor?: (handle: string, name: string) => void;
}) {
  const words = useSeriesWords();
  const authorName = useAuthorName();
  const collectionWords = useMessages(collectionMessages);
  const { preferences } = useReaderPreferences();
  const id = collection.id;
  const title = authorName((collectionWords as Record<string, unknown>)[id] as string | undefined ?? collection.title ?? "");
  // An author's own section (from the database) is recorded in the Series recorder, in the author's voice.
  const noteKey = collectionNotes[id] ?? (collection.title ? "prokhorovNote" : undefined);
  const note = noteKey ? collectionWords[noteKey] : null;
  const author = collection.author ?? seriesCollections().find((entry) => entry.id === id)?.author;
  // Inside the button only phrasing content is allowed, so no h2 or p there.
  const linked = Boolean(author && onOpenAuthor);
  const Title = linked ? "span" : "h2";
  const Note = linked ? "span" : "p";
  const heading = (
    <>
      {author && (author.photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="series-collection__photo" src={author.photo} alt="" width={320} height={320} decoding="async" />
      ) : (
        <span className="series-collection__photo series-collection__photo--initial" aria-hidden="true">{authorName(author.name).trim().charAt(0).toUpperCase()}</span>
      ))}
      <span className="series-collection__name">
        <Title className="series-collection__title">{title}</Title>
        {note && <Note className="series-collection__note">{note}</Note>}
      </span>
    </>
  );
  return (
    <section className={`series-collection series-collection--${id}${collection.title ? " series-collection--live" : ""}`} aria-label={title}>
      {author && onOpenAuthor && linked ? (
        <header className="series-collection__head series-collection__head--author">
          <button type="button" className="series-collection__author-link" onClick={() => onOpenAuthor(author.handle, author.name)}
            aria-label={`${authorName(author.name)}: ${collectionWords.openAuthor}`}>
            {heading}
          </button>
        </header>
      ) : (
        <header className={`series-collection__head${author ? " series-collection__head--author" : ""}`}>{heading}</header>
      )}
      <ol className="series-collection__row">
        {pieces.map((piece, index) => {
          const opening = openingStoryId === piece.storyId;
          return (
            <li key={piece.storyId}>
              <button
                type="button"
                className={`series-collection__card${opening ? " is-opening" : ""}`}
                data-series-bok-id={piece.storyId}
                onClick={() => onOpenPiece(piece)}
                disabled={Boolean(openingStoryId)}
                aria-label={`${index + 1} ${collectionWords.position} ${pieces.length}. ${piece.title}, ${authorName(piece.author)}. ${words.duration}: ${seriesDurationLabel(piece.durationSeconds, preferences.locale)}. ${opening ? words.opening : words.start}`}
              >
                {/* The 540 px copy: a card is at most 260 CSS px (2x), 215 on a phone (2.5x at 3x). Cards off screen load as they come near. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="series-collection__art"
                  src={coverVariant(piece.cover, "s")}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  style={{ objectPosition: piece.coverFocus }}
                />
                <span className="series-collection__veil" aria-hidden="true" />
                <span className="series-collection__number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                {opening && <Loader2 className="series-collection__spinner size-4 animate-spin" aria-hidden="true" />}
                <SeriesDuration seconds={piece.durationSeconds} />
                <span className="series-collection__body">
                  <span className="series-collection__card-title">{piece.title}</span>
                  <span className="series-collection__author">{authorName(piece.author)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** The heading of a group of authors' sections (Классики), above the first of them. */
function SeriesGroupHeading({ group }: { group: { id: string; title?: string } }) {
  const collectionWords = useMessages(collectionMessages) as Record<string, string | undefined>;
  const authorName = useAuthorName();
  const title = authorName(collectionWords[group.id] ?? group.title ?? "");
  const note = collectionWords[`${group.id}Note`];
  // Классики (2026-12-12): the whole heading opens the «Говорят поэты» landing (`app/classics`); «Подробнее» to the right of the name says so.
  const landing = group.id === "classics" ? "/classics" : null;
  const more = collectionWords[`${group.id}More`];
  const inner = (
    <>
      <div className="series-group__row">
        <h2 className="series-group__title">{title}</h2>
        {landing && more && <span className="series-group__more">{more}<ArrowRight aria-hidden="true" /></span>}
      </div>
      {note && <p className="series-group__note">{note}</p>}
    </>
  );
  return (
    <header className={`series-group series-group--${group.id}`}>
      {landing ? <a className="series-group__link" href={landing}>{inner}</a> : inner}
    </header>
  );
}

function SeriesShelf({
  pieces,
  openingStoryId,
  onOpenPiece,
}: {
  pieces: readonly SeriesPiece[];
  openingStoryId: string | null;
  onOpenPiece: (piece: SeriesPiece) => void;
}) {
  const words = useSeriesWords();
  const authorName = useAuthorName();
  const { preferences } = useReaderPreferences();
  return (
    <section className="series-shelf">
      <h2 className="series-shelf__heading">{words.more}</h2>
      <ul className="series-shelf__grid">
        {pieces.map((piece) => {
          const opening = openingStoryId === piece.storyId;
          return (
            <li key={piece.storyId}>
              <button
                type="button"
                className={`series-card${opening ? " is-opening" : ""}`}
                data-series-bok-id={piece.storyId}
                onClick={() => onOpenPiece(piece)}
                disabled={Boolean(openingStoryId)}
                aria-label={`${piece.title}, ${authorName(piece.author)}. ${words.duration}: ${seriesDurationLabel(piece.durationSeconds, preferences.locale)}. ${opening ? words.opening : words.start}`}
              >
                <span className="series-card__preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="series-card__art"
                    src={piece.cover}
                    srcSet={coverSrcSet(piece.cover, "s")}
                    sizes={shelfCardSizes}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    style={{ objectPosition: piece.coverFocus }}
                  />
                  <span className="series-card__veil" aria-hidden="true" />
                  {opening && <span className="series-card__top"><Loader2 className="series-card__spinner size-4 animate-spin" aria-hidden="true" /></span>}
                  <SeriesDuration seconds={piece.durationSeconds} />
                </span>
                <span className="series-card__body">
                  <span className="series-card__title">{piece.title}</span>
                  <span className="series-card__author">{authorName(piece.author)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * The three sections of the reader, at the bottom of the screen.
 *
 * In the feed it belongs to the reader's controls and goes when they go - the
 * story owns the screen while it is read. On the shelf there is nothing to
 * read, so it stays.
 */
export function ReaderTabs({
  active,
  seriesIsNew,
  onFeed,
  onSeries,
  onYou,
  className = "",
  youHasNews = false,
}: {
  active: "feed" | "series" | "you";
  seriesIsNew: boolean;
  onFeed: () => void;
  onSeries: () => void;
  onYou?: () => void;
  className?: string;
  /** A dot on You: the reader profile waits to be filled in (ADR 0018). */
  youHasNews?: boolean;
}) {
  const words = useSeriesWords();
  const { t } = useReaderPreferences();
  return (
    <nav className={`reader-tabs ${className}`} aria-label={words.tabs}>
      <button
        type="button"
        className={`reader-tabs__tab${active === "feed" ? " is-active" : ""}`}
        aria-current={active === "feed" ? "page" : undefined}
        onClick={onFeed}
      >
        <BookOpen className="size-5" aria-hidden="true" />
        <span>{words.feed}</span>
      </button>
      <button
        type="button"
        className={`reader-tabs__tab reader-tabs__tab--series${active === "series" ? " is-active" : ""}`}
        aria-current={active === "series" ? "page" : undefined}
        onClick={onSeries}
      >
        <span className="reader-tabs__icon">
          <Clapperboard className="size-5" aria-hidden="true" />
          {seriesIsNew && <span className="reader-tabs__new">{words.newBadge}</span>}
        </span>
        <span className="reader-tabs__series-word">{words.seriesTab}</span>
      </button>
      {onYou && <button type="button" className={`reader-tabs__tab${active === "you" ? " is-active" : ""}`} aria-current={active === "you" ? "page" : undefined} onClick={onYou}><span className="reader-tabs__icon reader-tabs__icon--you"><UserRound className="size-5" aria-hidden="true" />{youHasNews && <span className="reader-tabs__dot" aria-hidden="true" />}</span><span>{t("You", "Вы")}</span>{youHasNews && <span className="sr-only">{t(": something new for you", ": для вас есть новое")}</span>}</button>}
    </nav>
  );
}
