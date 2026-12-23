"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useAuthorName } from "@/components/boks/author-name";
import { splitAuthorName } from "@/components/boks/author-rings";
import { AuthorShare } from "@/components/boks/author-share";
import { AuthorStage } from "@/components/boks/author-stage/author-stage";
import { authorTie } from "@/components/boks/author-stage/curtain-shape";
import { portraitFraming } from "@/components/boks/author-stage/framing";
import { tapeHeight } from "@/components/boks/author-stage/tieback";
import { Wordmark } from "@/components/boks/author-stage/wordmark";
import type { AuthorBok, AuthorProfile } from "@/components/boks/client-types";
import { clockLabel } from "@/components/boks/home/home-data";
import { useWorkChoice, type OpenMode } from "@/components/boks/home/work-choice";
import { LinkOnlyPoem } from "@/components/boks/link-only/link-only-poem";
import { poemManifestFor } from "@/components/boks/poetry/poems";
import { bokArtworkFocus, getBokArtwork } from "@/components/boks/reader/bok-artwork";
import { useReaderPreferences } from "@/components/boks/reader-preferences";
import { seriesPieceFor, type SeriesPiece } from "@/components/boks/series/series-catalogue";
import { booksPath } from "@/lib/boks/author-books/model";
import { em } from "@/lib/boks/author-books/card-type";
import { forgetStageOpen, rememberStageOpen, stageWasOpened } from "@/lib/boks/author-books/stage-return";
import { cardPath } from "@/lib/boks/author-card/model";
import { coverSrcSet } from "@/lib/boks/cover-variant";
import { linkOnlyCover } from "@/lib/boks/link-only";
import { plural } from "@/lib/i18n/messages";

/**
 * A cover in the gallery: two columns on a phone, three from 680 px, four from
 * 950 (app/author-page.css). A phone up to 480 px is told 180 px, not its 48vw:
 * the 540 px copy is all a 3x screen needs there, and half the full cover's weight.
 */
const coverSizes = "(min-width: 950px) 24vw, (min-width: 680px) 32vw, (min-width: 480px) 48vw, 180px";
/** The same cover in the list. */
const listSizes = "(min-width: 780px) 7.2vw, 56px";

/** Whose gallery the reader left as a list: a bok read and closed returns to the same view. */
const listViews = new Set<string>();

/**
 * An author's page (design v157, 2026-12-23), for every author.
 *
 * The first screen is a stage (`author-stage/`): a velvet curtain the reader
 * can draw opens on the portrait; with no photo it stays closed and the name
 * stands on the velvet. The name set large, Follow, and Books and Resources
 * when the page has them. Below, on the same dark ground, the boks as 3:5
 * covers with how long each Series runs, or as a list; a publisher of many
 * writers also gets an index of them. Share, at the top and under the
 * gallery, opens the link with its preview and the page's cards for a story
 * or a post (`author-share.tsx`). A Series asks how to open it, listen or
 * read, with the home page's own dialog (`home/work-choice.tsx`); a text
 * opens at once.
 *
 * Escape and Back close it; Follow is the real follow.
 */
export type AuthorPageIdentity = {
  handle: string;
  /** The public name; "@handle" when there is none. */
  name: string;
  photo?: string | null;
  thumb?: string | null;
  focus?: string;
};

/** How a Series was chosen to open, and the page's other Series: what plays next. */
export type SeriesChoice = { mode: OpenMode; sequence: SeriesPiece[] };

