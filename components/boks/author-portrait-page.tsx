"use client";

import { useAuthorName } from "@/components/boks/author-name";
import { coverSrcSet } from "@/lib/boks/cover-variant";
import { ShareLinkPair } from "@/components/boks/share/share-link-pair";
import { russianShareUrl } from "@/lib/boks/share-link";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { AuthorBok } from "@/components/boks/client-types";
import { canShareKitFile, KitOptions, KitPreview, useKitCard, type KitSubject } from "@/components/boks/story-kit/kit-editor";
import { shareToStory } from "@/components/boks/story-kit/kit-share";
import type { AuthorProfile } from "@/components/boks/client-types";
import { splitAuthorName } from "@/components/boks/author-rings";
import { AuthorStage } from "@/components/boks/author-stage/author-stage";
import { bokArtworkFocus, getBokArtwork } from "@/components/boks/reader/bok-artwork";
import { seriesPieceFor, type SeriesPiece } from "@/components/boks/series/series-catalogue";
import { useWorkChoice, type OpenMode } from "@/components/boks/home/work-choice";
import { poemManifestFor } from "@/components/boks/poetry/poems";
import { LinkOnlyPoem } from "@/components/boks/link-only/link-only-poem";
import { linkOnlyCover } from "@/lib/boks/link-only";
import { useReaderPreferences } from "@/components/boks/reader-preferences";
import { plural } from "@/lib/i18n/messages";
import { booksPath } from "@/lib/boks/author-books/model";
import { cardPath } from "@/lib/boks/author-card/model";
import { forgetStageOpen, rememberStageOpen, stageWasOpened } from "@/lib/boks/author-books/stage-return";

/** A card on the page: two columns on a phone, three on a wide screen (app/author-v49.css). */
const authorCardSizes = "(min-width: 1051px) 30vw, (min-width: 761px) and (orientation: landscape) 30vw, calc(50vw - 24px)";

