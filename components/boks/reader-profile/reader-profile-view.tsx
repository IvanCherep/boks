"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Layers, PenLine } from "lucide-react";
import { ReaderNav } from "@/components/boks/home/reader-nav";
import { ReaderArrowOutIcon, ReaderChevronLeftIcon, ReaderNextIcon, ReaderPlaneIcon } from "@/components/boks/reader/reader-icons";
import type { BoksUserContext, MyReaderProfile } from "@/components/boks/client-types";
import { bokArtworkFocus, getBokArtwork } from "@/components/boks/reader/bok-artwork";
import { bokCoverPalette } from "@/components/boks/reader/bok-cover-palette";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { authorPhotoPath } from "@/lib/boks/author/photo-path";
import { coverSrcSet, coverVariant } from "@/lib/boks/cover-variant";
import { feedPath } from "@/lib/boks/reader-address";
import { isReaderBackground, readerBackgroundSrc } from "./catalog";
import { loadMyReaderProfile, loadReaderProfile, type ReaderProfilePage } from "./data";
import { ReaderCollection } from "./reader-collection";
import { ReaderQuests, ReaderQuestsSummary } from "./reader-quests";
import { readerSignature } from "./identity";
import { followedAuthorsLabel, likedBoksLabel, readerProfileMessages, readingSinceDate } from "./messages";
import { ReaderProfileEditor } from "./profile-editor";
import { ReaderAvatar } from "./reader-avatar";
import { ReaderJoinCard, ReaderQuotesSection, ReaderShareSheet } from "./reader-page-parts";
import { readerPageMessages } from "./page-messages";

const noSubscription = () => () => undefined;

type Loaded = { state: "loading" } | { state: "failed" } | { state: "missing" } | { state: "ready"; page: ReaderProfilePage };

/** The owner's other two pages, inside the profile: what they hold, and what they can earn. */
type View = "page" | "collection" | "quests";

/**
 * A reader's page (ADR 0018), as the design kit v130 draws it (`#you/profile`):
 * the face, the name and a line about them; then what they like, whom they
 * follow, their quests (the owner only) and their quotes. On the house paper,
 * or over the background they hold and chose. Beside the side column on a
 * computer, with the four sections below on a phone; the whole page at
 * `/r/<handle>`. The owner edits it in place.
 */