export function AuthorPortraitPage({
  identity,
  author,
  profileLink,
  following,
  busy,
  currentStoryId,
  status,
  publishedBy,
  onToggleFollow,
  onOpenBok,
  onOpenWriter,
  onOpenAccount,
  onClose,
  preview,
  books = 0,
  card = false,
}: {
  identity: AuthorPageIdentity;
  author: AuthorProfile | null;
  profileLink: string;
  following: boolean;
  busy: boolean;
  currentStoryId?: string;
  /** Shown in place of the library: the author is unavailable, or a follow failed. */
  status?: string;
  /** The account that publishes this writer, when it is not their own (`@boks`). */
  publishedBy?: string | null;
  onToggleFollow: () => void;
  /** With `series`, a Series the reader chose to listen to or to read; without it, a text. */
  onOpenBok: (storyId: string, series?: SeriesChoice) => void;
  onOpenWriter?: (name: string) => void;
  onOpenAccount?: () => void;
  onClose: () => void;
  /**
   * A closed page shown to the team or its owner: the same page with the
   * draft's data, marked with who can see it, and with Follow and Share
   * inert, since there is nothing public to follow or share yet.
   */
  preview?: { label: string };
  /**
   * How many printed books the page has (`author_books`). With at least one,
   * "Books" stands beside Follow and leads to `/@<handle>/books`.
   */
  books?: number;
  /** The визитка has links or materials: "Resources" leads to `/@<handle>/card`. */
  card?: boolean;
}) {
  const { t, preferences } = useReaderPreferences();
  const authorName = useAuthorName();
  const [sharing, setSharing] = useState(false);
  const [list, changeList] = useState(() => listViews.has(identity.handle));
  // Back from this author's books: the curtain stays open (`stage-return.ts`).
  const [startOpen] = useState(() => !preview && stageWasOpened(identity.handle));
  useEffect(() => { if (startOpen) forgetStageOpen(); }, [startOpen]);
  /** A Series played here, from its link-only folder: not yet one the reader can open. */
  const [playing, setPlaying] = useState<string | null>(null);
  const { ask: askHow, dialog: choiceDialog, open: choosing } = useWorkChoice();
  const page = useRef<HTMLDivElement>(null);
  // An account with no public name is set by its handle, without the @ (the foot of the page says "@boks").
  // In English a Cyrillic name is set in Latin letters (`useAuthorName`); the story card keeps it as written.
  const shownName = authorName(identity.name);
  const { given, family } = splitAuthorName(shownName.replace(/^@+/, ""));
  const { hero, heading } = useNameFit(shownName);

  useEffect(() => {
    // The layer takes focus, so no button shows a ring before a key is pressed.
    page.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // An open dialog takes Escape itself; the page stays.
      if (event.key !== "Escape" || event.defaultPrevented || choosing || sharing) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sharing, choosing, onClose]);

  const showList = (value: boolean) => {
    if (value) listViews.add(identity.handle); else listViews.delete(identity.handle);
    changeList(value);
  };
  const openShare = () => { if (!preview) setSharing(true); };
  const boks = author?.boks ?? [];
  const writers = author && !author.byline && author.writers.length > 1 ? author.writers : [];
  /** A text opens at once; a Series asks first, as on the home page. */
  function openCard(bok: AuthorBok, trigger: HTMLElement) {
    const own = ownSeriesOf(bok);
    const piece = bok.seriesHeld ? null : seriesPieceFor(bok.id);
    if (!own && !piece) { onOpenBok(bok.id); return; }
    const work = piece ?? { title: bok.title, author: bok.authorName || identity.name, cover: bokCover(bok) ?? "", coverFocus: bokArtworkFocus(bok.id), durationSeconds: 0 };
    askHow(work, trigger, (mode) => {
      if (own && mode === "listen") { setPlaying(own); return; }
      const sequence = boks.flatMap((other) => (other.seriesHeld ? [] : seriesPieceFor(other.id) ?? []));
      onOpenBok(bok.id, { mode, sequence });
    });
  }
  const follow = following ? t("Following", "Вы подписаны") : publishedBy ? t(`Follow @${publishedBy}`, `Подписаться на @${publishedBy}`) : t("Follow", "Подписаться");
  /** Books and Resources: pages of their own, so plain links; a new tab or a copied address works. */
  const leave = (event: React.MouseEvent) => {
    if (preview) event.preventDefault();
    else rememberStageOpen(identity.handle);
  };
  const total = author?.totalBoks ?? 0;

  return (
    <>
    <div ref={page} className={`ap${preview ? " ap--preview" : ""}${Array.from(family).length > 11 ? " long" : ""}`} role="dialog" aria-modal="true" aria-label={shownName} tabIndex={-1}
      style={portraitFraming(identity.photo)}>
      {preview && <div className="ap-preview-flag" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>{preview.label}</div>}
      <div ref={hero} className="ap-hero">
        <header className="ap-top">
          <button type="button" className="ap-round" onClick={onClose} aria-label={t("Back", "Назад")}>
            <ButtonSurface square /><Glyph name="back" />
          </button>
          {preview
            ? <span className="ap-stage-brand" aria-hidden="true"><Wordmark /></span>
            : <a className="ap-stage-brand" href="/" aria-label="boks"><Wordmark /></a>}
          <button type="button" className="ap-round" onClick={openShare} disabled={Boolean(preview)} aria-label={t("Share this author", "Поделиться автором")}>
            <ButtonSurface square /><Glyph name="share" />
          </button>
        </header>
        <AuthorStage
          startOpen={startOpen}
          photo={identity.photo}
          focus={identity.focus}
          scrollRoot={page}
          libraryId="ap-library"
          curtainLabel={t("Curtain", "Занавес")}
          ribbonHint={t("Drag or press the ribbon", "Потяните за ленту или нажмите на неё")}
          toWorks={t("To the boks", "К бокам")}
        />
        <div className="ap-name">
          <h1 ref={heading} translate="no" aria-label={shownName} style={nameWidths(given, family)}>
            <span>{given ? `${given} ` : ""}</span>
            <span>{family}<b aria-hidden="true">.</b></span>
          </h1>
          <div className="ap-actions">
            <button type="button" className="ap-primary" aria-pressed={following}
              onClick={preview ? undefined : onToggleFollow} disabled={busy || Boolean(preview) || !(author?.authorUserId || author?.pageId)}>
              <Glyph name={following ? "check" : "add"} /><span className="ap-follow-label" data-alternate={publishedBy ? undefined : t("Following", "Вы подписаны")}>{follow}</span><ButtonSurface />
            </button>
            {books > 0 && !publishedBy && (
              <a className="ap-volumes" href={booksPath(identity.handle)} aria-disabled={preview ? true : undefined} onClick={leave}>
                <ButtonSurface /><Glyph name="book" />{t("Books", "Книги")}
              </a>
            )}
            {card && !publishedBy && (
              // The author's визитка: links and materials.
              <a className="ap-resources" href={cardPath(identity.handle)} aria-disabled={preview ? true : undefined} onClick={leave}>
                <ButtonSurface /><Glyph name="resources" />{t("Resources", "Ресурсы")}
              </a>
            )}
          </div>
          {/* A follow that failed: said where it was pressed. */}
          {author && status && <p className="ap-published" role="status">{status}</p>}
          {publishedBy && onOpenAccount && (
            <p className="ap-published">{t("Published by", "Публикует")} <button type="button" onClick={onOpenAccount}>@{publishedBy}</button></p>
          )}
        </div>
      </div>

      <section id="ap-library" className="ap-library" aria-labelledby="ap-library-title" tabIndex={-1}>
        <div className="ap-library__inner" data-count={boks.length}>
          <div className="ap-library__head">
            <h2 id="ap-library-title" className="ap-library__title">{t("Boks", "Боки")}{total > 0 && <span>{total}</span>}</h2>
            {boks.length > 1 && (
              <div className="ap-switch" role="group" aria-label={t("View", "Вид")}>
                <button type="button" aria-label={t("Covers", "Обложки")} aria-pressed={!list} onClick={() => showList(false)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.4 3h4.2A1.4 1.4 0 0 1 10 4.4v4.2A1.4 1.4 0 0 1 8.6 10H4.4A1.4 1.4 0 0 1 3 8.6V4.4A1.4 1.4 0 0 1 4.4 3Zm11 0h4.2A1.4 1.4 0 0 1 21 4.4v4.2A1.4 1.4 0 0 1 19.6 10h-4.2A1.4 1.4 0 0 1 14 8.6V4.4A1.4 1.4 0 0 1 15.4 3Zm-11 11h4.2a1.4 1.4 0 0 1 1.4 1.4v4.2A1.4 1.4 0 0 1 8.6 21H4.4A1.4 1.4 0 0 1 3 19.6v-4.2A1.4 1.4 0 0 1 4.4 14Zm11 0h4.2a1.4 1.4 0 0 1 1.4 1.4v4.2a1.4 1.4 0 0 1-1.4 1.4h-4.2a1.4 1.4 0 0 1-1.4-1.4v-4.2a1.4 1.4 0 0 1 1.4-1.4Z" /></svg>
                </button>
                <button type="button" aria-label={t("List", "Список")} aria-pressed={list} onClick={() => showList(true)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2" /></svg>
                </button>
              </div>
            )}
          </div>
          {!author && <p className="ap-library__status" role="status">{status || t("Loading…", "Загружаем…")}</p>}
          {author && boks.length === 0 && <p className="ap-empty">{t("No published boks yet", "Пока нет опубликованных боков")}</p>}
          {writers.length > 0 && onOpenWriter && (
            <ul className="ap-writers" aria-label={t("Writers", "Авторы")}>
              {writers.map((writer) => (
                <li key={writer.name}>
                  <button type="button" onClick={() => onOpenWriter(writer.name)}>
                    {authorName(writer.name)}<span>{preferences.locale === "ru" ? `${writer.boks} ${plural("ru", writer.boks, { one: "бок", few: "бока", many: "боков", other: "бока" })}` : `${writer.boks} ${writer.boks === 1 ? "bok" : "boks"}`}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ul className={list ? "ap-grid ap-list" : "ap-grid"} aria-label={t(`All boks by ${shownName}`, `Все боки: ${shownName}`)}>
            {boks.map((bok) => {
              const artwork = bokCover(bok);
              const series = bokIsSeries(bok);
              const length = series ? clockLabel(seriesPieceFor(bok.id)?.durationSeconds ?? 0) : "";
              return (
                <li key={bok.id}>
                  <button type="button" className={`ap-card${bok.id === currentStoryId ? " is-current" : ""}`} aria-haspopup={series ? "dialog" : undefined}
                    onClick={(event) => openCard(bok, event.currentTarget)}>
                    <span className="ap-card__art" aria-hidden="true">
                      <span className="ap-card__print">
                        {artwork
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img className="ap-card__image" src={artwork} srcSet={coverSrcSet(artwork, "s")} sizes={list ? listSizes : coverSizes} alt="" loading="lazy" decoding="async" style={{ objectPosition: bokArtworkFocus(bok.id) }} />
                          : <span className="ap-card__letter">{bok.title.trim().charAt(0).toUpperCase()}</span>}
                      </span>
                    </span>
                    <span className="ap-card__title" translate="no">
                      {keepTogether(bok.title)}
                      {writers.length > 0 && bok.authorName && <span className="ap-card__byline">{bok.authorName}</span>}
                    </span>
                    <span className="ap-card__time">
                      {series && <svg viewBox="0 0 14 16" aria-hidden="true"><path d="M1 2Q1 0 2.8 1L12.6 6.7Q14.5 8 12.6 9.3L2.8 15Q1 16 1 14Z" /></svg>}
                      {length ? <><span className="ap-hidden">Series, </span>{length}</> : series ? "Series" : t("Text", "Текст")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {author && boks.length < author.totalBoks && (
            <p className="ap-library__status">{t(`The newest ${boks.length} of ${author.totalBoks}.`, `Последние ${boks.length} из ${author.totalBoks}.`)}</p>
          )}
          <footer className="ap-footer">
            <span className="ap-brand--footer" aria-hidden="true"><Wordmark /></span>
            <span className="ap-footer__person">
              <span translate="no">@{identity.handle}</span>
              <button type="button" className="ap-icon" onClick={openShare} disabled={Boolean(preview)} aria-label={t("Share this author", "Поделиться автором")}>
                <Glyph name="share" /><span>{t("Share", "Поделиться")}</span>
              </button>
            </span>
          </footer>
        </div>
      </section>

      {sharing && (
        <AuthorShare
          identity={identity}
          link={profileLink}
          works={boks.map((bok) => ({ title: bok.title, cover: bokCover(bok), focus: bokArtworkFocus(bok.id) }))}
          onClose={() => setSharing(false)}
        />
      )}
      {playing && (
        // Over the page, behind the series curtain; Back returns to the page.
        <div className="ap-series-stage">
          <LinkOnlyPoem token={playing} curtain onClose={() => setPlaying(null)} />
        </div>
      )}
    </div>
    {/* Beside the page, not in it: `.ap` styles every button and icon inside it. */}
    {choiceDialog}
    </>
  );
}

const glyphs = {
  book: <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" />,
  resources: <path d="m10 13 4-4m-3-2 2.8-2.8a4.25 4.25 0 0 1 6 6L17 13m-4 4-2.8 2.8a4.25 4.25 0 1 1-6-6L7 11" />,
  back: <path d="M20 12H4m7 7-7-7 7-7" />,
  share: <path d="m3 4 19 8-19 8 4-8zm4 8h15" />,
  add: <path d="M12 4v16M4 12h16" />,
  check: <path d="m4 12 5 5L20 6" />,
} satisfies Record<string, ReactNode>;

function Glyph({ name }: { name: keyof typeof glyphs }) {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {glyphs[name]}
    </svg>
  );
}

/**
 * The buttons' squircle for browsers without CSS `corner-shape` (hidden by CSS
 * where there is one). Each half-corner is a cubic fitted to x^4 + y^4 = 26^4;
 * the stroke stays one CSS pixel wide as the label and its hit area change size.
 */
function ButtonSurface({ square = false }: { square?: boolean }) {
  const w = square ? 52 : 144;
  return (
    <svg aria-hidden="true" className="ap-button-surface" viewBox={`0 0 ${w} 52`} preserveAspectRatio="none">
      <path vectorEffect="non-scaling-stroke"
        d={`M26 0 H${w - 26} c11.49 0 17.75 .03 21.86 4.14 S${w} 14.51 ${w} 26 c0 11.49 -.03 17.75 -4.14 21.86 S${w - 14.51} 52 ${w - 26} 52 H26 C14.51 52 8.25 51.97 4.14 47.86 S0 37.49 0 26 C0 14.51 .03 8.25 4.14 4.14 S14.51 0 26 0 Z`} />
    </svg>
  );
}

/** How wide the name is, in em, for the CSS that fits it to the stage before any script runs (`--name-cap`). */
function nameWidths(given: string, family: string) {
  const length = (text: string) => Array.from(text).length;
  return { "--given-em": em(given).toFixed(3), "--given-n": length(given), "--family-em": em(`${family}.`).toFixed(3), "--family-n": length(family) + 1 } as CSSProperties;
}

/**
 * The name follows the resting tie of the curtain, never a moving fold, and
 * never leaves its room: the CSS has set both already, this measures the real
 * stage and the loaded face and corrects what is left.
 */
function useNameFit(name: string) {
  const hero = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const stage = hero.current;
    const title = heading.current;
    if (!stage || !title) return;
    let live = true;
    const fit = () => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (!live || !width || !height) return;
      stage.style.setProperty("--under-tie", `${authorTie(width, height) * height + tapeHeight(width, height) / 2}px`);
      const lines = Array.from(title.children);
      title.style.removeProperty("font-size");
      const inline = getComputedStyle(title).display === "flex";
      for (let pass = 0; pass < 3; pass++) {
        const room = title.clientWidth;
        const taken = inline
          ? lines.reduce((sum, line) => sum + line.scrollWidth, 0) + (parseFloat(getComputedStyle(title).columnGap) || 0)
          : Math.max(...lines.map((line) => line.scrollWidth));
        if (taken <= room) break;
        title.style.fontSize = `${((parseFloat(getComputedStyle(title).fontSize) * room) / taken) * 0.965}px`;
      }
    };
    // Only the stage: fitting the type changes the name block's own height.
    const watch = new ResizeObserver(fit);
    watch.observe(stage);
    fit();
    void document.fonts?.ready.then(fit);
    return () => { live = false; watch.disconnect(); };
  }, [name]);
  return { hero, heading };
}

/** A dash stays with the word before it, and a hyphenated word on one line. */
function keepTogether(title: string) {
  return title.replace(/ (\u2014)/g, "\u00a0$1").replace(/(\p{L})-(?=\p{L})/gu, "$1\u2011");
}

/** Covers as the page's grid shows them; a Series by the same rule as its card. */
function bokCover(bok: AuthorBok) {
  return bok.artwork ?? getBokArtwork({ id: bok.id, coverVersion: bok.coverVersion }) ?? (bok.seriesPiece ? linkOnlyCover(bok.seriesPiece) : null);
}
/** A Series the page holds itself, until the reader can open it as one. */
function ownSeriesOf(bok: AuthorBok) {
  return bok.seriesPiece && !poemManifestFor(bok.id) ? bok.seriesPiece : null;
}
/**
 * Series by what the page published, or, for pages from before that, by the
 * production registered for the bok - unless a Series version is attached and
 * still closed.
 */
function bokIsSeries(bok: AuthorBok) {
  return bok.format === "series" || Boolean(ownSeriesOf(bok)) || (Boolean(seriesPieceFor(bok.id)) && !bok.seriesHeld);
}