/**
 * An author's page (design v49), for every author.
 *
 * The first screen is a stage (`author-stage/`, 2026-11-10): a velvet curtain
 * the reader can draw opens on the portrait; with no photo it stays closed and
 * the name stands on the velvet. The name set large, the handle, one action,
 * Follow, and a link down "To the boks". A small Share opens the public
 * profile link with a picture of the page for a story or a post, the
 * "Page" card of "For social media" (`docs/story-kit.md`). Below, on the same dark ground, the boks as equal square
 * covers; a publisher of many writers also gets an index of them. A Series
 * asks how to open it, listen or read, with the home page's own dialog
 * (`home/work-choice.tsx`); a text opens at once.
 *
 * Replaces the author sheet, and keeps its behaviour: Escape and Back close
 * it, Follow is the real follow.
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
  // Back from this author's books: the curtain stays open (`stage-return.ts`).
  const [startOpen] = useState(() => !preview && stageWasOpened(identity.handle));
  useEffect(() => { if (startOpen) forgetStageOpen(); }, [startOpen]);
  /** A Series played here, from its link-only folder: not yet one the reader can open. */
  const [playing, setPlaying] = useState<string | null>(null);
  const { ask: askHow, dialog: choiceDialog, open: choosing } = useWorkChoice();
  const [notice, setNotice] = useState("");
  const [copyFallback, setCopyFallback] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  // An account with no public name is set by its handle, without the @ (the
  // line under it says "@boks"), and its medallion carries one letter.
  // In English a Cyrillic name is set in Latin letters (`useAuthorName`); the story card keeps it as written.
  const shownName = authorName(identity.name);
  const nameless = shownName.startsWith("@");
  const { given, family } = splitAuthorName(nameless ? shownName.replace(/^@+/, "") : shownName);
  // The address as people read it: the site's own; the two buttons below choose go. or not.
  const displayLink = russianShareUrl(profileLink).replace(/^https?:\/\//, "");
  // A long family name is set smaller rather than run off the screen.
  const fit = Math.min(1, 9 / Math.max(1, Array.from(family).length));

  useEffect(() => {
    // The layer takes focus, so no button shows a ring before a key is pressed.
    page.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // The open choice takes Escape itself; the page stays.
      if (event.key !== "Escape" || choosing) return;
      event.preventDefault();
      if (sharing) setSharing(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sharing, choosing, onClose]);

  // Covers rise in as they come into view; reduced motion shows them at once (CSS).
  useEffect(() => {
    const root = page.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add("is-in"); observer.unobserve(entry.target); }
      }),
      { root, threshold: 0.07 }
    );
    root.querySelectorAll(".ap-reveal:not(.is-in)").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [author]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function copyLink(link = profileLink) {
    try {
      await navigator.clipboard.writeText(link);
      setNotice(t("Link copied", "Ссылка скопирована"));
      setSharing(false);
    } catch {
      setCopyFallback(true);
      return false;
    }
  }

  const openShare = () => { if (preview) return; setCopyFallback(false); setSharing(true); };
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
  const shareIcon = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 4 19 8-19 8 4-8zm4 8h15" /></svg>;

  return (
    <>
    <div ref={page} className={`ap${preview ? " ap--preview" : ""}`} role="dialog" aria-modal="true" aria-label={shownName} tabIndex={-1}>
      {preview && <div className="ap-preview-flag" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>{preview.label}</div>}
      <AuthorStage
        startOpen={startOpen}
        photo={identity.photo}
        focus={identity.focus}
        scrollRoot={page}
        libraryId="ap-library"
        curtainLabel={t("Curtain", "Занавес")}
        ribbonHint={t("Drag or press the ribbon", "Потяните за ленту или нажмите на неё")}
        toWorks={t("To the boks", "К бокам")}
        header={<>
          <button type="button" className="ap-icon ap-back" onClick={onClose} aria-label={t("Back", "Назад")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5m6-6-6 6 6 6" /></svg>
          </button>
          <span className="ap-brand" aria-hidden="true">boks</span>
          <button type="button" className="ap-icon" onClick={openShare} aria-label={t("Share this author", "Поделиться автором")}>{shareIcon}</button>
        </>}
        title={
          <h1 translate="no" style={{ "--ap-fit": fit } as CSSProperties}>
            {given && <span className="as-given">{given}</span>}
            <span className="as-family">{family}<span className="ap-dot">.</span></span>
          </h1>
        }
        handle={publishedBy && onOpenAccount
          ? <>{t("Published by", "Публикует")} <button type="button" className="ap-handle__link" onClick={onOpenAccount}>@{publishedBy}</button></>
          : null}
        actions={
          <div className="ap-actions">
            <button type="button" className={`ap-follow${following ? " is-following" : ""}`} aria-pressed={following}
              onClick={preview ? undefined : onToggleFollow} disabled={busy || Boolean(preview) || !(author?.authorUserId || author?.pageId)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={following ? "m4 12 5 5L20 6" : "M12 4v16M4 12h16"} /></svg>
              <span>{following ? t("Following", "Вы подписаны") : publishedBy ? t(`Follow @${publishedBy}`, `Подписаться на @${publishedBy}`) : t("Follow", "Подписаться")}</span>
            </button>
            {books > 0 && !publishedBy && (
              // A plain link: the books are their own pages, and a new tab or a copied address works.
              <a className="ap-books" href={booksPath(identity.handle)} aria-disabled={preview ? true : undefined}
                onClick={(event) => {
                  if (preview) { event.preventDefault(); return; }
                  rememberStageOpen(identity.handle);
                }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5C9.6 5 6.4 4.6 3.5 5.2v13.3c2.9-.6 6.1-.2 8.5 1.3 2.4-1.5 5.6-1.9 8.5-1.3V5.2c-2.9-.6-6.1-.2-8.5 1.3Zm0 0v13.3" /></svg>
                <span>{t("Books", "Книги")}</span>
              </a>
            )}
            {card && !publishedBy && (
              // The author's визитка: links and materials, a page of its own.
              <a className="ap-books ap-resources" href={cardPath(identity.handle)} aria-disabled={preview ? true : undefined}
                onClick={(event) => {
                  if (preview) { event.preventDefault(); return; }
                  rememberStageOpen(identity.handle);
                }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" /></svg>
                <span>{t("Resources", "Ресурсы")}</span>
              </a>
            )}
          </div>
        }
      />

      <section id="ap-library" className="ap-library" aria-labelledby="ap-library-title" tabIndex={-1}>
        <div className="ap-library__inner">
          <h2 id="ap-library-title" className="ap-library__title">{t("Boks", "Боки")}<span>.</span></h2>
          {(status || !author) && <p className="ap-library__status" role="status">{status || t("Loading…", "Загружаем…")}</p>}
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
          <ul className="ap-grid" aria-label={t(`All boks by ${shownName}`, `Все боки: ${shownName}`)}>
            {boks.map((bok, index) => {
              const artwork = bokCover(bok);
              const series = bokIsSeries(bok);
              return (
                <li key={bok.id}>
                  <button type="button" className={`ap-card ap-reveal${bok.id === currentStoryId ? " is-current" : ""}`}
                    style={{ "--ap-delay": `${(index % 3) * 55}ms` } as CSSProperties} 
                    onClick={(event) => openCard(bok, event.currentTarget)}>
                    <span className="ap-card__art" aria-hidden="true">
                      {artwork ? <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img className="ap-card__glow" src={artwork} srcSet={coverSrcSet(artwork, "s")} sizes={authorCardSizes} alt="" loading="lazy" decoding="async" />
                        <span className="ap-card__window">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img className="ap-card__image" src={artwork} srcSet={coverSrcSet(artwork, "s")} sizes={authorCardSizes} alt="" loading="lazy" decoding="async" style={{ objectPosition: bokArtworkFocus(bok.id) }} />
                        </span>
                      </> : <span className="ap-card__window"><span className="ap-card__type">{bok.title.trim().charAt(0).toUpperCase()}</span></span>}
                      {series && <>
                        <span className="ap-card__badge">Series</span>
                        <span className="ap-card__play"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" /></svg></span>
                      </>}
                    </span>
                    <span className="ap-card__label">
                      <span className="ap-card__title">{bok.title}</span>
                      {writers.length > 0 && bok.authorName && <span className="ap-card__byline">{bok.authorName}</span>}
                      <span className="ap-card__kind">{series ? "Series" : t("Text", "Текст")}</span>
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
            <span className="ap-brand ap-brand--footer" aria-hidden="true">boks</span>
            <span className="ap-footer__person">
              <span>@{identity.handle}</span>
              <button type="button" className="ap-icon" onClick={openShare} aria-label={t("Share this author", "Поделиться автором")}>{shareIcon}</button>
            </span>
          </footer>
        </div>
      </section>

      {sharing && (
        <div className="ap-scrim" onClick={(event) => { if (event.target === event.currentTarget) setSharing(false); }}>
          <section className="ap-sheet" role="dialog" aria-modal="true" aria-label={t("Share this author", "Поделиться автором")}>
            <span className="ap-sheet__handle" aria-hidden="true" />
            <header className="ap-sheet__header">
              <h2>{t("Share this author", "Поделиться автором")}</h2>
              <button type="button" className="ap-icon ap-icon--light" onClick={() => setSharing(false)} aria-label={t("Close", "Закрыть")}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg>
              </button>
            </header>
            <PageKit identity={identity} author={author} profileLink={profileLink} onNotice={setNotice} />
            <div className="ap-sheet__link">
              <span>{t("Profile link", "Ссылка на профиль")}</span>
              {copyFallback
                ? <input readOnly value={profileLink} aria-label={t("Profile link", "Ссылка на профиль")} onFocus={(event) => event.currentTarget.select()} autoFocus />
                : <a href={russianShareUrl(profileLink)} target="_blank" rel="noopener noreferrer">{displayLink}</a>}
            </div>
            <div className="ap-sheet__actions">
              <ShareLinkPair url={profileLink} share={{ title: `${shownName} · boks`, onShared: () => setSharing(false) }} onCopy={(link) => copyLink(link)} className="ap-sheet__pair" />
            </div>
          </section>
        </div>
      )}
      <div className={`ap-toast${notice ? " is-visible" : ""}`} role="status" aria-live="polite">{notice}</div>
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

/**
 * The page's picture in the share sheet: the "Page" card an author gets in
 * "For social media", for anyone sharing the page. Drawn in the browser as the
 * sheet opens; on a phone it goes to the share sheet (the link copied for a
 * story's sticker), on a computer it saves.
 */
function PageKit({ identity, author, profileLink, onNotice }: { identity: AuthorPageIdentity; author: AuthorProfile | null; profileLink: string; onNotice: (text: string) => void }) {
  const { t, preferences } = useReaderPreferences();
  const boks = author?.boks;
  const subject = useMemo<KitSubject>(() => {
    const list = boks ?? [];
    return {
      kind: "page",
      name: identity.name,
      photo: identity.photo ?? null,
      photoFocus: identity.focus,
      covers: list.map(bokCover).filter((cover): cover is string => Boolean(cover)).slice(0, 4),
      works: author?.totalBoks ?? list.length,
      series: list.filter(bokIsSeries).length,
      items: list.map((bok) => ({ title: bok.title, cover: bokCover(bok), series: bokIsSeries(bok) })),
    };
  }, [identity.name, identity.photo, identity.focus, boks, author?.totalBoks]);
  const kit = useKitCard(subject, identity.handle);
  const canShareFile = canShareKitFile(kit.file);

  function save() {
    if (!kit.picture) return;
    const anchor = document.createElement("a");
    anchor.href = kit.picture.url;
    anchor.download = kit.fileName;
    anchor.click();
    onNotice(t("The picture is saved", "Картинка сохранена"));
  }

  async function sharePicture() {
    if (!kit.file || !kit.ready) return;
    if (!canShareFile) { save(); return; }
    // The link goes to the clipboard in the same tap, for the story's "Link" sticker.
    const { outcome, copied } = await shareToStory(kit.file, preferences.locale === "ru" ? russianShareUrl(profileLink) : profileLink, { share: (data) => navigator.share(data), clipboard: navigator.clipboard });
    if (outcome === "failed") save();
    else if (copied) onNotice(t("Link copied: paste it into the story's “Link” sticker", "Ссылка скопирована: вставьте её в стикер «Ссылка» в сторис"));
  }

  return (
    <div className="ap-kit">
      <KitPreview kit={kit} />
      <KitOptions kit={kit} onNotice={onNotice} />
      <button type="button" className="ap-kit__save" onClick={() => void sharePicture()} disabled={!kit.ready}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14" /></svg>
        {canShareFile ? t("Share the picture", "Поделиться картинкой") : t("Save the picture", "Сохранить картинку")}
      </button>
    </div>
  );
}
