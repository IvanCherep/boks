"use client";

import { SeriesEntry } from "./series-entry";
import { seriesRecorderOpenTo } from "@/lib/boks/series-recorder/switch";
import { getBokArtwork } from "@/components/boks/reader/bok-artwork";
import { piece, refreshCabinet, setCabinetAuthor, submissionOf, useCabinet } from "@/components/boks/author-cabinet/cabinet-data";
import { readPendingEmailCode } from "@/components/boks/pending-email-code";
import { SeriesRecorder } from "@/components/boks/admin/series-recorder/series-recorder";
import { UserAuthPanel } from "@/components/boks/user-auth-panel";
import { InviteSignIn } from "./invite";
import { AuthorShell } from "./author-shell";
import { loadSpacePreview, type PreviewItem } from "@/components/boks/author-spaces/data";
import { WorkPreview, previewWords } from "@/components/boks/author-spaces/space-preview";
import { linkOnlyCover } from "@/lib/boks/link-only";
import { AuthorLanding } from "@/components/boks/author-landing/author-landing";
import { dropUnclaimedLandingFrame } from "@/components/boks/author-landing/early-frame";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthorBokSubmission, AuthorProfile, BoksUserContext } from "@/components/boks/client-types";
import { deleteMyBok, loadMyAuthorAccess, loadMySeriesAccess, type SeriesAccess, type AuthorAccess, loadAuthorPageIdentity, loadBoksAuthor, loadBoksUserContext, loadMyDefaultAuthorName, restoreMyBok, withdrawMyBok } from "@/components/boks/supabase-browser-data";
import { unpublishSpaceWork } from "@/components/boks/author-spaces/data";
import { AuthorPortraitPage } from "@/components/boks/author-portrait-page";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { authorShareUrl } from "@/lib/boks/share-link";
import { readableBoksError } from "@/lib/boks/errors";
import { cabinetMessages, type CabinetWords } from "./messages";
import { Library, statusClass, statusLabel } from "./library";
import { BokRecordings, Mp3Download } from "./bok-recordings";
import { publicationFor, context as authorContext } from "@/components/boks/author-cabinet/cabinet-data";
import { loadTakes } from "./voice-data";
import { BokDetail } from "./bok-detail";
import { authorPath, bokPath, manuscriptPath, workPath, type BokPanel } from "@/lib/boks/author/cabinet-route";
import { usePublishing, type PublishingView } from "./publishing";
import { useProfileEditor, type ProfileView } from "./profile-editor";
import { Icon, Sheet, SheetAction, Thumb, useLatest, useToast } from "./ui";
import { MyPage, isMyPageView, type MyPageView } from "./my-page";
import { Books, isBooksView, type BooksView } from "./books";
import { AuthorCardEditor, isCardView, type CardMove, type CardView } from "./card";
import { openInComposer } from "./composer";
import { loadPublishing } from "./composer-data";
import { InviteScreen } from "./invite";
import { workshopEnabled } from "@/lib/boks/author-desk/switch";
import { loadMyAuthorSpace, loadMyInvites, type InviteOffer, type MyAuthorSpace } from "@/components/boks/author-spaces/data";
import { inviteTokenFromHash, pendingInviteKey } from "@/lib/boks/author/invite-link";

/**
 * The author cabinet, `/author` (design v51, 2026-11-09).
 *
 * One page with a view per step, kept in the address (`#write`,
 * `#stats/<id>`, `#profile-edit`…) so Back and a reload behave. Views whose
 * state lives only in this tab (a queue being sent, a crop) fall back to the
 * library after a reload.
 */

type View = "library" | `stats/${string}` | `bok/${string}` | PublishingView | ProfileView | MyPageView | BooksView | CardView | "invite" | "series";

const publishingViews = new Set<string>(["write", "preview", "review", "upload", "queue", "split", "sending", "result"]);
const profileViews = new Set<string>(["my-page", "profile-preview"]);

function viewFromHash(): View {
  const hash = typeof window === "undefined" ? "" : decodeURIComponent(window.location.hash.slice(1));
  if (hash === "profile-edit") return "my-page";
  const oldShare = /^bok\/([^/]+)\/(share|post)$/.exec(hash);
  if (oldShare) return `my-page-kit/book/${oldShare[1]}${oldShare[2]==="post"?"/post":""}`;
  if (/^(stats|bok)\/.+/.test(hash)) return hash as View;
  if (publishingViews.has(hash) || profileViews.has(hash) || isMyPageView(hash)) return hash as View;
  if (hash === "invite" || hash.startsWith("invite=")) return "invite";
  if (hash === "series") return "series";
  if (isBooksView(hash)) return hash as View;
  if (isCardView(hash)) return hash;
  return "library";
}