export function ReaderProfileView({
  handle,
  viewer,
  onClose,
  onOpenBok,
  onOpenAuthor,
  onProfileSaved,
  onJoin,
  backLabel,
  nav,
}: {
  handle: string;
  viewer: BoksUserContext | null;
  onClose: () => void;
  /** Read a liked bok; without it the bok opens by its link. */
  onOpenBok?: (storyId: string) => void;
  /** Open the author's page; without it, by its link. */
  onOpenAuthor?: (handle: string) => void;
  onProfileSaved?: (profile: MyReaderProfile) => void;
  /** A visitor without a complete cabinet asks for one: sign in, or their own page to fill in. */
  onJoin?: () => void;
  /** Where Back leads, when it is a named place («Вы»). */
  backLabel?: string;
  /** The four sections, for the bar a phone shows under the page. */
  nav?: { onFeed: () => void; onSearch: () => void; onHome: () => void; onYou: () => void };
}) {
  const words = useMessages(readerProfileMessages);
  const pageWords = useMessages(readerPageMessages);
  const [sharing, setSharing] = useState(false);
  const [allLikes, setAllLikes] = useState(false);
  const language = useUiLanguage();
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState<View>("page");
  const pageScroll = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);

  // Again when the account changes: a page opened while the session was still
  // being restored was read as a guest's and would not know it is the owner's.
  const viewerId = viewer?.userId ?? null;
  useEffect(() => {
    let live = true;
    loadReaderProfile(handle)
      .then((page) => live && setLoaded(page ? { state: "ready", page } : { state: "missing" }))
      .catch(() => live && setLoaded({ state: "failed" }));
    return () => { live = false; };
  }, [handle, attempt, viewerId]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => rootRef.current?.focus({ preventScroll: true }), 0);
    return () => { window.clearTimeout(timer); previous?.focus?.({ preventScroll: true }); };
  }, []);

  const page = loaded.state === "ready" ? loaded.page : null;
  const mine = Boolean(page?.isMe);

  // An owner arriving at a cabinet that has only a @handle: the form is open
  // at once, since there is nothing else to do here first; closed, it stays closed.
  const [autoFormDismissed, setAutoFormDismissed] = useState(false);
  const incompleteMine = mine && page ? !page.complete : false;
  const formOpen = editing || (incompleteMine && !autoFormDismissed);

  const show = useCallback((next: View) => {
    const root = rootRef.current;
    if (next !== "page" && root) pageScroll.current = root.scrollTop;
    setView(next);
    // The page comes back where it was left; the others open at their top.
    window.setTimeout(() => {
      rootRef.current?.scrollTo({ top: next === "page" ? pageScroll.current : 0 });
      rootRef.current?.querySelector<HTMLElement>(".reader-profile__back")?.focus({ preventScroll: true });
    }, 0);
  }, []);
  const back = useCallback(() => { if (view === "page") onClose(); else show("page"); }, [view, onClose, show]);

  useEffect(() => {
    if (formOpen || sharing) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      back();
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [formOpen, sharing, back]);

  const saved = useCallback((profile: MyReaderProfile) => {
    setEditing(false);
    onProfileSaved?.(profile);
    setAttempt((value) => value + 1);
  }, [onProfileSaved]);


  // The owner's quests as they stand now: a like or a comment made since the
  // reader loaded counts the moment the cabinet opens.
  useEffect(() => {
    if (!mine) return;
    let live = true;
    loadMyReaderProfile().then((fresh) => { if (live && fresh) onProfileSaved?.(fresh); }, () => undefined);
    return () => { live = false; };
  }, [mine, onProfileSaved]);
  const myProfile = mine ? viewer?.readerProfile ?? null : null;

  const name = page ? (page.complete ? readerSignature({ handle: page.handle, displayName: page.displayName }) : `@${page.handle}`) : "";

  const backdrop = page && isReaderBackground(page.background) ? readerBackgroundSrc(page.background) : null;

  // `/r/<handle>` draws the page on the server, where there is no body to put
  // it into: there, and while that HTML is being taken over, it stands in place.
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);

  const changed = (next: MyReaderProfile) => { onProfileSaved?.(next); setAttempt((value) => value + 1); };
  const painted = view === "page" && backdrop;
  const details: { key: string; node: React.ReactNode }[] = page ? [
    ...(page.complete ? [{ key: "handle", node: <span translate="no">@{page.handle}</span> }] : []),
    ...(page.complete && page.place ? [{ key: "place", node: <span translate="no">{page.place}</span> }] : []),
    ...(page.complete && page.readingSince ? [{ key: "since", node: <span>{words.readingSince(readingSinceDate(page.readingSince, language))}</span> }] : []),
    ...(page.isAuthor ? [{ key: "author", node: onOpenAuthor
      ? <button type="button" onClick={() => onOpenAuthor(page.handle)}>{words.authorPage}<ReaderArrowOutIcon size={16} /></button>
      : <a href={`/@${page.handle}`}>{words.authorPage}<ReaderArrowOutIcon size={16} /></a> }] : []),
  ] : [];
  const portrait = page && <ReaderAvatar size="large" look={{ handle: page.handle, displayName: page.displayName, avatar: page.avatar, photoVersion: page.photoVersion }} />;

  const dialog = (
    <div
      ref={rootRef}
      tabIndex={-1}
      className="reader-profile"
      role="dialog"
      aria-modal="true"
      aria-label={mine ? words.yourProfile : name || words.readerProfile}
      onKeyDown={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
    >
      <div className={`reader-profile__page${painted ? " is-painted" : ""}`}>
        {/* Only a background the reader holds and chose; otherwise the house paper. */}
        {painted && <div className="reader-profile__scene" data-scene={page?.background} aria-hidden="true">
          <picture key={backdrop.wide}>
            <source media="(max-width: 700px)" srcSet={backdrop.tall} />
            <img src={backdrop.wide} alt="" decoding="async" />
          </picture>
        </div>}

        <header className="reader-profile__top">
          <button type="button" className="reader-profile__back" onClick={back}><ReaderChevronLeftIcon size={20} />{view === "page" ? backLabel ?? words.back : words.yourProfile}</button>
          {view === "page" && page?.complete && <button type="button" className="reader-profile__share" onClick={() => setSharing(true)} aria-label={mine ? pageWords.shareMineTitle : pageWords.shareTitle}><ReaderPlaneIcon size={18} /></button>}
        </header>

        {loaded.state === "loading" && <p className="reader-profile__status" role="status">{words.loading}</p>}
        {loaded.state === "failed" && <div className="reader-profile__status" role="status"><p>{words.loadFailed}</p><button type="button" className="reader-button" onClick={() => { setLoaded({ state: "loading" }); setAttempt((value) => value + 1); }}>{words.retry}</button></div>}
        {loaded.state === "missing" && <p className="reader-profile__status" role="status">{words.notFound}</p>}

        {page && view === "collection" && myProfile && <div className="reader-subpage">
          <ReaderCollection handle={page.handle} profile={myProfile} onProfile={changed} onEdit={() => setEditing(true)} onQuests={myProfile.quests?.length ? () => show("quests") : undefined} />
        </div>}
        {page && view === "quests" && myProfile && <div className="reader-subpage">
          <ReaderQuests profile={myProfile} likedIds={page.likes.map((like) => like.storyId)} onProfile={changed} onEditProfile={() => setEditing(true)} onOpenCollection={() => show("collection")} />
        </div>}

        {page && view === "page" && <>
          <section className="reader-profile__cover" aria-label={name}>
            {mine && myProfile?.complete
              ? <button type="button" className="reader-profile__face" aria-label={words.changeAvatar} onClick={() => show("collection")}>{portrait}</button>
              : <div className="reader-profile__face">{portrait}</div>}
            <h1 className="reader-profile__name" translate="no">{name}</h1>
            {details.length > 0 && <ul className="reader-profile__info">{details.map(({ key, node }) => <li key={key}>{node}</li>)}</ul>}
            {page.complete && page.interests && <p className="reader-profile__bio"><span className="sr-only">{words.interests}: </span>{page.interests}</p>}
            {!page.complete && <p className="reader-profile__bio">{mine ? words.notYetMine : words.notYet}</p>}
            {mine && <div className="reader-profile__buttons">
              <button type="button" className="reader-profile__edit" onClick={() => setEditing(true)}><PenLine aria-hidden="true" />{page.complete ? words.edit : words.fillIn}</button>
              {page.complete && myProfile && <button type="button" onClick={() => show("collection")}><Layers aria-hidden="true" />{words.collection}</button>}
            </div>}
          </section>

          <div className="reader-profile__activity">
            {page.complete && (
              <section aria-labelledby="reader-profile-liked">
                <h2 id="reader-profile-liked">{page.likes.length > 2
                  ? <button type="button" className="reader-profile__more" aria-expanded={allLikes} aria-label={allLikes ? pageWords.showFewerLiked : pageWords.showAllLiked} onClick={() => setAllLikes((value) => !value)}><span>{words.liked}</span><small>{likedBoksLabel(language, page.likesCount)}<ReaderNextIcon size={20} /></small></button>
                  : <>{words.liked}{page.likesCount > 0 && <small>{likedBoksLabel(language, page.likesCount)}</small>}</>}</h2>
                {page.likes.length ? (
                  <ul className={`reader-profile__works${allLikes ? " is-all" : ""}`}>
                    {page.likes.map((bok) => {
                      const art = getBokArtwork({ id: bok.storyId, title: bok.title, authorName: bok.authorName ?? undefined });
                      const palette = bokCoverPalette(bok.storyId);
                      const inner = <>
                        {art
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={coverVariant(art, "s")} srcSet={coverSrcSet(art, "s")} sizes="(max-width: 740px) 160px, 210px" alt="" loading="lazy" decoding="async" style={{ objectPosition: bokArtworkFocus(bok.storyId) }} />
                          : <i aria-hidden="true" translate="no" style={{ backgroundColor: palette.paper, color: palette.ink }}>{bok.title.charAt(0)}</i>}
                        <span><strong translate="no">{bok.title}</strong><small translate="no">{bok.authorName || (bok.authorHandle ? `@${bok.authorHandle}` : "")}{bok.minutes ? ` · ${words.minutes(bok.minutes)}` : ""}</small></span>
                      </>;
                      return (
                        <li key={bok.storyId}>
                          {onOpenBok
                            ? <button type="button" aria-label={words.openBok(bok.title)} onClick={() => onOpenBok(bok.storyId)}>{inner}</button>
                            : <a href={`/b/${bok.storyId}`} aria-label={words.openBok(bok.title)}>{inner}</a>}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="reader-profile__empty"><span>{mine ? words.likedEmptyMine : words.likedEmpty}</span>{mine && <a className="reader-link" href={feedPath}>{words.toFeed}<ReaderNextIcon size={18} /></a>}</p>
                )}
              </section>
            )}

            <div className={`reader-profile__pair${page.complete && mine && myProfile?.quests?.length ? " is-two" : ""}`}>
              {page.complete && (
                <section aria-labelledby="reader-profile-following">
                  <h2 id="reader-profile-following">{words.following}{page.followingCount > 0 && <small>{followedAuthorsLabel(language, page.followingCount)}</small>}</h2>
                  {page.following.length ? (
                    <ul className="reader-profile__people" aria-label={words.followingLead}>
                      {page.following.map((author) => {
                        const photo = authorPhotoPath(author.handle, author.photoVersion, "s");
                        const inner = <>
                          <span aria-hidden="true">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {photo ? <img src={photo} alt="" loading="lazy" decoding="async" /> : <i translate="no">{author.name.replace(/^@/, "").charAt(0).toUpperCase()}</i>}
                          </span>
                          <strong translate="no">{author.name}</strong>
                          {author.kind === "editorial" && <small>{words.editorialPage}</small>}
                        </>;
                        return (
                          <li key={author.handle}>
                            {onOpenAuthor
                              ? <button type="button" aria-label={words.openAuthor(author.name)} onClick={() => onOpenAuthor(author.handle)}>{inner}</button>
                              : <a href={`/?author=${encodeURIComponent(author.handle)}`} aria-label={words.openAuthor(author.name)}>{inner}</a>}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="reader-profile__empty"><span>{mine ? words.followingEmptyMine : words.followingEmpty}</span>{mine && <a className="reader-link" href="/authors">{words.toAuthors}<ReaderNextIcon size={18} /></a>}</p>
                  )}
                </section>
              )}
              {mine && myProfile && myProfile.quests?.length > 0 && <ReaderQuestsSummary quests={myProfile.quests} onOpen={() => show("quests")} />}
            </div>

            {page.complete && <ReaderQuotesSection page={page} name={name} mine={mine} onOpenBok={onOpenBok} />}
            {!mine && onJoin && !viewer?.readerProfile?.complete && <ReaderJoinCard signedIn={Boolean(viewer)} onJoin={onJoin} />}
          </div>
        </>}
      </div>
      {nav && <ReaderNav variant="bar" active={mine ? "you" : null} inert={formOpen || sharing} onFeed={nav.onFeed} onSearch={nav.onSearch} onHome={nav.onHome} onYou={nav.onYou} />}

      {sharing && page && <ReaderShareSheet
        page={page}
        name={name}
        mine={mine}
        starOpen={Boolean(viewer?.readerProfile?.quests?.some((quest) => quest.id === "guide" && !quest.claimed))}
        onClose={() => setSharing(false)}
      />}

      {formOpen && mine && (
        <ReaderProfileEditor
          handle={page?.handle ?? viewer?.handle ?? null}
          profile={myProfile}
          mode={myProfile?.complete ? "edit" : "invite"}
          onSaved={saved}
          onClose={() => { setEditing(false); setAutoFormDismissed(true); }}
        />
      )}
    </div>
  );
  // Above everything, outside any sheet's transform or inert region.
  return inBrowser ? createPortal(dialog, document.body) : dialog;
}
