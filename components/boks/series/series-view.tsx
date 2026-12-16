"use client";

import { useEffect, useMemo, useState } from "react";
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
  seriesPieces,
  shelfRegistry,
  type SeriesCollection,
  type SeriesPiece,
} from "@/components/boks/series/series-catalogue";
import { loadLiveSeries, useLiveSeries } from "@/components/boks/series/live-series";

/**
 * The Series shelf's data, shared by every page of the reader that lists
 * Series (since the redesign of 2026-12-16 the shelf is drawn by the home
 * page, `components/boks/home`), and the sheet for the shelf's languages.
 *
 * Opening a piece is the feed's business: it loads the boks, so the like,
 * the share and the aftertaste at the end are the same ones every boks has,
 * and opens it in its format.
 */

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

/**
 * The published Series as the shelf shows them, for every page that lists
 * them (home, premieres, authors, search): the registry, the authors' live
 * sections, the reader's languages and heard marks. One source, so a piece is
 * never on one page and missing from another.
 */
export function useSeriesShelf({ heard, focusCollection = null, onPiecesChanged }: {
  heard: ReadonlySet<string>;
  focusCollection?: SeriesCollection["id"] | null;
  onPiecesChanged?: (pieces: SeriesPiece[]) => void;
}) {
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


  function retry() { catalogueAnswer = null; setCatalogueStatus("loading"); setAttempt((value) => value + 1); }
  return { arranged, shelf, registry, status: currentStatus, languages, activeFilter, changeFilter, retry, live };
}

/** The languages a reader's Series shelf shows, chosen in a sheet. */
export function SeriesLanguageSheet({ languages, activeFilter, changeFilter, onClose }: {
  languages: readonly { language: string; count: number }[];
  activeFilter: readonly string[];
  changeFilter: (next: string[]) => void;
  onClose: () => void;
}) {
  const filterWords = useMessages(filterMessages);
  const { preferences } = useReaderPreferences();
  return (
    <ReaderSheet label={filterWords.title} onClose={onClose} className="series-language-filter">
      <ReaderSheetHeader title={filterWords.title} label={filterWords.title} onClose={onClose} />
      <p className="social-muted">{filterWords.hint}</p>
      <div className="series-language-filter__choices">
        <button type="button" aria-pressed={activeFilter.length === 0} onClick={() => changeFilter([])}>{filterWords.all}</button>
        {languages.map(({ language, count }) => <button type="button" key={language} aria-pressed={activeFilter.includes(language)} onClick={() => changeFilter(activeFilter.includes(language) ? activeFilter.filter(value => value !== language) : [...activeFilter, language])}>{contentLanguageName(language, preferences.locale)}<span>{count}</span></button>)}
      </div>
      <button type="button" className="you-wide-button" onClick={onClose}>{filterWords.done}</button>
    </ReaderSheet>
  );
}