type BokAction = "withdraw" | "restore" | "delete" | "removeSeries";
type SheetState =
  | { kind: "new" }
  | { kind: "menu"; item: AuthorBokSubmission }
  | { kind: "confirm"; action: BokAction; item: AuthorBokSubmission }
  | { kind: "info"; title: string; body: string };

/** Something on My page waits for its author: a reply from the team, or a work to look at. */
function pageWaits(page: MyAuthorSpace | null) {
  return Boolean(page?.space && ((page.unread ?? 0) > 0
    || page.items.some((item) => item.work && ["ready", "changes_requested", "preparing"].includes(item.work.status))));
}

export function AuthorCabinet() {
  const w = useMessages(cabinetMessages);
  const previewText = useMessages(previewWords);
  const [reading, setReading] = useState<{ item: PreviewItem; listen: boolean } | null>(null);
  const language = useUiLanguage();
  const toast = useToast();
  const [user, setUser] = useState<BoksUserContext | null>(null);
  const [userLoaded, setUserLoaded] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const chooseAccount = () => setAuthOpen(true);
  const [defaultByline, setDefaultByline] = useState("");
  const [view, setView] = useState<View>("library");
  const [selected, setSelected] = useState<AuthorBokSubmission | null>(null);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [previewAuthor, setPreviewAuthor] = useState<AuthorProfile | null>(null);
  // The open page's books and визитка, so «Книги» and «Ресурсы» stand in the preview as readers see them.
  const [previewExtras, setPreviewExtras] = useState<{ books: number; card: boolean } | null>(null);
  // An invitation link's token (`#invite=<token>`), kept for this tab while
  // the person signs in, then forgotten (`invite.tsx`).
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [myPage, setMyPage] = useState<MyAuthorSpace | null>(null);
  /** Pages the team prepared for this account's email: offered here, no link needed. */
  const [offers, setOffers] = useState<InviteOffer[]>([]);
  const [offer, setOffer] = useState<InviteOffer | null>(null);
  /**
   * Whether this account has a cabinet yet (`get_my_author_access`): null
   * while asking, and when the question failed - the cabinet is then shown,
   * as it was before the page for authors existed.
   */
  const [access, setAccess] = useState<{ loaded: boolean; value: AuthorAccess | null }>({ loaded: false, value: null });
  /** Boks Series the team has granted this account (`docs/series-recorder.md`); null when none or unknown. */
  const [series, setSeries] = useState<SeriesAccess | null>(null);
  // Authors' own Boks Series are hidden while the switch is off (`lib/boks/series-recorder/switch.ts`); Studio keeps them.
  const seriesOpen = Boolean(series?.allowed && seriesRecorderOpenTo(series));
  /** An author with an open page publishes from My page, straight away (`docs/author-publishing.md`). */
  const [direct, setDirect] = useState(false);
  /** My page and the way of publishing are read (or could not be): where the bare address leads is known. */
  const [steerable, setSteerable] = useState(false);
  const libraryScroll = useRef(0);
  const bookLeave = useRef<(() => void) | null>(null);
  const setBookLeave = useCallback((leave: (() => void) | null) => { bookLeave.current = leave; }, []);

  const author = user && !user.isAnonymous ? user : null;
  const suspended = Boolean(author?.bannedAt);
  // Covers, totals and Series lengths for every screen of the cabinet (`get_my_cabinet`), read again after each change.
  useCabinet();
  useEffect(() => {
    if (!author) return;
    if (refreshKey > 0) void refreshCabinet();
  }, [author, refreshKey]);
  /** Whether a bok has takes of the author's voice, asked when its menu opens. */
  const [takes, setTakes] = useState<{ id: string; count: number } | null>(null);

  // Back from the mail app to a reloaded tab: straight to the code again (pending-email-code.ts).
  useEffect(() => {
    if (!userLoaded || author) return;
    const pending = readPendingEmailCode("author");
    if (!pending || pending.dismissed) return;
    const timer = window.setTimeout(() => setAuthOpen(true), 0);
    return () => window.clearTimeout(timer);
  }, [userLoaded, author]);

  const refreshUser = useCallback(async () => {
    const context = await loadBoksUserContext();
    setUser(context);
    setUserLoaded(true);
    if (context && !context.isAnonymous) {
      setDefaultByline(await loadMyDefaultAuthorName().catch(() => ""));
      setRefreshKey((key) => key + 1);
    }
    return context;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void refreshUser().catch(() => setUserLoaded(true)), 0);
    return () => window.clearTimeout(timer);
  }, [refreshUser]);

  // ------------------------------------------------------------ navigation

  const viewRef = useLatest(view);

  const show = useCallback((next: View, mode: "push" | "replace" | "none" = "push", card?: CardMove) => {
    if (viewRef.current === "library") libraryScroll.current = window.scrollY;
    const [section, id, panel] = next.split("/");
    const hash = section === "bok" ? bokPath(id, panel as BokPanel | "read")
      : next === "library" ? window.location.pathname + window.location.search + "#library" : `#${next}`;
    const sameBok = /^(bok|stats)$/.test(section) && /^(bok|stats)\//.test(viewRef.current)
      && id === viewRef.current.split("/")[1] && panel !== "read" && panel !== "voice"
      && !/\/(read|voice)$/.test(viewRef.current);
    if (mode === "push") {
      // The place this screen is left at, in the framework's own mark: without it Back to a `#view` scrolls to the top.
      if (card?.state) window.history.replaceState({ ...window.history.state, __vinext_scrollX: 0, __vinext_scrollY: window.scrollY }, "");
      const entry = card ? card.state ?? null : viewRef.current === "books" && section === "book-edit" ? { fromBooks: true }
        : viewRef.current === "my-page" && (section === "bok" || section === "profile-preview") ? { fromProfile: true }
        : next.startsWith("my-page-kit/") ? { fromAuthor: true, fromBok: viewRef.current.startsWith("bok/") || viewRef.current.startsWith("stats/") }
        : next.startsWith("bok/") && next.endsWith("/read") ? { readingFrom: viewRef.current }
        : section === "bok" && panel === "voice" ? { voiceFrom: viewRef.current }
        : sameBok && panel ? { panelFrom: viewRef.current }
        : null;
      window.history.pushState(entry, "", hash);
    }
    else if (mode === "replace") window.history.replaceState(card?.state ?? null, "", hash);
    setView(next);
    window.dispatchEvent(new Event("author-view"));
    setSheet(null);
    if (!sameBok && !card?.keepScroll) window.requestAnimationFrame(() => window.scrollTo(0, next === "library" ? libraryScroll.current : 0));
  }, []);

  const publishing = usePublishing({
    w,
    language,
    defaultByline,
    canSend: Boolean(author) && !suspended,
    onNeedAccount: chooseAccount,
    onSent: () => setRefreshKey((key) => key + 1),
    go: (next) => go(next),
    toast: toast.show,
  });

  const profile = useProfileEditor({
    w,
    language,
    enabled: Boolean(author),
    go,
    toast: toast.show,
  });

  const profileRef = useLatest(profile);

  // Who the cabinet speaks as (a comment's "you", the MP3's name, the account button): the saved page.
  useEffect(() => {
    if (!author) return;
    setCabinetAuthor({ handle: profile.saved?.handle ?? author.handle, name: profile.saved?.name || defaultByline || null, photoVersion: profile.saved?.photoVersion ?? null, photo: profile.saved?.photo ?? null });
  }, [author, profile.saved, defaultByline]);

  /** Every move between views; leaving the page editor with changes asks first. */
  function go(next: View) {
    if (next === "my-page" && window.history.state?.fromProfile) {
      window.history.back();
      return;
    }
    if (profileViews.has(view) && !profileViews.has(next) && !profile.requestLeave(() => show(next))) return;
    show(next);
  }

  // The browser's Back and Forward.
  useEffect(() => {
    const onPop = () => {
      const next = viewFromHash();
      const current = viewRef.current;
      if (bookLeave.current && current !== next) {
        window.history.pushState({ fromBooks: next === "books" }, "", `#${current}`);
        bookLeave.current();
        return;
      }
      if (profileViews.has(current) && !profileViews.has(next)) {
        const allowed = profileRef.current.requestLeave(() => show(next, "replace"));
        if (!allowed) {
          window.history.pushState(null, "", `#${current}`);
          return;
        }
      }
      if (current === "library") libraryScroll.current = window.scrollY;
      setView(next);
      setSheet(null);
      if (next === "library" && current.endsWith("/voice")) {
        window.requestAnimationFrame(() => window.scrollTo(0, libraryScroll.current));
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [show]);

  // An invitation: take the token out of the address bar and history.
  useEffect(() => {
    const fromLink = inviteTokenFromHash(window.location.hash);
    let token = fromLink;
    if (fromLink) {
      try {
        window.sessionStorage.setItem(pendingInviteKey, fromLink);
      } catch {
        // Kept in this tab's state only.
      }
      window.history.replaceState(null, "", `${window.location.pathname}#invite`);
    } else {
      try {
        token = window.sessionStorage.getItem(pendingInviteKey);
      } catch {
        token = null;
      }
    }
    const timer = token
      ? window.setTimeout(() => {
          setInviteToken(token);
          setView("invite");
        }, 0)
      : 0;
    // A link opened in a tab where the cabinet is already open changes only
    // the hash: the page does not load again, so listen for it.
    const onHash = () => {
      const next = inviteTokenFromHash(window.location.hash);
      if (!next) return;
      try {
        window.sessionStorage.setItem(pendingInviteKey, next);
      } catch {
        // Kept in this tab's state only.
      }
      window.history.replaceState(null, "", `${window.location.pathname}#invite`);
      setInviteToken(next);
      setView("invite");
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  // What the "My page" entry in the library says.
  useEffect(() => {
    if (!user || user.isAnonymous) return;
    let active = true;
    void Promise.all([
      loadMyAuthorSpace().then((answer) => active && setMyPage(answer)).catch(() => undefined),
      loadPublishing(null).then((answer) => active && setDirect(answer.direct)).catch(() => undefined),
    ]).then(() => { if (active) setSteerable(true); });
    // Access and invitations together: an account the team has invited never sees the page for authors.
    void Promise.all([loadMyAuthorAccess().catch(() => null), loadMyInvites().catch(() => [] as InviteOffer[]), loadMySeriesAccess()]).then(([value, invites, seriesAccess]) => {
      if (!active) return;
      setSeries(seriesAccess);
      setOffers(invites);
      setAccess({ loaded: true, value });
    });
    return () => {
      active = false;
    };
  }, [user, refreshKey]);

  // An author the team prepared a page for comes for that page: after the
  // code from the email, open it straight away - the invitation when there is
  // one to accept, else My page while something waits for their decision.
  // Only from the bare cabinet address, once, and never for someone who
  // already publishes here (their library is what they come for).
  const steered = useRef(false);
  /** Led on once; the library opened after that is the library. */
  const [ledOn, setLedOn] = useState(false);
  useEffect(() => {
    if (steered.current || !access.loaded || view !== "library" || window.location.hash) return;
    if (access.value?.admin) return;
    const firstTime = (access.value?.published ?? 0) === 0;
    if (firstTime && offers.length > 0 && !inviteToken) {
      steered.current = true;
      const timer = window.setTimeout(() => { setLedOn(true); setOffer(offers[0]); setView("invite"); }, 0);
      return () => window.clearTimeout(timer);
    }
    // An author who publishes straight away works from the Workshop (My page is one tap away there).
    if (direct) {
      steered.current = true;
      const timer = window.setTimeout(() => (workshopEnabled ? window.location.replace("/author/desk") : (setLedOn(true), show("my-page", "replace"))), 0);
      return () => window.clearTimeout(timer);
    }
    // Also later: a reply from the team, or a work back from changes, is what they come for.
    if (pageWaits(myPage)) {
      steered.current = true;
      const timer = window.setTimeout(() => { setLedOn(true); show("my-page", "replace"); }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [access, offers, myPage, view, inviteToken, show, direct]);

  // `#series` while the recorder is hidden for authors: back to My page (or the library without one).
  useEffect(() => {
    if (view !== "series" || !access.loaded || seriesOpen) return;
    const timer = window.setTimeout(() => show(direct || myPage?.space ? "my-page" : "library", "replace"), 0);
    return () => window.clearTimeout(timer);
  }, [view, access.loaded, seriesOpen, direct, myPage, show]);

  // The address the page was opened at.
  useEffect(() => {
    const first = viewFromHash();
    if (first !== "library") {
      const timer = window.setTimeout(() => setView(first), 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  // A view that needs what a reload lost goes back to the library.
  const shown: View =
    publishingViews.has(view) ||
    (profileViews.has(view) && !author) ||
    (view === "invite" && !inviteToken && !offer) ||
    (view !== "library" && !author)
      ? "library"
      : view;

  // The preview of one's own page reads the published boks it will list.
  useEffect(() => {
    if (shown !== "profile-preview" || !profile.saved?.handle) return;
    let active = true;
    loadBoksAuthor(profile.saved.handle)
      .then((answer) => active && setPreviewAuthor(answer))
      .catch(() => undefined);
    loadAuthorPageIdentity(profile.saved.handle)
      .then((found) => active && setPreviewExtras({ books: typeof found?.books === "number" ? found.books : 0, card: found?.card === true }))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [shown, profile.saved?.handle]);

  // ------------------------------------------------------------ bok actions

  function openItem(item: AuthorBokSubmission) {
    setSelected(item);
    const manuscript = manuscriptPath(piece(item.id));
    if (manuscript) window.location.assign(manuscript);
    else if (item.status === "published") go(`bok/${item.id}`);
    else openMenu(item);
  }

  /** A bok's menu; "Recordings" shows once its takes are known to exist. */
  function openMenu(item: AuthorBokSubmission) {
    setSheet({ kind: "menu", item });
    if (item.status !== "published" || takes?.id === item.id) return;
    setTakes(null);
    loadTakes(item.id).then(voice => setTakes({ id: item.id, count: voice.takes.length })).catch(() => undefined);
  }

  async function act(item: AuthorBokSubmission, action: BokAction) {
    setBusy(true);
    try {
      if (action === "removeSeries") {
        const workId = piece(item.id)?.series?.workId;
        if (!workId) throw new Error(w.actionFailed);
        await unpublishSpaceWork(workId);
        toast.show(w.seriesRemoved);
      } else if (action === "withdraw") {
        await withdrawMyBok(item.id);
        toast.show(w.withdrawnDone(item.title));
      } else if (action === "restore") {
        await restoreMyBok(item.id);
        const from = item.withdrawnFromStatus;
        toast.show(from === "published" ? w.restoredPublished(item.title) : from === "rejected" ? w.restoredRejected(item.title) : w.restoredReview(item.title));
      } else {
        await deleteMyBok(item.id, confirmTitle);
        toast.show(w.deleted(item.title));
      }
      setSheet(null);
      setConfirmTitle("");
      setRefreshKey((key) => key + 1);
      if (view.startsWith("stats/") || view.startsWith("bok/")) go("library");
    } catch (error) {
      toast.show(readableBoksError(error, w.actionFailed, language));
    } finally {
      setBusy(false);
    }
  }

  function revise(item: AuthorBokSubmission) {
    setSheet(null);
    publishing.revise({ id: item.id, title: item.title, body: item.body, authorName: item.authorName, reviewNote: item.status === "rejected" ? item.reviewNote : null });
  }

  function menuBody(item: AuthorBokSubmission) {
    const read = <SheetAction icon="book" label={w.view} onClick={() => go(`bok/${item.id}/read`)} />;
    const audioUrl = publicationFor(item.id)?.mp3;
    const recordings = takes?.id === item.id && takes.count > 0 && (
      <SheetAction icon="microphone" label={w.voiceRecordings} onClick={() => go(`bok/${item.id}/voice`)} />
    );
    const stats = <SheetAction icon="stats" label={w.stats} onClick={() => go(`stats/${item.id}`)} />;
    const confirm = (action: BokAction) => () => {
      setConfirmTitle("");
      setSheet({ kind: "confirm", action, item });
    };
    if (suspended) {
      return (
        <>
          <div className="notice">
            <p>{w.noticeBody}</p>
          </div>
          {item.status === "published" && read}
          {item.status === "published" && stats}
        </>
      );
    }
    switch (item.status) {
      case "draft":
        return <SheetAction icon="write" label={w.continue} onClick={() => openItem(item)} />;
      case "published":
        return (
          <>
            {read}
            <SheetAction icon="share" label={w.social} onClick={() => go(`my-page-kit/book/${item.id}`)} />
            {stats}
            {recordings}
            {audioUrl && <Mp3Download url={audioUrl} author={item.authorName || authorContext().profile.name} title={item.title}/>}
            {piece(item.id)?.series && <SheetAction icon="playback" label={w.musicCredit} onClick={() => go(`bok/${item.id}/music`)} />}
            {piece(item.id)?.series?.workStatus === "published" && !piece(item.id)?.seriesRemoved &&
              <SheetAction icon="undo" danger label={w.removeSeries} onClick={confirm("removeSeries")} />}
            <SheetAction icon="undo" danger label={w.withdraw} onClick={confirm("withdraw")} />
          </>
        );
      case "pending_review":
        if (piece(item.id)?.series) return <SheetAction icon="book" label={w.openSeries} onClick={() => openItem(item)} />;
        return <SheetAction icon="undo" danger label={w.withdrawReview} onClick={confirm("withdraw")} />;
      case "rejected":
        return (
          <>
            {item.reviewNote && (
              <div className="notice">
                <strong>{w.reason}</strong>
                <p>{item.reviewNote}</p>
              </div>
            )}
            {item.body && <SheetAction icon="write" label={w.revise} onClick={() => window.location.assign(workPath(item.id, "text"))} />}
            <SheetAction icon="undo" danger label={w.withdrawRejected} onClick={confirm("withdraw")} />
          </>
        );
      case "withdrawn":
        return (
          <>
            <SheetAction icon="undo" label={w.restore} onClick={confirm("restore")} />
            {item.body && <SheetAction icon="write" label={w.edit} onClick={() => revise(item)} />}
            <SheetAction icon="trash" label={w.erase} danger onClick={confirm("delete")} />
          </>
        );
      case "archived":
        return (
          <>
            <div className="notice">
              <p>{item.reviewNote ? `${item.reviewNote} ` : ""}{w.archivedBody}</p>
            </div>
            {stats}
            <SheetAction icon="comment" label={w.support} onClick={() => setSheet({ kind: "info", title: w.support, body: w.supportBody })} />
          </>
        );
      default:
        return null;
    }
  }

  function confirmCopy(action: BokAction, item: AuthorBokSubmission, words: CabinetWords) {
    if (action === "removeSeries") return { title: words.removeSeriesTitle, body: words.removeSeriesBody, button: words.removeSeries };
    if (action === "delete") return { title: words.deleteTitle, body: words.deleteBody, button: words.erase };
    if (action === "restore") {
      const from = item.withdrawnFromStatus;
      return {
        title: words.restoreTitle,
        body: from === "published" ? words.restorePublishedBody : from === "rejected" ? words.restoreRejectedBody : words.restoreReviewBody,
        button: words.restore,
      };
    }
    if (item.status === "pending_review") return { title: words.withdrawReviewTitle, body: words.withdrawReviewBody, button: words.confirm };
    if (item.status === "rejected") return { title: words.withdrawRejectedTitle, body: words.withdrawRejectedBody, button: words.confirm };
    return { title: words.withdrawTitle, body: words.withdrawBody, button: words.confirm };
  }

  // ------------------------------------------------------------ sheets

  let sheetNode: React.ReactNode = null;
  if (sheet?.kind === "new") {
    // The old way in (write or upload, then review without a voice) is closed:
    // a bok goes to the editors from My page with its author's reading
    // (`20261122160000_boks_review_needs_voice.sql`).
    sheetNode = (
      <Sheet title={w.closedTitle} closeLabel={w.close} onClose={() => setSheet(null)}>
        <p className="sheet-note">{w.closedBody}</p>
        <p className="sheet-note">{access.value?.admin ? w.closedAdmin : w.closedApply}</p>
      </Sheet>
    );
  } else if (sheet?.kind === "menu") {
    const item = sheet.item;
    sheetNode = (
      <Sheet
        title={item.title}
        closeLabel={w.close}
        onClose={() => setSheet(null)}
        head={{ thumb: <Thumb id={item.id} title={item.title} image={getBokArtwork({id:item.id})} />, byline: item.authorName || `@${author?.handle ?? ""}` }}
      >
        <span className={`status ${statusClass(item.status)}`}>{statusLabel(item.status, w)}</span>
        <div style={{ height: 10 }} />
        {menuBody(item)}
      </Sheet>
    );
  } else if (sheet?.kind === "confirm") {
    const { item, action } = sheet;
    const copy = confirmCopy(action, item, w);
    const isDelete = action === "delete";
    sheetNode = (
      <Sheet title={copy.title} closeLabel={w.close} onClose={() => setSheet(null)}>
        <p>{copy.body}</p>
        <p className="serif" style={{ fontSize: 25, marginTop: 16 }}>
          {item.title}
        </p>
        {isDelete && (
          <input
            className="input-confirm"
            aria-label={item.title}
            placeholder={item.title}
            autoComplete="off"
            value={confirmTitle}
            onChange={(event) => setConfirmTitle(event.target.value)}
          />
        )}
        <div className="sheet-buttons">
          <button type="button" className="btn btn-secondary" onClick={() => setSheet(null)}>
            {w.cancel}
          </button>
          <button
            type="button"
            className={`btn ${isDelete ? "btn-red" : ""}`}
            disabled={busy || (isDelete && confirmTitle.trim() !== item.title.trim())}
            onClick={() => void act(item, action)}
          >
            {copy.button}
          </button>
        </div>
      </Sheet>
    );
  } else if (sheet?.kind === "info") {
    sheetNode = (
      <Sheet title={sheet.title} closeLabel={w.close} onClose={() => setSheet(null)}>
        <p>{sheet.body}</p>
      </Sheet>
    );
  }

  // A guest's page for authors may have started before the app (early-frame.ts): once this account
  // is known to see something else, it goes. The page claims its frame first (children's effects run first).
  useEffect(() => {
    if (!userLoaded || (author && !access.loaded && !inviteToken)) return;
    dropUnclaimedLandingFrame();
  });

  // ------------------------------------------------------------ screens

  if (!userLoaded) {
    return (
      <div className="acab">
        <main className="page detail-page">
          <p className="desk-note">{w.loading}</p>
        </main>
      </div>
    );
  }

  if (!author) {
    // A guest sees what boks offers an author; signing in comes with the application.
    // The page stands outside the cabinet's own styles (`.acab`), which restyle every button.
    return (
      <div className={inviteToken ? "acab" : undefined}>
        {inviteToken ? <InviteSignIn token={inviteToken} onSignIn={() => setAuthOpen(true)} /> : <AuthorLanding access={null} signedIn={false} onSignIn={() => setAuthOpen(true)} />}
        <UserAuthPanel
          open={authOpen}
          surface="author"
          reason="manual"
          guestReadCount={0}
          currentUser={user}
          onClose={() => setAuthOpen(false)}
          onOpenReadBoks={() => undefined}
          onUserChanged={(next) => {
            setUser(next);
            void refreshUser();
          }}
        />
      </div>
    );
  }

  // No cabinet yet: nothing published, no author page, no invitation, not Studio (`docs/author-applications.md`).
  if (!access.loaded && !inviteToken) {
    return (
      <div className="acab">
        <main className="page detail-page">
          <p className="desk-note">{w.loading}</p>
        </main>
      </div>
    );
  }
  const withoutCabinet = access.value && !access.value.admin && access.value.published === 0 && !access.value.hasPage
    && offers.length === 0 && !inviteToken && !myPage?.space && !seriesOpen;
  if (withoutCabinet) return <AuthorLanding access={access.value} signedIn />;

  // The bare address leads on - to the Workshop, My page or an invitation (the effect above). The
  // library used to stand there meanwhile, and then be replaced.
  const leadsOn = !ledOn && view === "library" && !inviteToken && !access.value?.admin && !window.location.hash
    && (!steerable || direct || pageWaits(myPage) || (offers.length > 0 && (access.value?.published ?? 0) === 0));
  if (leadsOn) {
    return (
      <div className="acab">
        <main className="page detail-page">
          <p className="desk-note">{w.loading}</p>
        </main>
      </div>
    );
  }

  // The recorder, on its own page: Studio's paper and ink, outside the cabinet's own styles.
  if (shown === "series" && seriesOpen) {
    return (
      <div className="series-host">
        <div className="series-host__bar">
          <button type="button" onClick={() => go("library")}><Icon name="back" /> {w.seriesBack}</button>
          <h1>boks</h1>
        </div>
        <SeriesRecorder mode="author" />
      </div>
    );
  }

  // A bok's cover as the page shows it: its own Series' first picture (a link-only
  // piece known from My page), else the catalogue's artwork (`getBokArtwork`).
  const pieces = new Map((myPage?.items ?? []).filter((item) => item.bokId && item.work?.seriesPiece).map((item) => [item.bokId!, item.work!.seriesPiece!]));
  // A published bok's own picture (`bok_covers`), served once it is published.
  const ownCovers = new Map((myPage?.items ?? []).filter((item) => item.bokId && item.published && item.coverVersion).map((item) => [item.bokId!, item.coverVersion!]));
  const bokCover = (bokId: string) => (pieces.has(bokId) ? linkOnlyCover(pieces.get(bokId)!) : getBokArtwork({ id: bokId, coverVersion: ownCovers.get(bokId) }));

  let content: React.ReactNode = null;
  if (shown.startsWith("stats/") || shown.startsWith("bok/")) {
    const [route, id, mode] = shown.split("/");
    const known = piece(id);
    const item = selected?.id === id ? selected : known ? submissionOf(known) : null;
    content = mode === "voice" && piece(id)?.status === "published" ? (
      <BokRecordings key={id} id={id} title={item?.title || w.untitled} cover={bokCover(id)} w={w}
        fromLibrary={window.history.state?.voiceFrom === "library"}
        onBack={() => window.history.state?.voiceFrom ? window.history.back() : show(`bok/${id}`, "replace")} />
    ) : (
      <BokDetail
        focusStats={route === "stats"}
        panel={mode === "voice" || mode === "thread" || mode === "music" ? mode : "stats"}
        onPanel={(panel) => go(panel === "stats" ? `bok/${id}` : `bok/${id}/${panel}`)}
        onDismiss={() => window.history.state?.panelFrom ? window.history.back() : show(`bok/${id}`, "replace")}
        reading={mode === "read"}
        onRead={() => go(`bok/${id}/read`)}
        closeReader={() => window.history.state?.readingFrom ? window.history.back() : show(`bok/${id}`, "replace")}
        shareArt={() => go(`my-page-kit/book/${id}`)}
        coverOf={bokCover}
        key={id}
        bokId={id}
        item={item}
        w={w}
        language={language}
        onBack={() => go(window.history.state?.fromProfile ? "my-page" : "library")}
        onMenu={() => item && openMenu(item)}
      />
    );
  } else if (shown === "invite" && (inviteToken || offer)) {
    content = (
      <InviteScreen
        key={inviteToken ?? offer?.inviteId}
        token={inviteToken}
        offer={inviteToken ? null : offer}
        email={user?.email ?? null}
        onAccepted={() => {
          setInviteToken(null);
          setOffer(null);
          setRefreshKey((key) => key + 1);
          // Accepting can change the account's @name, name and photo: read them again.
          void refreshUser();
          profileRef.current.reload();
          // The Workshop is an invited author's home: texts, voice, the way to the open page.
          if (workshopEnabled) window.location.assign("/author/desk");
          else show("my-page", "replace");
        }}
        onSwitchAccount={chooseAccount}
        onDismiss={() => {
          setInviteToken(null);
          setOffer(null);
          show("library", "replace");
        }}
      />
    );
  } else if (isMyPageView(shown)) {
    content = (
      <MyPage
        key={`${shown}-${refreshKey}`}
        view={shown as MyPageView}
        // What was published or hidden on My page shows in the library at once.
        go={(next) => { if (next === "library") setRefreshKey((key) => key + 1); go(next); }}
        toast={toast.show}
        profile={profile}
        onOpenBok={id => go(`bok/${id}`)}
        onIdentityChanged={() => {
          setDefaultByline(authorContext().profile.name);
          setUser(current => current && { ...current, handle: authorContext().profile.handle });
        }}
      />
    );
  } else if (isBooksView(shown)) {
    content = <Books view={shown} leaveGuard={setBookLeave} toast={toast.show} go={next => {
      if (next !== "books") return go(next);
      bookLeave.current = null;
      if (window.history.state?.fromBooks) window.history.back();
      else show("books", "replace");
    }} />;
  } else if (isCardView(shown)) {
    content = <AuthorCardEditor view={shown} go={(next, move) => (move ? show(next, move.replace ? "replace" : "push", move) : go(next))} toast={toast.show} />;
  } else if (publishingViews.has(shown)) {
    content = publishing.render(shown as PublishingView);
  } else if (shown === "profile-preview") {
    const draft = profile.identity(true);
    content = (
      <>
        <AuthorPortraitPage
          identity={{ handle: draft.handle, name: draft.name || `@${draft.handle}`, photo: draft.photo, thumb: draft.photo, focus: "50% 50%" }}
          author={previewAuthor}
          profileLink={typeof window === "undefined" ? "" : authorShareUrl(draft.handle, window.location.origin)}
          following={false}
          busy={false}
          preview={{ label: profile.unsaved ? w.previewDraft : w.previewSaved }}
          books={previewExtras?.books ?? 0}
          card={previewExtras?.card ?? false}
          onToggleFollow={() => undefined}
          onOpenBok={async (id, series) => {
            const preview = await loadSpacePreview(null);
            const item = preview.items.find(item=>item.bokId===id);
            setReading(item ? { item, listen: series?.mode === "listen" } : null);
          }}
          onClose={() => go("my-page")}
        />
        {reading && <WorkPreview item={reading.item} t={previewText} watchFirst={reading.listen} onClose={()=>setReading(null)} />}
      </>
    );
  }

  return (
    <AuthorShell section="hash" signedIn>
    <div className="acab">
      <div hidden={shown !== "library"}>
        <Library
          w={w}
          suspended={suspended}
          suspendedReason={author.banReason ?? null}
          refreshKey={refreshKey}
          onNew={() => {
            if (!direct) { setSheet({ kind: "new" }); return; }
            window.location.assign(authorPath({from:"library"},"add"));
          }}
          coverOf={bokCover}
          invitations={offers.length > 0 || seriesOpen ? (
            <>
            {seriesOpen && series && <SeriesEntry access={series} onOpen={() => go("series")} />}
            {offers.map((item) => (
              <button key={item.inviteId} type="button" className="draft-strip amp-strip amp-strip--attention" onClick={() => { setOffer(item); setView("invite"); }}>
                <span className="draft-icon">
                  <Icon name="book" />
                </span>
                <span>
                  <strong>{item.existingPage ? w.offerExistingTitle : w.offerTitle(item.name ?? "")}</strong>
                  <small>{w.offerHint(item.works)}</small>
                </span>
                <span className="draft-continue">
                  {w.open}
                  <Icon name="arrow" />
                </span>
              </button>
            ))}
            </>
          ) : null}
          onOpen={openItem}
          onMenu={(item) => {
            setSelected(item);
            openMenu(item);
          }}
        />
      </div>
      {content}
      {sheetNode}
      {profile.sheet}
      {toast.node}
    </div>
    </AuthorShell>
  );
}
