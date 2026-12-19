"use client";

import { readPendingEmailCode } from "@/components/boks/pending-email-code";
import { randomBoksId } from "@/lib/boks/browser-id";
import { useCoverInspection } from "@/components/boks/reader/use-cover-inspection";
import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  X,
} from "lucide-react";
import { ReaderHeartIcon, ReaderCommentsIcon, ReaderShareIcon, ReaderMoreIcon, ReaderBookIcon, ReaderBackIcon, ReaderNextIcon, ReaderPlayIcon, ReaderTypeIcon } from "@/components/boks/reader/reader-icons";
import { AuthorSearchContent, authorSearchMessages } from "@/components/boks/author-search/author-search-content";
import type { AuthorSearchResult } from "@/components/boks/author-search/author-search-controller";
import { Button } from "@/components/ui/button";
import { initialMetrics, initialProfile } from "@/components/boks/constants";
import type {
  BoksUserContext,
  Comment,
  Metrics,
  ReaderProfile,
  FeedProvenance,
  RecommendationExperiment,
  Story,
} from "@/components/boks/client-types";
import {
  anonymousReadLimits,
  clearLocalReaderState,
  guestReadDwellMs,
  expectedReadingSeconds,
  getAnonymousBoksReadCount,
  getBrowserId,
  inferReadOutcome,
  profileBump,
  readAnonymousReadState,
  readAnonymousNoticeState,
  readProfile,
  readerSignalsFromProfile,
  readerSlateSize,
  recordAnonymousBoksRead,
  saveAnonymousNoticeState,
  saveProfile,
  touchKind,
} from "@/components/boks/reader-behavior";
import {
  composeReaderRanking,
  recoverReaderPlace,
  shouldLoadMore,
  type HeldPlace,
} from "@/components/boks/reader-place";
import {
  readerKeyAction,
  readerTapAction,
  getScrollBoundary,
  horizontalNavigationIntent,
  horizontalWheelIntent,
  verticalBoundaryIntent,
  verticalBoundaryPull,
  type ReaderNavigationDirection,
} from "@/components/boks/reader-navigation";
import {
  readingMusicWanted,
  startReadingMusic,
  stopReadingMusic,
} from "@/components/boks/reading-music";
import { CinemaMode } from "@/components/boks/cinema/cinema-mode";
import { FormatStatus } from "@/components/boks/cinema/format-controls";
import { ImmersivePoem } from "@/components/boks/poetry/immersive-poem";
import { recordingRequested } from "@/components/boks/recording-mode";
import { ReadingFinale, type FinaleActions } from "@/components/boks/reading-finale";
import { giveScreenBack, takeScreen } from "@/components/boks/reading-fullscreen";
import { loadPoemManifest, poemManifestFor } from "@/components/boks/poetry/poems";
import type { PoemManifest } from "@/lib/boks/poetry/manifest";
import { isBoksSeriesPiece } from "@/components/boks/cinema/series";
import { clockLabel } from "@/components/boks/home/home-data";
import { authorPortraitFor, loadLiveSeries, useLiveSeries } from "@/components/boks/series/live-series";
import { InviteNudge } from "@/components/boks/author-spaces/invite-nudge";
import { HomeSurfaceView } from "@/components/boks/home/home-surface";
import type { OpenMode } from "@/components/boks/home/work-choice";
import { ReaderNav } from "@/components/boks/home/reader-nav";
import {
  seriesPieceFor,
  seriesPieces,
  type SeriesCollection,
  type SeriesPiece,
} from "@/components/boks/series/series-catalogue";
import {
  readHeardSeries,
  rememberHeardSeries,
  rememberSeenSeries,
} from "@/components/boks/series/series-progress";
import {
  fetchVisitorCountry,
  journeyAttribution,
  recordJourneyEvent,
  signupReason,
  type JourneyAttribution,
} from "@/lib/boks/journey";
import {
  countRead,
  dueMilestone,
  markPrompted,
  readFeedbackState,
  saveFeedbackState,
  type FeedbackState,
} from "@/components/boks/feedback";
import { localizeBoksMessage, readableBoksError } from "@/lib/boks/errors";
import {
  emptyFeedNotice,
  effectiveReadingLanguages,
  normalizeReadingLanguages,
  readingLanguageChangeKeepsFeed,
  rememberReadingLanguages,
} from "@/components/boks/reading-languages";
import { displayedLikeCount, formatCompactCount } from "@/components/boks/client-format";
import { attachReaderClock, createReaderClock, type ReaderClock } from "@/components/boks/reader-clock";
import { formatReaderBody, readsAsProse } from "@/components/boks/reader-text";
import { ItalicText } from "@/components/boks/italic-text";
import { stripItalic } from "@/lib/boks/italic";
import { haptic } from "@/components/boks/reader-haptics";
import { AuthorSheet } from "@/components/boks/author-sheet";
import type { AuthorPageIdentity } from "@/components/boks/client-types";
import type { ReaderArrival } from "@/lib/boks/reader-arrival";
import { sharedBokTarget } from "@/lib/boks/shared-bok-redirect";
import { ReaderSheet } from "@/components/boks/reader-sheet";
import { CommentsSheet } from "@/components/boks/comments-sheet";
import { BokLifecycleDialog, type BokLifecycleTarget } from "@/components/boks/admin/bok-lifecycle-dialog";
import {
  createReaderEventQueue,
  flushReaderEventsOnExit,
  type ReaderEventQueue,
} from "@/components/boks/reader-events";
import {
  countReadingRequestMatches,
  loadBoksUserContext,
  loadSupabaseStory,
  recordSupabaseReaderEvents,
  loadBokSlug,
  reportBok,
  setMyReadingLanguages,
  setSupabaseLike,
  submitSupabaseComment,
  loadLiveBokReactions,
  searchBoksAuthors,
  loadMusicCredits,
} from "@/components/boks/supabase-browser-data";
import { musicCreditLine } from "@/lib/boks/music-credit";
import type { ReaderEvent, ReaderEventType, AftertasteTag, TouchKind } from "@/lib/boks/contracts";
import { WhatToRead, type ApplyResult } from "@/components/boks/what-to-read/what-to-read";
import { useReadingRequest } from "@/components/boks/what-to-read/use-reading-request";
import { cancelIntentMotion, captureIntentCover, playIntentMotion, ribbonDuration } from "@/components/boks/what-to-read/intent-motion";
import { isEmptyReadingRequest, normalizeReadingRequest, strictFacets, type ReadingRequest } from "@/lib/boks/facets/request";
import { bokShareUrl } from "@/lib/boks/share-link";
import { authorFromPath, authorPath, bokPath, feedPath, homeSurfaceFromPath, homeSurfacePath, isBokPath, type HomeSurface } from "@/lib/boks/reader-address";
import { emptyReaderSignals, type ReaderSignals } from "@/lib/boks/recommendations";
import { completePendingBoksMagicLinkProfile, consumeBoksMagicLinkRedirectNotice, getCurrentSupabaseUser, supabase } from "@/lib/boks/supabase-client";
import { currentBoksTermsVersion, UserAuthPanel } from "@/components/boks/user-auth-panel";
import { useBoksData } from "@/components/boks/use-boks-data";
import { currentUiLanguage, useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { LetterView } from "@/components/boks/daily/letter";
import { DayCard } from "@/components/boks/daily/day-card";
import { GuestReminderCard, GuestWelcome } from "@/components/boks/daily/guest-cards";
import { OnboardingFrame, type FirstBook, type OnboardingAnswers } from "@/components/boks/onboarding/onboarding-frame";
import { saveStartingPreferences } from "@/components/boks/onboarding/onboarding-data";
import { readOnboardingRecord, shouldInviteToOnboarding, shouldOpenOnboarding, writeOnboardingRecord, type OnboardingRecord } from "@/lib/boks/onboarding/eligibility";
import { guestReminderFor, type GuestReminder } from "@/lib/boks/daily/days";
import { SendLineSheet } from "@/components/boks/daily/send-line";
import { SelectionMenu, usePassageSelection } from "@/components/boks/daily/selection-menu";
import { createLineLink, lineCodePattern, loadLineLink, openDailyLetter, saveLine, shareLine, type DailyLetter } from "@/components/boks/daily/data";
import { useDailyAccount } from "@/components/boks/daily/use-daily-account";
import type { LineSendMode, LineSendResult } from "@/components/boks/daily/send-line";
import { dailyMessages } from "@/components/boks/daily/messages";
import { locatePassage } from "@/lib/boks/daily/passage";
import type { YouSection } from "@/components/boks/you-settings";
import { defineMessages, plural } from "@/lib/i18n/messages";
import { atHandle, bareHandle } from "@/components/boks/reader/handles";
import { BokMenuSheet, type BokReportKind, type BokReportOutcome } from "@/components/boks/reader/bok-menu-sheet";
import { EmptyFeedScreen } from "@/components/boks/reader/empty-feed-screen";
import { FeedbackSheet } from "@/components/boks/reader/feedback-sheet";

import { bokCoverStyle } from "@/components/boks/reader/bok-cover-palette";
import { BoksLogo } from "@/components/boks/reader/boks-logo";
import { bokArtworkStyle, getBokArtwork } from "@/components/boks/reader/bok-artwork";
import { CoverArtwork } from "@/components/boks/reader/cover-artwork";
import { CoverHeading, coverTitleWord } from "@/components/boks/reader/cover-heading";
import { textReadingState, type TextReadingPhase } from "@/components/boks/reader/text-reading-state";
import { useReaderPreferences } from "@/components/boks/reader-preferences";
import { ShareCard } from "@/components/boks/share-card";
import { ReaderProfileView } from "@/components/boks/reader-profile/reader-profile-view";
import { ReaderProfilePrompt } from "@/components/boks/reader-profile/profile-prompt";
import { readerProfilePath } from "@/components/boks/reader-profile/identity";
import type { MyReaderProfile } from "@/components/boks/client-types";
import { signOutBoksUser } from "@/lib/boks/supabase-client";
import { decodeReferral, referralParam, rememberReferralCode } from "@/lib/boks/referral";
import { bokIdFrom } from "@/lib/boks/tracked-links";


/** Drops focus after a mouse click so the reader's Space cannot press the button again. */
function releaseFocus(event: React.MouseEvent<HTMLElement>) {
  if (event.detail > 0) event.currentTarget.blur();
}

/** "Follow", or "Follow @boks" when the byline is a writer the account publishes. */
const messages = defineMessages(
  {
    follow: "Follow",
    following: "Following",
    bokAuthor: "boks author",
    noBackend: "The reader has no backend yet.",
    couldNotRefresh: "Could not refresh feed.",
    couldNotSignIn: "Could not finish sign in.",
    hidden: (title: string) => `“${title}” is hidden from readers. Restore it in Admin → Content → Deleted.`,
    suspendedReading: "This account is suspended. Reading remains available.",
    suspended: "This account is suspended.",
    couldNotLoad: "Could not load boks.",
    unavailable: "This bok is no longer available.",
    couldNotOpen: "Could not open this bok.",
    poemFailed: "This poem could not be opened.",
    findingMore: "Finding more boks for you…",
    everything: "That is everything boks has for you right now.",
    languagesFailed: "Could not change your languages.",
    linkCopied: "Link copied",
    reportFailed: "Could not send that report.",
    likeFailed: "Could not update the like. Try again.",
    followFailed: "Could not update following.",
    noLongerOpen: "That bok is no longer open.",
    joinConversation: "Create a free account to join the conversation.",
    commentsUnavailable: "Comments are not available right now.",
    feedLanguagesFailed: "Could not load the feed in those languages.",
    openSettings: "Open settings",
    signInOrCreate: "Sign in or create an account",
    settings: "Settings",
    signIn: "Sign in",
    moreAboutBok: "More about this bok",
    listenProduction: "listen to the production",
    releaseNext: "release for next bok",
    releasePrevious: "release for previous bok",
    nextBok: "next bok",
    previousBok: "previous bok",
    listenAndRead: "Listen and read",
    listenAndReadPrototype: "Listen and read (prototype, admins only)",
    moveThroughFeed: "Move through the feed",
    previousLabel: "Previous bok",
    nextLabel: "Next bok",
    previous: "previous",
    moreWithoutAccount: (count: number) => `${count} more without an account`,
    alwaysFree:
      "Reading is always free. An account saves your history and helps recommendations learn what you enjoy.",
    notNow: "Not now",
    createAccount: "Create free account",
    hintTouch: "Swipe left for the next bok. Tap the page for likes, comments and more.",
    hintPointer: "Press → for the next bok. Click the page for likes, comments and more.",
    dismiss: "Dismiss",
  },
  {
    ru: {
      follow: "Подписаться",
      following: "Вы подписаны",
      bokAuthor: "автор boks",
      noBackend: "У читалки пока нет сервера.",
      couldNotRefresh: "Не удалось обновить ленту.",
      couldNotSignIn: "Не удалось завершить вход.",
      hidden: (title: string) => `«${title}» скрыт от читателей. Вернуть можно в админке, раздел «Контент», вкладка «Удалённые».`,
      suspendedReading: "Этот аккаунт заблокирован. Читать по-прежнему можно.",
      suspended: "Этот аккаунт заблокирован.",
      couldNotLoad: "Не удалось загрузить boks.",
      unavailable: "Этот текст больше недоступен.",
      couldNotOpen: "Не удалось открыть этот текст.",
      poemFailed: "Не удалось открыть это стихотворение.",
      findingMore: "Подбираем для вас ещё…",
      everything: "Пока это всё, что boks может вам предложить.",
      languagesFailed: "Не удалось сменить языки.",
      linkCopied: "Ссылка скопирована",
      reportFailed: "Не удалось отправить жалобу.",
      likeFailed: "Не удалось обновить лайк. Попробуйте ещё раз.",
      followFailed: "Не удалось обновить подписку.",
      noLongerOpen: "Этот текст уже закрыт.",
      joinConversation: "Создайте бесплатный аккаунт, чтобы участвовать в обсуждении.",
      commentsUnavailable: "Комментарии сейчас недоступны.",
      feedLanguagesFailed: "Не удалось загрузить ленту на этих языках.",
      openSettings: "Открыть настройки",
      signInOrCreate: "Войти или создать аккаунт",
      settings: "Настройки",
      signIn: "Войти",
      moreAboutBok: "Подробнее об этом тексте",
      listenProduction: "слушать постановку",
      releaseNext: "отпустите - следующий текст",
      releasePrevious: "отпустите - предыдущий текст",
      nextBok: "следующий текст",
      previousBok: "предыдущий текст",
      listenAndRead: "Слушать и читать",
      listenAndReadPrototype: "Слушать и читать (прототип, только для админов)",
      moveThroughFeed: "Перемещение по ленте",
      previousLabel: "Предыдущий текст",
      nextLabel: "Следующий текст",
      previous: "назад",
      moreWithoutAccount: (count: number) =>
        `Ещё ${count} ${plural("ru", count, { one: "текст", few: "текста", many: "текстов", other: "текста" })} без аккаунта`,
      alwaysFree:
        "Читать всегда бесплатно. Аккаунт сохранит вашу историю и поможет рекомендациям понять, что вам нравится.",
      notNow: "Не сейчас",
      createAccount: "Создать бесплатный аккаунт",
      hintTouch: "Свайп влево - следующий текст. Нажмите на страницу - лайки, комментарии и не только.",
      hintPointer: "Нажмите → для следующего текста. Кликните по странице - лайки, комментарии и не только.",
      dismiss: "Закрыть",
    },
  }
);

/** The wordmark over a cover is the way home. */
const coverMessages = defineMessages({ home: "boks, home page" }, { ru: { home: "boks, главная" } });

/** The finale's way back to the page a Series piece was opened from. */
const backMessages = defineMessages(
  { home: "Back to home", search: "Back to search", premieres: "Back to premieres", authors: "Back to authors", classics: "Back to the classics" },
  { ru: { home: "На главную", search: "Вернуться к поиску", premieres: "Вернуться к премьерам", authors: "Вернуться к авторам", classics: "Вернуться к классикам" } }
);

/** The tab's title on each of the reader's pages: it follows the page without a reload. */
const surfaceTitles = defineMessages(
  { home: "boks", search: "Search · boks", premieres: "Premieres · boks", authors: "Authors · boks", classics: "Classics · boks" },
  { ru: { home: "boks", search: "Поиск · boks", premieres: "Премьеры · boks", authors: "Авторы · boks", classics: "Классики · boks" } }
);

function backToSurfaceLabel(surface: HomeSurface) {
  return backMessages[currentUiLanguage()][surface];
}

/** The words for a callback or a helper, read in the language of the moment it runs. */
function wordsNow() {
  return messages[currentUiLanguage()];
}

type AuthIntent = "general" | "like" | "comment" | "follow" | "cabinet";

/** How a reader reached a boks no ranker chose for them. See `entryRef`. */
type ReaderEntry = "series" | "share" | "library" | "author" | "letter" | "game" | "search";

/**
 * `exit` is the one that was missing. Until now an outcome was only recorded
 * when the reader moved to the next boks, so the last boks of every session -
 * including every abandoned read - produced neither a completion nor a skip.
 */
type ReadOutcomeReason = "swipe" | "button" | "keyboard" | "exit";

/** Foreground seconds between heartbeats while a boks is open. */
const readerHeartbeatSeconds = 60;
const storyTransitionDurationMs = 480;
/**
 * The pull that changes bok, tuned so it has to be meant.
 *
 * It used to be 104px from the first pixel. A short poem fits on one screen, so
 * it is at its end the moment it opens, and an ordinary flick - the kind made
 * to read - covered 104px and changed bok before the cue could be seen. Now the
 * first stretch counts for nothing and the pull is half as long again.
 */
const touchBoundaryPullThreshold = 150;
const touchBoundaryPullDeadZone = 18;
const wheelBoundaryPullThreshold = 260;
const wheelBoundaryPullDeadZone = 40;
/**
 * A wheel has no "let go", so the wheel going quiet stands in for it - and the
 * armed cue is held on screen at least this long first. Before, a trackpad
 * flick reached the end of its travel in a fraction of a second and changed bok
 * mid-momentum, with the cue gone before it was ever seen.
 */
// Longer than the 300-400 ms pauses trackpad momentum takes in the middle of
// a single swipe (see `onStoryWheel`), or "the wheel went quiet" would fire in
// one of them and change bok mid-momentum - the very thing this replaces.
const wheelReleaseMs = 450;
const wheelArmedMinMs = 320;

type StoryTransitionAxis = "horizontal" | "vertical";

type StoryTransition =
  | { phase: "idle"; direction: null; axis: null }
  | { phase: "entering"; direction: ReaderNavigationDirection; axis: StoryTransitionAxis };

type BoundaryPullState = {
  direction: ReaderNavigationDirection;
  progress: number;
};

type GestureStart = {
  x: number;
  y: number;
  atTop: boolean;
  atBottom: boolean;
  /** `performance.now()` at the start, so a long press is not taken for a tap. */
  at: number;
  msSinceScroll: number;
};

/** Where the reader opens: the feed, or one of the pages over it ("series" is the old name of the home page). */
export type ReaderView = "feed" | "series" | HomeSurface;

/** The Series on the shelf now (the registry), for the "new on the shelf" mark. */
const seriesStoryIds = () => seriesPieces().map((piece) => piece.storyId);

/**
 * A guest who tapped Follow is sent to sign in; the author is remembered here
 * (for the tab, half an hour) so that once signed in they are brought back to
 * that author and the follow goes through - not dropped on the feed to find
 * the author again.
 */
const pendingFollowKey = "boks-pending-follow";

/** A guest's welcome is shown once per browser; the reminders after it are in the notice state. */
const guestWelcomeKey = "boks-guest-welcome-seen";

function readFlag(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeFlag(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode: a card may come back on the next visit.
  }
}

/** Which of the every-two-boks reminders this browser has already shown. */
function shownGuestReminders() {
  const state = readAnonymousNoticeState();
  return new Set(Object.keys(state).filter((key) => /^r\d+$/.test(key) && state[key]).map((key) => Number(key.slice(1))));
}


function rememberPendingFollow(target: { handle: string; authorName?: string }) {
  try { window.sessionStorage.setItem(pendingFollowKey, JSON.stringify({ ...target, at: Date.now() })); } catch { /* storage off: nothing to come back to */ }
}

/**
 * A guest who tapped Like signs up for that like (2026-11-20): it is kept for
 * the sign-in and put on the same bok after it, instead of leaving them in
 * their empty account with nothing liked.
 */
const pendingLikeKey = "boks-pending-like";

function rememberPendingLike(storyId: string) {
  try { window.sessionStorage.setItem(pendingLikeKey, JSON.stringify({ storyId, at: Date.now() })); } catch { /* storage off: they like it again */ }
}

function takePendingLike(): string | null {
  try {
    const raw = window.sessionStorage.getItem(pendingLikeKey);
    if (!raw) return null;
    window.sessionStorage.removeItem(pendingLikeKey);
    const value = JSON.parse(raw) as { storyId?: unknown; at?: unknown };
    if (typeof value.storyId !== "string" || typeof value.at !== "number" || Date.now() - value.at > 30 * 60 * 1000) return null;
    return value.storyId;
  } catch {
    return null;
  }
}

function takePendingFollow(): { handle: string; authorName?: string } | null {
  try {
    const raw = window.sessionStorage.getItem(pendingFollowKey);
    if (!raw) return null;
    window.sessionStorage.removeItem(pendingFollowKey);
    const value = JSON.parse(raw) as { handle?: unknown; authorName?: unknown; at?: unknown };
    if (typeof value.handle !== "string" || typeof value.at !== "number" || Date.now() - value.at > 30 * 60 * 1000) return null;
    return { handle: value.handle, authorName: typeof value.authorName === "string" ? value.authorName : undefined };
  } catch {
    return null;
  }
}

export function ReaderFeed({ initialView = "feed", seriesCollection = null, arrival = null }: {
  initialView?: ReaderView;
  seriesCollection?: SeriesCollection["id"] | null;
  /** What the address opens, drawn from the first paint (`lib/boks/reader-arrival.ts`). */
  arrival?: ReaderArrival | null;
} = {}) {
  const {
    stories,
    comments,
    metrics,
    experiment,
    likedStoryIds,
    supabaseUserId,
    isSupabaseReader,
    provenance,
    status,
    setStatus,
    phase,
    load,
  } = useBoksData();
  // Authors' own Series published from their pages (`live-series.ts`): the
  // feed re-renders when they arrive, so such a bok opens as its Series.
  useLiveSeries();
  useEffect(() => { void loadLiveSeries(); }, []);
  const uiLanguage = useUiLanguage();
  const { t } = useReaderPreferences();
  const [readingPhase, setReadingPhase] = useState<TextReadingPhase>("cover");
  const [textProgress, setTextProgress] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [formatPlaying, setFormatPlaying] = useState(false);
  const [formatEnded, setFormatEnded] = useState(false);
  const [formatLoading, setFormatLoading] = useState(false);
  const formatRequest = useRef(0);
  const storyOpenRequest = useRef(0);
  const exposedStories = useRef(new Set<string>());
  const [publishedSeriesPieces, setPublishedSeriesPieces] = useState<SeriesPiece[]>([]);
  const [seriesSequence, setSeriesSequence] = useState<SeriesPiece[]>([]);
  const [openIssue, setOpenIssue] = useState<({ kind: "unavailable" | "story"; storyId: string; entry: ReaderEntry } | { kind: "audio"; storyId: string }) | null>(null);
  const [aftertastes, setAftertastes] = useState<Record<string, AftertasteTag[]>>({});
  const aftertasteDrafts = useRef<Record<string, AftertasteTag[]>>({});
  const sentAftertastes = useRef(new Set<string>());
  const flushAftertasteRef = useRef<(exit?: boolean) => void>(() => undefined);
  const textRegion = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [profile, setProfile] = useState<ReaderProfile>(initialProfile);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentComposerFocusRequested, setCommentComposerFocusRequested] = useState(false);
  // Comments this reader added or removed, per boks, against the count they
  // were added to. A fresher copy of the boks - a reload, opening it from the
  // library - already includes them and has a different base, so the change
  // stops applying instead of being counted twice.
  const [commentCountDeltas, setCommentCountDeltas] = useState<Record<string, { base: number; added: number }>>({});
  // Hidden from the start. It used to open with the controls showing and
  // flash them again on every new bok; now reading comes first and the
  // controls appear when the reader asks, with a tap.
  const [readerChromeVisible, setReaderChromeVisible] = useState(false);
  /**
   * The language filter in force. Held in a ref because the feed loader is
   * memoised on `load` alone, and a stale closure here would keep serving the
   * previous filter after the reader changed it.
   */
  const readingLanguagesRef = useRef<readonly string[]>([]);
  /**
   * "Что почитать" (docs/reading-facets.md). `readingRequest.ref` is read by
   * every feed request, so the next slate and the fallback keep the
   * conditions; `excludeOnNextLoad` is the bok on screen when they were
   * applied, left out of that one load only. The sheet and the ribbon are
   * overlays: the reader is held while either is up.
   */
  const excludeOnNextLoad = useRef<string | null>(null);
  const [whatToReadOpen, setWhatToReadOpen] = useState(false);
  const [ribbonPlaying, setRibbonPlaying] = useState(false);
  const pendingRibbon = useRef<{ previousCover: HTMLElement | null; kind: ReadingRequest["mood"]; fromBokId: string } | null>(null);
  const [readerScreen, setReaderScreen] = useState<HTMLElement | null>(null);
  /** Forgotten after 30 idle minutes: the next slate comes without conditions, the bok on screen stays. */
  const onReadingRequestExpired = useRef<() => void>(() => undefined);
  const readingRequest = useReadingRequest(() => onReadingRequestExpired.current());
  const [user, setUser] = useState<BoksUserContext | null>(null);
  const [authPanelOpen, setAuthPanelOpen] = useState(false);
  const commentAuthOpen = useRef(false);
  /**
   * Whether the account behind this browser has been looked up yet.
   *
   * The feed loads first and the account is fetched after it, so there is a
   * window in which the reader is signed in and `user` is still null. The
   * sign-up gate read that window as "a guest who has used up their free
   * reads" and opened the account panel over the text on every single page
   * load, for a reader who already had an account. The one promise the product
   * makes is that you open it and read.
   */
  const [identitySettled, setIdentitySettled] = useState(false);
  const [authReason, setAuthReason] = useState<"manual" | "notice" | "required">("manual");
  const [authIntent, setAuthIntent] = useState<AuthIntent>("general");
  const [authInitialSection, setAuthInitialSection] = useState<YouSection | undefined>();
  const [authNotice, setAuthNotice] = useState("");
  const [pendingCommentStoryId, setPendingCommentStoryId] = useState<string | null>(null);
  const [guestReadCount, setGuestReadCount] = useState(0);
  const [guestNoticeStep, setGuestNoticeStep] = useState<{ count: number; kind: GuestReminder } | null>(null);
  // A boks opened from account history is a one-item entry into the current
  // recommendation sequence. Keeping only one prevents previously opened
  // library items from becoming an accidental second feed after it.
  // The bok a link names comes with the page (`BokArrival`): the first in the
  // sequence, on screen before the feed has been asked for.
  const arrivedBok = arrival?.kind === "bok" ? arrival.arrived ?? null : null;
  const [libraryEntry, setLibraryEntry] = useState<HeldPlace | null>(() => arrivedBok ? { story: arrivedBok.story, index: 0 } : null);
  // The boks on screen, carried through reloads - see the block after
  // `rankedStories` and `holdPinnedStory`. `place` applies to `feed`, the feed
  // on screen, with `likedIds` its liked set; `next` is a boks the reader has
  // just acted on, with its counts already settled, for whichever feed
  // replaces this one. `release` marks a reload that changes what the feed may
  // contain - the reading languages - where the boks on screen may no longer
  // belong and is let go.
  const [hold, setHold] = useState<{
    place: HeldPlace | null;
    next: HeldPlace | null;
    feed: readonly Story[];
    likedIds: readonly string[];
    release: boolean;
  }>(() => ({ place: null, next: null, feed: stories, likedIds: likedStoryIds, release: false }));
  // Boks an admin hid from this page. They are gone on the server already;
  // this takes them out of the sequence the page is holding.
  const [hiddenStoryIds, setHiddenStoryIds] = useState<ReadonlySet<string>>(() => new Set());
  const [hideTarget, setHideTarget] = useState<BokLifecycleTarget | null>(null);
  const [readerFlash, setReaderFlash] = useState("");
  /** Something to read to. Off until asked for; see `reading-music.ts`. */
  const [musicOn, setMusicOn] = useState(false);
  /** A poem opens in its own renderer behind the same button. */
  const [poem, setPoem] = useState<PoemManifest | null>(null);
  const likesInFlight = useRef<Set<string>>(new Set());
  /** The bok on screen's totals as the server has them now (`loadLiveBokReactions`). */
  const [liveReactions, setLiveReactions] = useState<Record<string, { othersLikes: number; comments: number }>>({});
  // The one-time "how this works" line - see the effect near the render.
  /*
   * A reader who had it on last time gets it back - but only after they touch
   * something, because no browser will start audio before that and silently
   * failing would leave the button lit with nothing playing.
   */
  useEffect(() => {
    if (!readingMusicWanted()) return;
    const resume = () => {
      startReadingMusic();
      setMusicOn(true);
    };
    window.addEventListener("pointerdown", resume, { once: true });
    return () => window.removeEventListener("pointerdown", resume);
  }, []);

  useEffect(() => () => stopReadingMusic(false), []);

  /**
   * A message for the reader: "Link copied", or why a like, follow, report or
   * language change did not go through. These used to go only to `status`,
   * which the reader shows on the empty-feed screen and nowhere else - so with
   * a bok on screen every one of them vanished, and a failed action looked
   * like a tap that did nothing. `status` still gets it, for that screen.
   */
  const notify = useCallback(
    (message: string) => {
      if (!message) return;
      // A sentence the database or sign-in wrote in English, in the interface language.
      const shown = localizeBoksMessage(message);
      setReaderFlash(shown);
      setStatus(shown);
    },
    [setStatus]
  );
  const [authorSheet, setAuthorSheet] = useState<{
    handle: string;
    authorName?: string;
    follow?: boolean;
    /** The page the address opened, with its name and photo from the server. */
    arrived?: { page: AuthorPageIdentity | null };
  } | null>(() => arrival?.kind === "author" ? { handle: bareHandle(arrival.handle), arrived: { page: arrival.page ?? null } } : null);
  // The author search panel (the magnifier). An author opened from it covers
  // it, and Back from the author returns to the same list.
  const [searchOpen, setSearchOpen] = useState(false);
  // A reader's page (ADR 0018), opened from a comment, the You page or `/r/<handle>`.
  const [readerProfileHandle, setReaderProfileHandle] = useState<string | null>(() => arrival?.kind === "reader" ? bareHandle(arrival.handle).toLowerCase() : null);
  /**
   * What the reader asked for is on its way: a bok chosen on a page, or the
   * page the address names while it is not known whose it is. Until it is
   * here the loading screen stands in its place. It used to be the feed: a
   * tap on one bok showed another for half a second, and so did a shared link.
   * `soft`: opened inside the app, where most arrive before the words of the
   * loading screen need to appear.
   */
  const [onTheWay, setOnTheWay] = useState<{ bokId: string | null; soft: boolean } | null>(() =>
    arrival?.kind === "bok" ? arrival.arrived ? null : { bokId: arrival.id, soft: false } : arrival?.kind === "account" ? { bokId: null, soft: false } : null);
  // The profile form or its invitation is up (`ReaderProfilePrompt`).
  const [profilePromptOpen, setProfilePromptOpen] = useState(false);
  const searchWords = useMessages(authorSearchMessages);
  const coverWords = useMessages(coverMessages);
  // The address bar follows the view (`lib/boks/reader-address.ts`): whether an
  // author page is open, and which bok has its own address right now.
  const authorOpenRef = useRef(false);
  const addressedBok = useRef<string | null>(null);
  /** A bok opened from a page (home, an author) got its own history entry: Back returns to that page. */
  const pushedBokEntry = useRef(false);
  /** The Series piece last chosen on a page, and how: "Try again" repeats that choice. */
  const chosenPiece = useRef<{ storyId: string; mode: OpenMode; sequence: SeriesPiece[] } | null>(null);
  useEffect(() => { authorOpenRef.current = Boolean(authorSheet); }, [authorSheet]);
  /** Where this visit came from; sent once the reader's identity is known. */
  const visitAttribution = useRef<JourneyAttribution | null>(null);
  const visitRecorded = useRef(false);
  /** `?s=` from the address: whose link brought this visit (`lib/boks/referral.ts`). Sent once the identity is known. */
  const incomingReferral = useRef<{ token: string; bokId: string | null } | null>(null);
  /** The milestone being offered, or null. See `components/boks/feedback.ts`. */
  const [feedbackMilestone, setFeedbackMilestone] = useState<number | null>(null);
  /** Once the note is away the sheet stops asking and starts thanking. */
  const [feedbackSent, setFeedbackSent] = useState(false);
  const feedbackState = useRef<FeedbackState>({ reads: 0, prompted: [] });
  const [bokMenuOpen, setBokMenuOpen] = useState(false);
  // The open bok's slug, asked for when its menu opens: "Copy link" has to
  // write in the tap itself, which a lookup in between would cost it.
  const [menuSlug, setMenuSlug] = useState<{ id: string; slug: string | null } | null>(null);
  /**
   * Line of the day (20261117100000). Today's letter state for the account,
   * the letter on screen, the work a letter (or a saved line) opened with its
   * line marked, and a selected line on its way to being sent.
   */
  const dailyWords = useMessages(dailyMessages);
  const [letterView, setLetterView] = useState<{ letter: DailyLetter | null; status: "opening" | "ready" | "error" | "empty"; firstOpening: boolean; note?: string } | null>(null);
  /** `?line=<code>` from a shared link: the line someone sent, opened over its bok once the bok is open. */
  const [pendingLineCode, setPendingLineCode] = useState<string | null>(null);
  const [letterReturn, setLetterReturn] = useState<DailyLetter | null>(null);
  const [passageMark, setPassageMark] = useState<{ storyId: string; passage: string; shown: boolean } | null>(null);
  const [lineDraft, setLineDraft] = useState<{ mode: LineSendMode; storyId: string; passage: string; title: string; authorName: string } | null>(null);
  /** A card waits a moment after a bok arrives, never comes with it. */
  const [cardDue, setCardDue] = useState(false);
  /** Just signed in: the welcome comes now, wherever the reader is in the text. */
  const [justSignedIn, setJustSignedIn] = useState(false);
  const [guestWelcomeSeen, setGuestWelcomeSeen] = useState(true);
  /** The reader introduction is over the reader (docs/onboarding.md). */
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  /** Finished or skipped in this browser; undefined until read, so the cover never flashes the invitation. */
  const [onboardingRecord, setOnboardingRecord] = useState<OnboardingRecord | null | undefined>(undefined);
  const onboardingChecked = useRef(false);
  const initialSearch = useRef(typeof window === "undefined" ? "" : window.location.search);
  /** The introduction's answers were saved and the feed rebuilt with them. */
  const onboardingApplied = useRef<string | null>(null);
  /** A reader who came by a link has moved past the bok it opened (or finished it). */
  const [movedOn, setMovedOn] = useState(false);
  const firstStoryId = useRef<string | null>(null);
  // A reader who came by a link came for that bok: no envelope over it.
  const [arrivedByLink] = useState(() =>
    typeof window !== "undefined" && (window.location.pathname !== "/" || /[?&](bok|author)=/.test(window.location.search))
  );
  /** The bok a letter or a saved line opened; leaving it puts the mark and "Back to the letter" away. */
  const dailyTarget = useRef<{ storyId: string; reached: boolean } | null>(null);
  /** The admin-only "listen and read" prototype. See `components/boks/cinema`. */
  const [cinemaOpen, setCinemaOpen] = useState(false);
  /**
   * `?recording=1`, read once before the address bar is cleaned. Only the
   * admin role turns it into anything - see `recording-mode.ts`.
   */
  const [recordingAsked] = useState(() =>
    typeof window === "undefined" ? false : recordingRequested(window.location.search)
  );
  /** A format took the whole screen, so closing it owes the screen back. */
  const formatTookScreen = useRef(false);
  /** A format silenced music the reader had on, so closing it owes the music back. */
  const musicPausedForFormat = useRef(false);
  /**
   * The series shelf, over the feed rather than instead of it. The feed keeps
   * its place, its clock is paused, and a piece opened from the shelf is loaded
   * into the feed exactly as a boks from the library is - so its like, share and
   * aftertaste are the ordinary ones.
   */
  const [seriesOpen, setSeriesOpen] = useState(initialView !== "feed");
  /** Which page is over the feed while `seriesOpen`: home, search, premieres or authors (redesign v130). */
  const [homeSurface, setHomeSurface] = useState<HomeSurface>(initialView === "feed" || initialView === "series" ? "home" : initialView);
  const surfaceTitleWords = useMessages(surfaceTitles);
  // A page shown over the feed names the tab; the feed gives it back to
  // "boks" once a page has named it (a bok opened from a link keeps its own).
  const titledBySurface = useRef(false);
  const arrivedOnAuthor = Boolean(authorSheet?.arrived);
  useEffect(() => {
    // An author's page the address opened keeps its own title.
    if (arrivedOnAuthor) return;
    if (seriesOpen) titledBySurface.current = true;
    else if (!titledBySurface.current) return;
    document.title = seriesOpen ? surfaceTitleWords[homeSurface] : surfaceTitleWords.home;
  }, [arrivedOnAuthor, seriesOpen, homeSurface, surfaceTitleWords]);
  const [seriesHeard, setSeriesHeard] = useState<ReadonlySet<string>>(() => new Set());
  /** The piece being loaded from the shelf; its card shows a spinner. */
  const [seriesOpening, setSeriesOpening] = useState<string | null>(null);
  const seriesScrollOnOpen = useRef(0);
  /** Whether the format on screen was opened from the shelf, so its end leads back there. */
  const formatFromSeries = useRef(false);
  /**
   * A Series reading the reader turned into text ("Read text"): its "Next"
   * opens the next piece as text too, not the player again (2026-11-20).
   * Any player opening ends it.
   */
  const seriesAsText = useRef(false);
  /** Waiting for the feed to land on this boks before opening its format. */
  /** A Series piece chosen to be read from a home page: its text opens once the bok is on screen. */
  const pendingTextOpen = useRef<string | null>(null);
  const pendingSeriesFormat = useRef<string | null>(null);
  /**
   * A boks the reader reached by their own choice - the shelf, a shared link,
   * their library, an author's page - not through the ranker. Its events carry
   * `entry`, so a comparison of algorithms can leave out reads no algorithm
   * chose. `arrived` turns true once it is on screen; moving off it after that
   * ends the tag.
   */
  const entryRef = useRef<{ storyId: string; entry: ReaderEntry; arrived: boolean } | null>(null);
  /**
   * Where each boks sat in the slate that served it, and which served feed
   * that was. The contract's `rank` is the position in the delivered feed and
   * `feedId` the feed that delivered it - neither is the index on screen,
   * which shifts when a library entry is inserted and keeps counting across
   * appended slates.
   */
  const servedPlacement = useRef<Map<string, { rank: number; feedId: string | null }>>(new Map());
  /**
   * The boks a reading format was opened on, and which format. Time spent
   * listening counts as reading, by decision; the tag lets an analysis tell
   * a listened piece from a read one.
   */
  const formatUsed = useRef<{ storyId: string; format: "poem" | "cinema" } | null>(null);
  const [storyHasMore, setStoryHasMore] = useState(false);
  const [storyTransition, setStoryTransition] = useState<StoryTransition>({ phase: "idle", direction: null, axis: null });
  const [boundaryPull, setBoundaryPull] = useState<BoundaryPullState | null>(null);
  const [pendingLibraryStoryId, setPendingLibraryStoryId] = useState<string | null>(null);
  const visitorId = useRef("anonymous");
  const sessionId = useRef("session");
  const touchStart = useRef<GestureStart | null>(null);
  const pointerStart = useRef<GestureStart | null>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  /** When the text last scrolled - to tell a tap from the touch that stops a flick. */
  const lastScrollAt = useRef(0);
  /** When the current wheel pull became armed, and the timer that commits it. */
  const wheelArmedAt = useRef<number | null>(null);
  const wheelReleaseTimer = useRef<number | null>(null);
  /** Whether the pull cue is armed, so the haptic tick fires once per arming. */
  const pullArmed = useRef(false);
  const wheelTravel = useRef({
    x: 0,
    y: 0,
    lastAt: 0,
    atTop: false,
    atBottom: false,
    allowPrevious: false,
    allowNext: false,
  });
  const wheelBoundaryArmed = useRef({ previous: false, next: false });
  const wheelIdleTimer = useRef<number | null>(null);
  const boundaryPullResetTimer = useRef<number | null>(null);
  const lastWheelNavigationAt = useRef(0);
  const readingClock = useRef<ReaderClock>(createReaderClock());
  const currentStoryRef = useRef<Story | null>(null);
  const recordHeartbeatRef = useRef<(story: Story) => void>(() => undefined);
  const recordTouchRef = useRef<(kind: TouchKind) => void>(() => undefined);
  const recordOutcomeRef = useRef<(reason: ReadOutcomeReason) => void>(() => undefined);
  const openReadBoksRef = useRef<(storyId: string, entry: ReaderEntry) => Promise<boolean>>(async () => false);
  const chromeTimer = useRef<number | null>(null);
  const storyScroll = useRef<HTMLDivElement | null>(null);
  const storyTransitionLocked = useRef(false);
  const storyTransitionTimers = useRef<number[]>([]);
  const storyProgress = useRef<Record<string, number>>({});
  const trackedOutcomes = useRef<Set<string>>(new Set());
  const countedAnonymousStories = useRef<Set<string>>(new Set());
  const metricsRef = useRef<Metrics>(initialMetrics);
  const eventQueue = useRef<ReaderEventQueue | null>(null);
  const experimentRef = useRef<RecommendationExperiment | null>(null);
  const provenanceRef = useRef<FeedProvenance>(provenance);
  const readerSignalsRef = useRef<ReaderSignals>(emptyReaderSignals);

  useEffect(() => {
    metricsRef.current = metrics;
  }, [metrics]);

  useEffect(() => {
    experimentRef.current = experiment;
  }, [experiment]);

  useEffect(() => {
    provenanceRef.current = provenance;
  }, [provenance]);

  useEffect(() => {
    return () => {
      storyTransitionTimers.current.forEach((timer) => window.clearTimeout(timer));
      storyTransitionTimers.current = [];
      storyTransitionLocked.current = false;
      if (boundaryPullResetTimer.current !== null) {
        window.clearTimeout(boundaryPullResetTimer.current);
      }
      if (wheelIdleTimer.current !== null) {
        window.clearTimeout(wheelIdleTimer.current);
      }
      if (wheelReleaseTimer.current !== null) {
        window.clearTimeout(wheelReleaseTimer.current);
      }
    };
  }, []);

  /**
   * Personalized strategies read affinity the reader built by behavior. The
   * reader is never asked to configure genres or moods.
   */
  const readerSignals = useMemo<ReaderSignals>(() => readerSignalsFromProfile(profile), [profile]);

  useEffect(() => {
    readerSignalsRef.current = readerSignals;
  }, [readerSignals]);

  /**
   * One feed request, for a new feed or the next slate. `readingLanguages` is
   * a guest's filter - a signed-in reader's stored choice wins inside the RPC.
   */
  const feedRequest = useCallback(
    (append: boolean): Parameters<typeof load>[0] => ({
      view: "reader",
      limit: readerSlateSize,
      visitorId: visitorId.current,
      sessionId: sessionId.current,
      reader: readerSignalsRef.current,
      readingLanguages: readingLanguagesRef.current,
      readingRequest: isEmptyReadingRequest(readingRequest.ref.current) ? null : readingRequest.ref.current,
      ...(!append && excludeOnNextLoad.current ? { excludeBokId: excludeOnNextLoad.current } : {}),
      ...(append ? { append: true } : {}),
    }),
    // `readingRequest.ref` is a stable ref object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  /** Records each newly served boks' slate position and feed - see `servedPlacement`. */
  const rememberServedPlacement = useCallback((data: unknown, append: boolean) => {
    if (!data || typeof data !== "object") return;
    const served = data as { stories?: Story[]; provenance?: FeedProvenance };
    if (!Array.isArray(served.stories)) return;
    if (!append) servedPlacement.current = new Map();
    const feedId = served.provenance?.feedId ?? null;
    served.stories.forEach((story, rank) => {
      const id = String(story.id);
      // An append skips boks already in the feed; they keep the slate that put them there.
      if (append && servedPlacement.current.has(id)) return;
      servedPlacement.current.set(id, { rank, feedId });
    });
  }, []);

  /**
   * The next slate, added after this one. The reader used to stop dead at the
   * end of the first slate: swipes did nothing and the pull still said
   * "release for next bok". The slate is ranked with everything read so far,
   * so fatigue keeps what was seen out of it; boks already in the feed are
   * skipped by the append. A slate that adds nothing means there is nothing
   * left for this reader, and it is not asked for again this visit.
   */
  const loadingMore = useRef<Promise<void> | null>(null);
  const feedExhausted = useRef(false);
  /** A new feed is on its way; an append now would extend the one it replaces. */
  const fullLoadsInFlight = useRef(0);
  const knownStoryIds = useRef<Set<string>>(new Set());

  /**
   * A new feed. An append still in flight is waited for first: landing after
   * this load, it would add a slate ranked under the old filter to the new
   * feed, and it could take the hold's `release` meant for this one.
   */
  const loadFeed = useCallback(async () => {
    fullLoadsInFlight.current += 1;
    try {
      if (loadingMore.current) await loadingMore.current;
      feedExhausted.current = false;
      const data = await load(feedRequest(false));
      rememberServedPlacement(data, false);
      return data;
    } finally {
      fullLoadsInFlight.current -= 1;
    }
  }, [feedRequest, load, rememberServedPlacement]);

  /**
   * A new feed that changes what the feed may contain - the reading
   * languages - so the boks on screen is let go rather than held.
   */
  const reloadFeedReleasing = useCallback(async () => {
    if (loadingMore.current) await loadingMore.current;
    setHold((current) => ({ ...current, release: true }));
    return loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    onReadingRequestExpired.current = () => {
      // The bok on screen stays; the next slate comes without conditions.
      void loadFeed().catch(() => undefined);
    };
  }, [loadFeed]);

  // Anything the reader does keeps their "Что почитать" request alive.
  useEffect(() => {
    const touch = readingRequest.touch;
    const options = { capture: true, passive: true } as const;
    window.addEventListener("pointerdown", touch, options);
    window.addEventListener("keydown", touch, options);
    window.addEventListener("scroll", touch, options);
    window.addEventListener("wheel", touch, options);
    return () => {
      window.removeEventListener("pointerdown", touch, options);
      window.removeEventListener("keydown", touch, options);
      window.removeEventListener("scroll", touch, options);
      window.removeEventListener("wheel", touch, options);
    };
  }, [readingRequest.touch]);

  const loadMoreFeed = useCallback(async () => {
    if (loadingMore.current || feedExhausted.current || fullLoadsInFlight.current > 0) return;
    const appending = (async () => {
      try {
        const data = await load(feedRequest(true));
        rememberServedPlacement(data, true);
        const fresh = (data?.stories ?? []).filter((story) => !knownStoryIds.current.has(String(story.id)));
        if (!fresh.length) feedExhausted.current = true;
      } catch {
        // Silently: the reader still has boks ahead, and the next approach to
        // the end tries again.
      }
    })();
    loadingMore.current = appending;
    try {
      await appending;
    } finally {
      loadingMore.current = null;
    }
  }, [feedRequest, load, rememberServedPlacement]);

  /**
   * Who is reading, once it can be known. Separate from the feed: a reader
   * whose first feed load failed used to stay a "guest" for the whole visit
   * after a successful retry - likes asked them to sign up, and the 15-boks
   * gate could fire on an account holder.
   */
  const adoptIdentity = useCallback(async (): Promise<BoksUserContext | null> => {
    let context: BoksUserContext | null = null;
    try {
      context = await loadBoksUserContext();
    } catch {
      context = null;
    }
    setUser(context);
    return context;
  }, []);

  useEffect(() => {
    visitorId.current = getBrowserId("boks-reader");
    feedbackState.current = readFeedbackState();
    sessionId.current = `${Date.now()}-${randomBoksId()}`;
    // The first feed request below reads the ref, so it gets the stored
    // profile now; state follows on the next tick. Deferring both ranked every
    // returning reader's first slate - usually the whole visit - as a stranger.
    const storedProfile = readProfile();
    readerSignalsRef.current = readerSignalsFromProfile(storedProfile);
    const profileTimer = window.setTimeout(() => setProfile(storedProfile), 0);
    // Read before the address bar is cleaned below, which would take the utm
    // tags and the shared-link marker with it.
    // A shared link carries the boks id. Strip it from the address bar once it
    // has been used, so a refresh does not reopen it over the reader's feed.
    const params = new URLSearchParams(window.location.search);
    const shared = params.get("bok") ?? (arrival?.kind === "bok" ? arrival.id : null);
    // `/b/<slug>` is counted as the shared link it is (`shared-bok-redirect.ts`).
    visitAttribution.current = journeyAttribution(
      shared && !params.has("bok")
        ? new URL(sharedBokTarget({ id: shared, search: window.location.search, referrer: document.referrer, hostname: window.location.hostname }), window.location.origin).href
        : window.location.href,
      document.referrer
    );
    const sharedLine = params.get("line");
    // A letter's links: the bok's comments open over it; the footer opens the letters' settings.
    const sharedComments = params.get("comments") === "1";
    const settingsSection = params.get("settings") === "notifications" ? "notifications" as const : null;
    // `?cabinet=me`, a letter's «Открыть мой кабинет»: the reader's own page, or sign-in first.
    const ownCabinet = params.get("cabinet") === "me";
    const sharedAuthor = params.get("author") ?? (arrival?.kind === "author" ? arrival.handle : null);
    // `/r/<handle>` hands a reader's page to the reader (`app/r/[handle]`).
    const sharedReader = params.get("reader") ?? (arrival?.kind === "reader" ? arrival.handle : null);
    const referralToken = params.get(referralParam);
    if (referralToken) incomingReferral.current = { token: referralToken, bokId: shared };
    // The address says what is open, without what it came with: a refresh is a
    // new page load, and it should not arrive through a tracked link twice.
    const here = window.location.pathname;
    const entry = window.history.state as { boksView?: string } | null;
    if (sharedReader) window.history.replaceState({ boksView: "reader", landed: true }, "", readerProfilePath(bareHandle(sharedReader)));
    else if (sharedAuthor) {
      // Come back to an author's page opened inside the app (from their books,
      // by a reload): its entry keeps what Back returns to. Any other is landed on.
      const opened = entry?.boksView === "author" && authorFromPath(here) !== null;
      window.history.replaceState(opened ? entry : { boksView: "author", landed: true }, "", authorPath(bareHandle(sharedAuthor)));
    } else if (arrivedBok) {
      // On screen already, chosen by the reader who followed the link.
      addressedBok.current = arrivedBok.story.id;
      entryRef.current = { storyId: arrivedBok.story.id, entry: "share", arrived: true };
      window.history.replaceState({ boksView: "bok", bokId: arrivedBok.story.id }, "", bokPath(arrivedBok.slug ?? arrivedBok.story.id));
    } else if (shared) window.history.replaceState(null, "", isBokPath(here) ? here : feedPath);
    else if (referralToken || settingsSection || ownCabinet || params.has("link")) window.history.replaceState(null, "", here);

    // The filter has to be in place before the first feed request, or the
    // reader's first page is unfiltered and then changes under them.
    readingLanguagesRef.current = effectiveReadingLanguages(null);
    const seriesTimer = window.setTimeout(() => {
      setSeriesHeard(readHeardSeries());
      if (initialView !== "feed") rememberSeenSeries(seriesStoryIds());
    }, 0);

    loadFeed()
      .then(async () => {
        const context = await adoptIdentity();
        // The identity is now known, whichever way it came out. Until this
        // moment nobody is a guest - see `isGuestReader`.
        setIdentitySettled(true);
        // An account's stored languages are the authority. If they differ from
        // what the first request used - a reader signed in on a new device -
        // adopt them and reload once, rather than leaving the page showing a
        // filter the account does not have.
        const accountLanguages = effectiveReadingLanguages(context?.readingLanguages);
        if (accountLanguages.join() !== readingLanguagesRef.current.join()) {
          readingLanguagesRef.current = accountLanguages;
          await reloadFeedReleasing();
        }
        setGuestReadCount(getAnonymousBoksReadCount());
        // A link that did not work. A reader who is signed in anyway - an old
        // link tapped twice - has nothing to fix and is not interrupted. For
        // anyone else the panel opens on sign-in with the reason, and can be
        // closed: it used to open as the forced guest gate, with no way out
        // and a message about having read 15 boks.
        const magicLinkNotice = consumeBoksMagicLinkRedirectNotice();
        if (magicLinkNotice && !(context && !context.isAnonymous)) {
          setAuthNotice(magicLinkNotice);
          setAuthReason("manual");
          setAuthIntent("general");
          setAuthPanelOpen(true);
          setReaderChromeVisible(true);
        }
        // A link that names no bok (a slug nothing has) says so rather than
        // quietly opening the feed.
        if (arrivedBok) {
          // Nothing to open: the reader may be well into it by now.
          if (sharedLine && lineCodePattern.test(sharedLine)) setPendingLineCode(sharedLine);
          if (sharedComments) setPendingCommentStoryId(arrivedBok.story.id);
        } else if (shared && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(shared)) {
          setOnTheWay(null);
          setOpenIssue({ kind: "unavailable", storyId: shared, entry: "share" });
        } else if (shared) {
          const opened = await openReadBoksRef.current(shared, "share");
          if (opened && sharedLine && lineCodePattern.test(sharedLine)) setPendingLineCode(sharedLine);
          if (opened && sharedComments) setPendingCommentStoryId(shared);
        }
        if (ownCabinet && context && !context.isAnonymous && context.handle) setReaderProfileHandle(context.handle.toLowerCase());
        if (settingsSection || (ownCabinet && !(context && !context.isAnonymous && context.handle))) {
          setAuthReason("manual");
          setAuthIntent("general");
          setAuthInitialSection(settingsSection ?? undefined);
          setAuthPanelOpen(true);
          setReaderChromeVisible(true);
        }
        // You or the reader's own page is open now: nothing is waited for.
        if (!shared) setOnTheWay(null);
      })
      .catch((error) => {
        notify(error.message);
        setOnTheWay(null);
        // The account is still worth knowing - see `adoptIdentity`.
        void adoptIdentity();
      })
      // A failed feed load must still settle the identity, or a real guest
      // never meets the sign-up gate at all.
      .finally(() => setIdentitySettled(true));
    return () => {
      window.clearTimeout(profileTimer);
      window.clearTimeout(seriesTimer);
    };
    // `initialView` and `arrival` are the route's, fixed for the life of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adoptIdentity, loadFeed, notify, reloadFeedReleasing, setStatus]);

  useEffect(() => {
    const detach = attachReaderClock(readingClock.current);
    return detach;
  }, []);

  /**
   * A heartbeat per minute of foreground time. Reading time is cumulative per
   * boks and rolled up with a maximum, so a duplicate or a late heartbeat is
   * harmless - and a reader who lingers then closes the tab still contributes
   * the minutes they actually spent.
   */
  useEffect(() => {
    const timer = window.setInterval(() => {
      const story = currentStoryRef.current;
      if (!story) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (readingClock.current.activeSeconds() < readerHeartbeatSeconds) return;
      recordHeartbeatRef.current(story);
    }, readerHeartbeatSeconds * 1000);

    return () => window.clearInterval(timer);
  }, []);

  /**
   * The reader who stops reading and leaves used to be invisible: the outcome
   * only fired when they moved to the next boks, so the last read of every
   * session recorded nothing.
   *
   * The outcome is recorded when the read genuinely ends - the page is being
   * torn down, or the reader has left the feed. Deliberately NOT on every
   * `visibilitychange`: glancing at a notification three seconds in would
   * otherwise lock in a "skip" that the next five minutes of reading could
   * never correct, because a boks gets one verdict per session. Backgrounding
   * emits a heartbeat instead, so the time and progress are still recorded and
   * the verdict stays open.
   */
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState !== "hidden") return;
      flushAftertasteRef.current(true);
      const story = currentStoryRef.current;
      if (story) recordHeartbeatRef.current(story);
    };
    // A page kept in the back/forward cache comes back - iOS Safari does this
    // for every link followed and returned from - so that is backgrounding,
    // not an ending, and the verdict stays open.
    const onTeardown = (event?: PageTransitionEvent) => {
      if (event?.persisted) onHidden();
      else { flushAftertasteRef.current(true); recordOutcomeRef.current("exit"); }
    };

    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", onTeardown);

    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", onTeardown);
      onTeardown();
    };
  }, []);

  /**
   * One queue for the life of the page. Events go to Supabase once the reader
   * has a Supabase feed; until then the queue holds them (a transient failure
   * keeps a batch), so nothing recorded before the first feed lands is lost,
   * and nothing is sent anywhere else.
   */
  const isSupabaseReaderRef = useRef(isSupabaseReader);
  useEffect(() => {
    isSupabaseReaderRef.current = isSupabaseReader;
  }, [isSupabaseReader]);
  useEffect(() => {
    const queue = createReaderEventQueue({
      transport: async (events, delivery) => {
        if (!isSupabaseReaderRef.current) throw new Error(wordsNow().noBackend);
        await recordSupabaseReaderEvents(events, delivery);
      },
    });

    eventQueue.current = queue;
    const stopExitFlush = flushReaderEventsOnExit(queue);

    return () => {
      stopExitFlush();
      queue.dispose();
      eventQueue.current = null;
    };
  }, []);

  const hideReaderChrome = useCallback(() => {
    if (!commentOpen) setReaderChromeVisible(false);
  }, [commentOpen]);

  /**
   * The explicit request for the controls: a tap shows them, the next tap
   * hides them. No timer - someone who asked for the controls to like a piece
   * should not watch them fade while deciding. Scrolling, which means reading
   * has resumed, hides them. Changing boks does not: the controls belong to
   * the reader and follow them through the feed.
   */
  const toggleReaderChrome = useCallback(() => {
    if (chromeTimer.current) window.clearTimeout(chromeTimer.current);
    chromeTimer.current = null;
    setReaderChromeVisible((visible) => (visible && !commentOpen ? false : true));
  }, [commentOpen]);

  const revealReaderChrome = useCallback((hideAfterMs = 5200) => {
    setReaderChromeVisible(true);
    if (chromeTimer.current) window.clearTimeout(chromeTimer.current);
    if (hideAfterMs > 0) {
      chromeTimer.current = window.setTimeout(() => {
        if (!commentOpen) setReaderChromeVisible(false);
      }, hideAfterMs);
    }
  }, [commentOpen]);

  useEffect(() => {
    if (!supabase) return;

    /**
     * Reload for a sign-in, not for every `SIGNED_IN`. auth-js emits it again
     * whenever the tab becomes visible and the session is recovered, and when
     * a guest session is created - so returning to the app, or a new guest's
     * first load, fetched the whole feed a second time, wrote another served
     * feed and rebuilt everything around the boks on screen. The identity is
     * taken from `INITIAL_SESSION`, which every subscriber receives first.
     */
    let lastIdentity: string | null = null;
    const result = supabase.auth.onAuthStateChange((event, session) => {
      const identity = session?.user ? `${session.user.id}:${session.user.is_anonymous ? "guest" : "account"}` : "";
      if (event === "INITIAL_SESSION") {
        lastIdentity = identity;
        return;
      }
      if (event !== "SIGNED_IN" || identity === lastIdentity) return;
      lastIdentity = identity;
      // A guest session being created: the first feed load already covers it.
      if (!session?.user || session.user.is_anonymous) return;
      // A new account's languages govern the next boks, while its reader can
      // still return to the open conversation on the current one.
      const keepCommentBok = commentAuthOpen.current;
      completePendingBoksMagicLinkProfile(currentBoksTermsVersion)
        .then(async () => {
          // The same settling as a page load: the account, who it follows, and
          // its stored languages, which are the authority once there is one.
          const nextUser = await adoptIdentity();
          const accountLanguages = effectiveReadingLanguages(nextUser?.readingLanguages);
          const languagesChanged = accountLanguages.join() !== readingLanguagesRef.current.join();
          if (languagesChanged) {
            readingLanguagesRef.current = accountLanguages;
          }
          (languagesChanged && !keepCommentBok ? reloadFeedReleasing() : loadFeed()).catch((error) =>
            notify(error instanceof Error ? error.message : wordsNow().couldNotRefresh)
          );
        })
        .catch((error) => notify(error instanceof Error ? error.message : wordsNow().couldNotSignIn));
    });

    return () => result.data.subscription.unsubscribe();
  }, [adoptIdentity, loadFeed, notify, reloadFeedReleasing, setStatus]);

  useEffect(() => {
    return () => {
      if (chromeTimer.current) window.clearTimeout(chromeTimer.current);
    };
  }, []);

  /**
   * Records one attributed behavior signal. Every field the recommendation spec
   * requires is filled here, at the one place that knows the story, its feed
   * rank, the assigned algorithm and how long the reader has been on it.
   */
  const recordReaderEvent = useCallback(
    (eventType: ReaderEventType, story: Story, value = 1, metadata: Record<string, unknown> = {}) => {
      if (!exposedStories.current.has(story.id)) return;
      const experimentContext = experimentRef.current;
      const activeSeconds = readingClock.current.activeSeconds();
      const placement = servedPlacement.current.get(story.id);
      const entry = entryRef.current?.storyId === story.id ? entryRef.current.entry : null;
      const format = formatUsed.current?.storyId === story.id ? formatUsed.current.format : null;

      const event: ReaderEvent = {
        eventType,
        storyId: story.id,
        value: Math.max(0, Math.round(value)),
        activeSeconds,
        progress: Math.round((storyProgress.current[story.id] ?? 0) * 1000) / 1000,
        algorithmId: experimentContext?.algorithmId ?? "unassigned",
        experimentKey: experimentContext?.experimentKey ?? "",
        userSegment: experimentContext?.userSegment ?? "general",
        surface: "reader",
        // A boks no slate served - opened from a link or the library - has no
        // rank; `entry` says so, and the database stores 0.
        rank: placement?.rank ?? 0,
        clientElapsedSeconds: activeSeconds,
        sessionId: sessionId.current,
        visitorId: visitorId.current,
        // Derived from the real word count, not from `minutes`: every published
        // boks currently reports one minute, so the old estimate was a constant.
        estimatedSeconds: expectedReadingSeconds(story),
        feedId: placement?.feedId ?? null,
        servingBackend: provenanceRef.current.servingBackend,
        labelingVersion: provenanceRef.current.labelingVersion,
        metadata: { ...metadata, ...(entry ? { entry } : {}), ...(format ? { format } : {}) },
      };

      // The account library's "read" time comes from these events too.
      eventQueue.current?.record(event);
    },
    []
  );

  /**
   * Feed order comes from the ranking, not from the browser. A boks opened
   * from the account is inserted at the reader's current place; the item after
   * it remains the next recommendation.
   */
  const rankedStories = useMemo(() => {
    return composeReaderRanking(stories, libraryEntry, hold.place, hiddenStoryIds);
  }, [hiddenStoryIds, hold.place, libraryEntry, stories]);

  /*
   * A new feed has landed. Whatever the reader was looking at stays under
   * them: a reload re-ranks, so the old index can name a different boks in the
   * new feed, and the boks itself may have left the slate.
   *
   * That was a family of bugs. A like pushed the liked boks out of the slate
   * (fatigue) and the reader was moved to a stranger's piece. A shared link
   * opened its boks and then lost it when the page's second feed request - the
   * one that adopts the account's reading languages - landed on top.
   *
   * So the boks on screen is found by id in the new feed, or carried into it
   * at the reader's place - unless the reload changed the reading languages,
   * which is a new feed on purpose and may exclude the boks. A boks the reader has just acted on (`next`) is
   * carried with the counts its action settled. Anything else carried out of
   * the slate is given the same convention: its total without this reader's
   * like, which moves to local state, because the new feed will not report a
   * like on a boks it does not contain.
   *
   * Done during render - React's pattern for state that follows a prop - so no
   * frame is committed with the wrong boks. Done in an effect, that frame
   * existed, and the arrival effect logged an impression for it, scrolled to
   * the top, and then did both again for the right one.
   */
  if (stories !== hold.feed) {
    const shown = composeReaderRanking(hold.feed, libraryEntry, hold.place, hiddenStoryIds);
    const onScreen: Story | undefined = shown[selectedIndex];
    const acted = hold.next && (!onScreen || onScreen.id === hold.next.story.id) ? hold.next : null;
    const likedOnScreen = Boolean(onScreen && hold.likedIds.includes(onScreen.id));
    const place: HeldPlace | null =
      acted ??
      (onScreen && !hold.release
        ? { story: { ...onScreen, likes: Math.max(0, onScreen.likes - (likedOnScreen ? 1 : 0)) }, index: selectedIndex }
        : null);

    setHold({ place, next: null, feed: stories, likedIds: likedStoryIds, release: false });
    if (place && !acted && likedOnScreen) {
      setLiked((state) => (onScreen.id in state ? state : { ...state, [onScreen.id]: true }));
    }
    if (place) {
      const next = composeReaderRanking(stories, libraryEntry, place, hiddenStoryIds);
      setSelectedIndex(recoverReaderPlace(next.map((story) => story.id), place.story.id, selectedIndex));
    } else if (hold.release) {
      // A deliberately new feed starts at its beginning.
      setSelectedIndex(0);
    }
  }

  const currentStory = rankedStories[selectedIndex] ?? rankedStories[0];
  /**
   * Stored text is whatever the author pasted. Shaping it - reflowing wrapped
   * prose, keeping stanza breaks, dropping a repeated title - happens once per
   * boks rather than on every render.
   */
  const storyBlocks = useMemo(
    () => (currentStory ? formatReaderBody(currentStory.body, currentStory.title) : []),
    [currentStory]
  );
  const currentStoryId = currentStory?.id;

  /**
   * The ribbon, once the bok a reading request brought is on screen. The new
   * bok is already committed underneath; the ribbon only reveals it, and
   * gestures and the clock are held while it runs (`ribbonPlaying`).
   */
  useEffect(() => {
    const ribbon = pendingRibbon.current;
    if (!ribbon || !currentStoryId || currentStoryId === ribbon.fromBokId) return;
    pendingRibbon.current = null;
    let fallback = 0;
    const frame = window.requestAnimationFrame(() => {
      const anchor = coverRef.current?.querySelector("[data-intent-slot=\"cover\"]") ?? null;
      if (!readerScreen || !anchor || !ribbon.previousCover) return;
      setRibbonPlaying(true);
      const finish = () => {
        window.clearTimeout(fallback);
        setRibbonPlaying(false);
      };
      // `done` fires only when the ribbon ran to the end; a cancelled one is caught here.
      fallback = window.setTimeout(finish, ribbonDuration + 400);
      playIntentMotion(readerScreen, { kind: ribbon.kind, anchor, previousCover: ribbon.previousCover, coverBox: coverRef.current, done: finish });
    });
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [currentStoryId, readerScreen]);

  useEffect(() => () => cancelIntentMotion(), []);
  useEffect(() => {
    if (!bokMenuOpen || !currentStoryId) return;
    let live = true;
    void loadBokSlug(currentStoryId).then((slug) => { if (live) setMenuSlug({ id: currentStoryId, slug }); });
    return () => { live = false; };
  }, [bokMenuOpen, currentStoryId]);
  const currentComments = comments.filter((comment) => comment.storyId === currentStory?.id);
  const currentCommentDelta = currentStory ? commentCountDeltas[currentStory.id] : undefined;
  const currentCommentCount = currentStory
    ? Math.max(
        0,
        currentStory.commentsCount +
          (currentCommentDelta && currentCommentDelta.base === currentStory.commentsCount ? currentCommentDelta.added : 0),
        // Comments others wrote since the slate (`liveReactions`).
        liveReactions[currentStory.id]?.comments ?? 0
      )
    : 0;
  const currentAuthorLabel = currentStory?.authorName || (atHandle(currentStory?.authorHandle) || wordsNow().bokAuthor);
  /** Who made the music, when the author named it (`loadMusicCredits`). */
  const [musicCredits, setMusicCredits] = useState<Record<string, string>>(() => arrivedBok?.musicBy ? { [arrivedBok.story.id]: arrivedBok.musicBy } : {});
  useEffect(() => {
    let active = true;
    // A credit is a courtesy line: without it the cover is simply as before.
    loadMusicCredits().then((credits) => { if (active) setMusicCredits(credits); }, () => undefined);
    return () => { active = false; };
  }, []);
  const currentMusicBy = currentStory ? musicCredits[currentStory.id] : undefined;
  const persistedLikedStoryIds = useMemo(() => new Set(likedStoryIds), [likedStoryIds]);

  // Ask for the next slate a few boks before the end, so it is there in time.
  useEffect(() => {
    knownStoryIds.current = new Set(rankedStories.map((story) => story.id));
    if (!isSupabaseReader || !shouldLoadMore(rankedStories.length, selectedIndex)) return;
    void loadMoreFeed();
  }, [isSupabaseReader, loadMoreFeed, rankedStories, selectedIndex]);
  const isCurrentStoryLiked = currentStory ? liked[currentStory.id] ?? persistedLikedStoryIds.has(currentStory.id) : false;
  const currentLive = currentStory ? liveReactions[currentStory.id] : undefined;
  const currentLikeCount = currentStory
    ? currentLive
      ? currentLive.othersLikes + (isCurrentStoryLiked ? 1 : 0)
      : displayedLikeCount(currentStory.likes, persistedLikedStoryIds.has(currentStory.id), isCurrentStoryLiked)
    : 0;
  // Nobody is a guest before the account lookup has answered.
  const isGuestReader = identitySettled && isSupabaseReader && (!user || user.isAnonymous);

  // One visit per page load, sent only once the reader's identity has settled:
  // recorded earlier, a signed-in reader's visit would arrive with no user and
  // be counted as a guest's, and the funnel would be wrong in the direction
  // that flatters it.
  useEffect(() => {
    if (!identitySettled || visitRecorded.current || !visitAttribution.current) return;
    visitRecorded.current = true;
    const attribution = visitAttribution.current;
    // The country comes from our own Worker, off the reading path: the visit
    // waits for it, the reader does not.
    void fetchVisitorCountry().then((country) =>
      recordJourneyEvent(
        { event: "visit", attribution, country },
        { visitorId: visitorId.current, sessionId: sessionId.current }
      )
    );
  }, [identitySettled]);
  const hasSignedInAccount = Boolean(user && !user.isAnonymous);

  // Someone's link brought this visit: tell the database once, after the
  // identity is known (it ignores the referrer's own visits and devices).
  // Not behind the analytics gate: it is a reader's reward, not a statistic.
  useEffect(() => {
    if (!identitySettled || !incomingReferral.current || !supabase) return;
    const { token, bokId } = incomingReferral.current;
    incomingReferral.current = null;
    const referral = decodeReferral(token);
    if (!referral) return;
    void supabase.rpc("record_reader_referral_visit", {
      p_code: referral.code,
      p_visitor_id: visitorId.current,
      p_bok: bokIdFrom(bokId),
      p_share: referral.shareId,
    }).then(() => undefined, () => undefined);
  }, [identitySettled]);

  // A signed-in reader's links carry their code; signing out takes it away.
  const signedInUserId = hasSignedInAccount ? user?.userId ?? null : null;
  useEffect(() => {
    if (!identitySettled) return;
    if (!signedInUserId || !supabase) {
      rememberReferralCode(null);
      return;
    }
    let active = true;
    void supabase.rpc("get_my_referral_code", { p_visitor_id: visitorId.current }).then(
      ({ data }) => { if (active) rememberReferralCode(typeof data === "string" ? data : null); },
      () => undefined,
    );
    return () => { active = false; };
  }, [identitySettled, signedInUserId]);
  /** Why a guest was last asked to sign in: the limit and a reminder send them back to reading after. */
  const signupReasonRef = useRef<"manual" | "notice" | "required" | null>(null);
  // Back from the mail app to a reloaded tab: straight to the code again
  // (pending-email-code.ts). Not a new prompt, so no journey event.
  const pendingCodeChecked = useRef(false);
  useEffect(() => {
    if (!identitySettled || pendingCodeChecked.current) return;
    const pending = hasSignedInAccount ? null : readPendingEmailCode("reader");
    if (!pending || pending.dismissed) {
      pendingCodeChecked.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      // Marked here, not above: a re-render that cancels the timer tries again.
      pendingCodeChecked.current = true;
      signupReasonRef.current = pending.reason;
      setAuthReason(pending.reason);
      setAuthIntent(pending.intent);
      setAuthInitialSection(undefined);
      setAuthNotice("");
      setAuthPanelOpen(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [identitySettled, hasSignedInAccount]);
  const day = useDailyAccount({ identitySettled, userId: hasSignedInAccount ? user?.userId ?? null : null });
  // The bok on screen asks for its totals again when it arrives and when the
  // reader comes back to the tab, so likes given elsewhere meanwhile show.
  // One small request per bok; nothing while the tab is hidden.
  const liveStoryId = currentStory?.id ?? null;
  const liveAccountId = isSupabaseReader && hasSignedInAccount ? user?.userId ?? null : null;
  useEffect(() => {
    if (!isSupabaseReader || !identitySettled || !liveStoryId) return;
    let cancelled = false;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      void loadLiveBokReactions(liveStoryId, liveAccountId)
        .then((live) => {
          // A tap still on its way decides the heart; the server's answer would be older.
          if (cancelled || likesInFlight.current.has(liveStoryId)) return;
          setLiveReactions((state) => ({ ...state, [liveStoryId]: { othersLikes: live.othersLikes, comments: live.comments } }));
          if (liveAccountId) setLiked((state) => (state[liveStoryId] === live.likedByMe ? state : { ...state, [liveStoryId]: live.likedByMe }));
        })
        .catch(() => undefined);
    };
    const timer = window.setTimeout(refresh, 400);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [isSupabaseReader, identitySettled, liveStoryId, liveAccountId]);
  // Signed in after tapping Like as a guest, or at the guest limit or a
  // reminder: back to the bok, with the like on it. Someone who opened the
  // account themselves stays in it.
  useEffect(() => {
    if (!hasSignedInAccount) return;
    const likedId = takePendingLike();
    const reason = signupReasonRef.current;
    signupReasonRef.current = null;
    if (!likedId && reason !== "required" && reason !== "notice") return;
    const timer = window.setTimeout(() => {
      setAuthPanelOpen(false);
      if (!likedId) return;
      setLiked((state) => ({ ...state, [likedId]: true }));
      void getCurrentSupabaseUser()
        .then((account) => setSupabaseLike(account?.id ?? null, likedId, true))
        .catch(() => setLiked((state) => ({ ...state, [likedId]: false })));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [hasSignedInAccount]);

  // A guest who signed in from the introduction carries its answers into the account,
  // unless the account already has its own (save_my_starting_preferences, adopt).
  useEffect(() => {
    if (!hasSignedInAccount) return;
    const storage = (() => { try { return window.localStorage; } catch { return null; } })();
    const record = readOnboardingRecord(storage);
    if (!record?.adoptPending || !record.answers) return;
    void saveStartingPreferences(record.answers as OnboardingAnswers, { adopt: true, visitorId: visitorId.current })
      .then(() => {
        writeOnboardingRecord(storage, { status: record.status, at: record.at });
        return reloadFeedReleasing();
      })
      .catch(() => undefined);
    // `reloadFeedReleasing` is stable enough; the adoption runs once per sign-in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSignedInAccount]);

  // Signed in after tapping Follow as a guest: back to that author, following.
  useEffect(() => {
    if (!hasSignedInAccount) return;
    const pending = takePendingFollow();
    if (!pending) return;
    const timer = window.setTimeout(() => {
      setAuthPanelOpen(false);
      openAuthor(pending.handle, pending.authorName, true);
    }, 0);
    return () => window.clearTimeout(timer);
    // `openAuthor` reads only setters and the address bar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSignedInAccount]);
  const accountSuspended = Boolean(user?.bannedAt);
  /**
   * Whether to offer the admin Hide button. This only decides what is drawn:
   * the role comes from `get_boks_user_context`, and the action itself is
   * `archive_bok`, which checks `is_boks_admin` in the database on every call.
   * Anyone who forces the button onto their screen gets "Admin access
   * required." and the boks stays where it is.
   */
  const isAdminReader = Boolean(user && !user.isAnonymous && user.role === "admin" && !user.bannedAt);
  /** Finished pieces are for everyone; the prototype stays with the admins. */
  const cinemaIsFinished = Boolean(currentStory && isBoksSeriesPiece(currentStory.id));
  /**
   * A poem gets a different renderer behind the same button.
   *
   * Verse read over a picture with the words laid across it is a different
   * thing from prose read over scenes, and the reader should not have to know
   * which they are about to get - the piece decides.
   */
  const poemManifestUrl = currentStory ? poemManifestFor(currentStory.id) : null;
  const cinemaOffered = cinemaIsFinished || Boolean(poemManifestUrl) || isAdminReader;
  /** The formats open without their interface, for filming. */
  const recording = recordingAsked && isAdminReader;
  const currentSeriesPiece = seriesPieceFor(currentStory?.id);
  const currentPortrait = authorPortraitFor(currentStory?.authorHandle);
  const currentLength = clockLabel(currentSeriesPiece?.durationSeconds ?? 0);
  /** Exactly the condition the two players below are rendered under. */
  const formatOnScreen = Boolean(poem) || (cinemaOpen && Boolean(currentStory) && cinemaOffered);

  function takeFormatScreen() {
    if (takeScreen(undefined, undefined, () => formatTookScreen.current)) formatTookScreen.current = true;
  }

  /** The screen and the browser's colour go back together, however a format closed. */
  function closedFormat() {
    // The music the format silenced comes back with the feed. Closing is a
    // tap, which is what a browser needs before it will play.
    if (musicPausedForFormat.current) {
      musicPausedForFormat.current = false;
      if (readingMusicWanted()) {
        startReadingMusic();
        // The button follows on the next tick: this also runs from the effect
        // that watches the format close.
        window.setTimeout(() => setMusicOn(true), 0);
      }
    }
    if (!formatTookScreen.current) return;
    formatTookScreen.current = false;
    giveScreenBack();
  }

  useEffect(() => {
    if (!formatOnScreen) closedFormat();
  }, [formatOnScreen]);
  const seriesIndex = seriesSequence.findIndex(piece => piece.storyId === currentStoryId);
  const nextSeriesPiece = seriesIndex >= 0 ? seriesSequence[seriesIndex + 1] : undefined;
  const nextBok = formatFromSeries.current
    ? nextSeriesPiece ? { id: nextSeriesPiece.storyId, title: nextSeriesPiece.title, authorName: nextSeriesPiece.author } : undefined
    : rankedStories[selectedIndex + 1];
  function flushAftertaste(exit = false) {
    if (!currentStory || sentAftertastes.current.has(currentStory.id)) return;
    const tags = aftertasteDrafts.current[currentStory.id] ?? [];
    if (!tags.length) return;
    sentAftertastes.current.add(currentStory.id);
    setAftertastes(current => ({ ...current }));
    recordReaderEvent("aftertaste", currentStory, tags.length, { tags });
    void eventQueue.current?.flush({ keepalive: exit });
  }
  useEffect(() => { flushAftertasteRef.current = flushAftertaste; });
  const finale: FinaleActions = {
    liked: isCurrentStoryLiked,
    likeCount: currentLikeCount,
    commentCount: currentCommentCount,
    onLike: () => void likeStory(),
    onShare: () => setShareOpen(true),
    onComments: () => setCommentOpen(true),
    onInteract: () => { readingClock.current.hold(); setReadingPhase("finale"); },
    nextBok: nextBok ? { id: nextBok.id, title: nextBok.title, authorName: nextBok.authorName, artwork: getBokArtwork(nextBok) } : undefined,
    nextLabel: formatFromSeries.current ? backToSurfaceLabel(homeSurface) : t("Find more boks", "Найти ещё боки"),
    onNext: () => {
      flushAftertaste();
      setCinemaOpen(false); setPoem(null); setFormatPlaying(false);
      if (formatFromSeries.current) {
        if (nextSeriesPiece && seriesAsText.current) void openSeriesText(nextSeriesPiece);
        else if (nextSeriesPiece) void openSeriesPiece(nextSeriesPiece, true);
        else { recordReadingOutcome("button"); openHome(homeSurface); }
        return;
      }
      void nextStory("button");
    },
    onReached: () => {
      readingClock.current.hold(); setFormatPlaying(false);
      if (currentStory && seriesPieceFor(currentStory.id)) setSeriesHeard(rememberHeardSeries(currentStory.id));
    },
    aftertaste: currentStory ? aftertastes[currentStory.id] ?? [] : [],
    aftertasteSubmitted: currentStory ? sentAftertastes.current.has(currentStory.id) : false,
    onAftertaste: (tags) => {
      if (!currentStory || sentAftertastes.current.has(currentStory.id)) return;
      readingClock.current.hold(); setReadingPhase("finale");
      aftertasteDrafts.current[currentStory.id] = tags;
      setAftertastes(current => ({ ...current, [currentStory.id]: tags }));
    },
  };
  // A signed-in reader without a name yet: a dot on You until they give one.
  // A dot on You: a profile to fill in, or a quest's gift to collect.
  const profileWaiting = Boolean(hasSignedInAccount && user?.readerProfile && !user.bannedAt
    && (!user.readerProfile.complete || (user.readerProfile.rewardsWaiting ?? 0) > 0));
  const readerOverlayOpen = Boolean(onboardingOpen || whatToReadOpen || authPanelOpen || commentOpen || authorSheet || searchOpen || readerProfileHandle || profilePromptOpen || bokMenuOpen || shareOpen || hideTarget || openIssue || formatLoading || feedbackMilestone !== null || letterView || lineDraft);
  const readerInteractionBlocked = Boolean(
    onboardingOpen || whatToReadOpen || ribbonPlaying || authPanelOpen || commentOpen || authorSheet || searchOpen || readerProfileHandle || profilePromptOpen || bokMenuOpen || shareOpen || hideTarget || cinemaOpen || poem || seriesOpen || onTheWay || openIssue || formatLoading || feedbackMilestone !== null || letterView || lineDraft
  );
  const coverInspection = useCoverInspection(coverRef, currentStoryId,
    Boolean(currentStory && getBokArtwork(currentStory) && !readerInteractionBlocked && storyTransition.phase === "idle"),
    () => {
      touchStart.current = null;
      pointerStart.current = null;
      clearBoundaryPull(true);
    });

  const guestNoticeVisible = Boolean(guestNoticeStep && isGuestReader && guestWelcomeSeen && !readerOverlayOpen && (formatOnScreen ? formatEnded : !seriesOpen && readingPhase !== "reading"));

  // A guest who signs in here gets the welcome at once; one who arrived signed in does not.
  const wasGuest = useRef(false);
  /** The account panel was opened by the guest's welcome, a reminder or the limit. */
  const onboardingAuth = useRef(false);
  useEffect(() => {
    if (!identitySettled) return;
    if (isGuestReader) { wasGuest.current = true; return; }
    if (hasSignedInAccount && wasGuest.current) {
      wasGuest.current = false;
      // Signed in from the welcome, a reminder or the limit: straight back to
      // reading, where the day card is waiting - not to an empty activity page.
      const leavePanel = onboardingAuth.current;
      onboardingAuth.current = false;
      const timer = window.setTimeout(() => {
        setJustSignedIn(true);
        if (leavePanel) setAuthPanelOpen(false);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [identitySettled, isGuestReader, hasSignedInAccount]);
  useEffect(() => {
    if (!isGuestReader) return;
    const timer = window.setTimeout(() => setGuestWelcomeSeen(readFlag(guestWelcomeKey) === "1"), 0);
    return () => window.clearTimeout(timer);
  }, [isGuestReader]);
  useEffect(() => {
    if (!currentStoryId) return;
    if (!firstStoryId.current) { firstStoryId.current = currentStoryId; return; }
    if (currentStoryId !== firstStoryId.current) {
      const timer = window.setTimeout(() => setMovedOn(true), 0);
      return () => window.clearTimeout(timer);
    }
  }, [currentStoryId]);
  useEffect(() => {
    if (readingPhase !== "finale") return;
    const timer = window.setTimeout(() => setMovedOn(true), 0);
    return () => window.clearTimeout(timer);
  }, [readingPhase]);
  useEffect(() => {
    const reset = window.setTimeout(() => setCardDue(false), 0);
    const timer = window.setTimeout(() => setCardDue(true), 1500);
    return () => { window.clearTimeout(reset); window.clearTimeout(timer); };
  }, [currentStoryId]);

  // From 1024px the cover stays beside the text, so "on the cover" is always true there.
  const [coverBesideText, setCoverBesideText] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const read = () => setCoverBesideText(query.matches);
    const timer = window.setTimeout(read, 0);
    query.addEventListener("change", read);
    return () => { window.clearTimeout(timer); query.removeEventListener("change", read); };
  }, []);
  const passageSelection = usePassageSelection(textRegion, Boolean(currentStory) && !readerInteractionBlocked && !formatOnScreen, currentStoryId);
  /**
   * A moment for a card: a bok on screen and settled, nothing else open, the
   * reader at its cover or its ending (on a wide screen the cover is always
   * beside the text), and not the bok a link brought them for.
   */
  const cardMoment = Boolean(
    cardDue && currentStory && !readerOverlayOpen && !formatOnScreen && !seriesOpen
      && storyTransition.phase === "idle" && !passageSelection.selection
      && (!arrivedByLink || movedOn)
  );
  const atBreak = readingPhase !== "reading" || coverBesideText;
  const arrivalDate = day.arrival?.date ?? null;
  const { cardShown } = day;
  const dayCardVisible = Boolean(
    day.cardPending && user?.handle
      && cardMoment && (atBreak || justSignedIn)
  );
  /** The bok the introduction lands on: the feed's real first one, as the reader will see it. */
  const onboardingFirstBook = useMemo<FirstBook | null>(() => currentStory ? {
    id: currentStory.id,
    title: currentStory.title,
    cover: getBokArtwork(currentStory),
    author: currentStory.authorName,
  } : null, [currentStory]);
  const guestWelcomeVisible = Boolean(isGuestReader && !onboardingOpen && !guestWelcomeSeen && cardMoment && atBreak);
  // Shown is seen: on every device, today.
  useEffect(() => {
    if (dayCardVisible && arrivalDate) cardShown(arrivalDate);
  }, [dayCardVisible, arrivalDate, cardShown]);
  useEffect(() => {
    if (guestWelcomeVisible) writeFlag(guestWelcomeKey, "1");
  }, [guestWelcomeVisible]);
  function closeDayCard() {
    day.closeCard();
    setJustSignedIn(false);
  }
  // Where the marked line sits in the bok on screen, block by block.
  const passageRanges = useMemo(
    () => passageMark && currentStory?.id === passageMark.storyId
      ? locatePassage(storyBlocks.map((block) => stripItalic(block.lines.join("\n"))), passageMark.passage)
      : null,
    [currentStory?.id, passageMark, storyBlocks]
  );
  // Arriving at the marked line: into the text, the line in the middle of the screen.
  useEffect(() => {
    if (!passageMark || passageMark.shown || currentStoryId !== passageMark.storyId) return;
    const timer = window.setTimeout(() => {
      readText();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const mark = textRegion.current?.querySelector(".daily-passage");
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        mark?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      }));
      setPassageMark((current) => current && { ...current, shown: true });
    }, 160);
    return () => window.clearTimeout(timer);
    // `readText` is a fresh function every render; the mark decides when this runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passageMark, currentStoryId]);
  // Leaving that bok for another puts its mark and "Back to the letter" away.
  useEffect(() => {
    const target = dailyTarget.current;
    if (!target || !currentStoryId) return;
    if (currentStoryId === target.storyId) { target.reached = true; return; }
    if (!target.reached) return;
    dailyTarget.current = null;
    const timer = window.setTimeout(() => { setPassageMark(null); setLetterReturn(null); }, 0);
    return () => window.clearTimeout(timer);
  }, [currentStoryId]);
  useEffect(() => {
    if (!guestNoticeVisible || !guestNoticeStep) return;
    saveAnonymousNoticeState({ ...readAnonymousNoticeState(), [`r${guestNoticeStep.count}`]: true });
  }, [guestNoticeVisible, guestNoticeStep]);

  useEffect(() => {
    if (!readerInteractionBlocked) return;
    // A delayed trackpad release belongs to the surface where it began.
    // Opening a sheet or player cancels it before it can turn the bok behind it.
    if (wheelReleaseTimer.current !== null) window.clearTimeout(wheelReleaseTimer.current);
    if (wheelIdleTimer.current !== null) window.clearTimeout(wheelIdleTimer.current);
    if (boundaryPullResetTimer.current !== null) window.clearTimeout(boundaryPullResetTimer.current);
    wheelReleaseTimer.current = null;
    wheelIdleTimer.current = null;
    boundaryPullResetTimer.current = null;
    wheelArmedAt.current = null;
    wheelBoundaryArmed.current = { previous: false, next: false };
    wheelTravel.current = { x: 0, y: 0, lastAt: 0, atTop: false, atBottom: false, allowPrevious: false, allowNext: false };
    touchStart.current = null;
    pointerStart.current = null;
    pullArmed.current = false;
    const frame = window.requestAnimationFrame(() => setBoundaryPull(null));
    return () => window.cancelAnimationFrame(frame);
  }, [readerInteractionBlocked]);

  useEffect(() => {
    if (!readerFlash) return;
    const handle = window.setTimeout(() => setReaderFlash(""), 6000);
    return () => window.clearTimeout(handle);
  }, [readerFlash]);

  function openHideBok() {
    if (!currentStory || !isAdminReader) return;
    setHideTarget({ kind: "archive", bok: { id: currentStory.id, title: currentStory.title } });
  }

  /** Hidden for everyone; out of this page now, and the next boks moves up. */
  function afterHideBok({ bok }: BokLifecycleTarget) {
    setHideTarget(null);
    setHiddenStoryIds((current) => new Set(current).add(bok.id));
    setReaderFlash(wordsNow().hidden(bok.title));
  }

  function showSuspension() {
    notify(user?.banReason || wordsNow().suspendedReading);
    openAccount("manual");
  }


  useEffect(() => {
    if (!pendingLibraryStoryId) return;
    const index = rankedStories.findIndex((story) => story.id === pendingLibraryStoryId);
    if (index < 0) {
      // Hidden by this reader, it never joins the feed: nothing to wait for.
      if (!hiddenStoryIds.has(pendingLibraryStoryId)) return;
      const release = window.setTimeout(() => {
        setPendingLibraryStoryId(null);
        setOnTheWay(null);
        setOpenIssue({ kind: "unavailable", storyId: pendingLibraryStoryId, entry: "library" });
      }, 0);
      return () => window.clearTimeout(release);
    }

    const handle = window.setTimeout(() => {
      setCommentOpen(false);
      setSelectedIndex(index);
      setAuthPanelOpen(false);
      setPendingLibraryStoryId(null);
      // It is here. A Series piece keeps its place until its player takes it (`openReadingFormat`).
      if (pendingSeriesFormat.current !== pendingLibraryStoryId) setOnTheWay(null);
      // Not the same as moving through the feed, which now leaves the controls
      // alone: here they are only up because the account panel put them up, and
      // the reader has just asked to read something. Closing the panel closes
      // what came with it.
      hideReaderChrome();
    }, 0);

    return () => window.clearTimeout(handle);
  }, [pendingLibraryStoryId, rankedStories, hiddenStoryIds, hideReaderChrome]);

  // Activity opens a conversation only after the selected bok has arrived.
  // Opening the sheet at fetch completion would briefly show the old bok.
  useEffect(() => {
    if (!pendingCommentStoryId || pendingLibraryStoryId || currentStoryId !== pendingCommentStoryId) return;
    const handle = window.setTimeout(() => {
      setPendingCommentStoryId(null);
      setCommentOpen(true);
    }, 0);
    return () => window.clearTimeout(handle);
  }, [currentStoryId, pendingCommentStoryId, pendingLibraryStoryId]);

  /**
   * A piece opened from the shelf: once the feed has landed on it, open it in
   * its format. Waits for the feed rather than opening on a boks that is not
   * the one on screen, so the finale's like and share act on the right piece.
   */
  useEffect(() => {
    const waiting = pendingSeriesFormat.current;
    if (!waiting || currentStoryId !== waiting) return;
    pendingSeriesFormat.current = null;
    const handle = window.setTimeout(() => openReadingFormat(waiting), 0);
    return () => window.clearTimeout(handle);
    // Only the arrival matters; `openReadingFormat` reads nothing stale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStoryId]);

  /** A piece chosen to be read on a home page opens at its text when it arrives. */
  useEffect(() => {
    const waiting = pendingTextOpen.current;
    if (!waiting || currentStoryId !== waiting) return;
    pendingTextOpen.current = null;
    showText(true);
  }, [currentStoryId]);

  /** Moving on in the feed takes the bok's own address off the bar. */
  useEffect(() => {
    if (!addressedBok.current || currentStoryId === addressedBok.current) return;
    addressedBok.current = null;
    if (isBokPath(window.location.pathname) && !authorOpenRef.current) window.history.replaceState(null, "", feedPath);
  }, [currentStoryId]);

  /** Moving off a boks the reader chose ends its `entry` tag. */
  useEffect(() => {
    const chosen = entryRef.current;
    if (!chosen) return;
    if (currentStoryId === chosen.storyId) chosen.arrived = true;
    else if (chosen.arrived) entryRef.current = null;
  }, [currentStoryId]);

  /** The browser's back and forward move between the feed and the shelf. */
  useEffect(() => {
    const onPopState = () => {
      // Back from an author's page closes just that page, over whatever it
      // was opened on - a playing poem stays playing.
      const author = authorFromPath(window.location.pathname);
      // Leaving a bok's own entry (pushed when it was opened from a page) closes its player too.
      const state = window.history.state as { boksView?: string; bokId?: string } | null;
      const leavingBok = pushedBokEntry.current && state?.boksView !== "bok";
      if (leavingBok) pushedBokEntry.current = false;
      const surface = homeSurfaceFromPath(window.location.pathname);
      // A bok's entry names its bok: back on it with another one on screen (the
      // page was reloaded since, or the reader went on), it opens again.
      const reopenBok = () => {
        if (state?.boksView !== "bok" || !state.bokId || state.bokId === currentStoryRef.current?.id) return;
        void openReadBoksRef.current(state.bokId, "library");
      };
      if (author && !leavingBok) { setAuthorSheet({ handle: author }); return; }
      if (authorOpenRef.current && !leavingBok) {
        setAuthorSheet(null);
        // The same page as before, unless it was loaded again on the author's: then the one the address names.
        if (surface) { setSeriesOpen(true); setHomeSurface(surface); }
        else if (window.location.pathname === feedPath) setSeriesOpen(false);
        reopenBok();
        return;
      }
      formatRequest.current += 1;
      storyOpenRequest.current += 1;
      pendingSeriesFormat.current = null;
      setOnTheWay(null);
      setPendingCommentStoryId(null);
      setFormatLoading(false); setSeriesOpening(null); setOpenIssue(null);
      flushAftertasteRef.current();
      setCinemaOpen(false); setPoem(null); setFormatPlaying(false);
      setCommentOpen(false); setShareOpen(false); setBokMenuOpen(false);
      // Back to the author's page the bok was opened from: the page, over whatever it was on.
      if (author) { setAuthorSheet({ handle: author }); return; }
      setSeriesOpen(surface !== null);
      if (surface) setHomeSurface(surface);
      reopenBok();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Visibility may resume a clock only when its reading surface is eligible.
  // Settings, decorative covers, final actions and paused audio are all holds.
  useEffect(() => {
    const overlay = onboardingOpen || whatToReadOpen || ribbonPlaying || authPanelOpen || commentOpen || authorSheet || searchOpen || readerProfileHandle || profilePromptOpen || bokMenuOpen || shareOpen || hideTarget || openIssue || feedbackMilestone !== null || formatLoading;
    const reading = formatOnScreen ? formatPlaying : !seriesOpen && readingPhase === "reading";
    if (overlay || !reading) readingClock.current.hold();
    else {
      readingClock.current.release();
      if (document.visibilityState === "visible") readingClock.current.resume();
    }
  }, [onboardingOpen, whatToReadOpen, ribbonPlaying, authPanelOpen, commentOpen, authorSheet, searchOpen, readerProfileHandle, profilePromptOpen, bokMenuOpen, shareOpen, hideTarget, openIssue, feedbackMilestone, formatLoading, formatOnScreen, formatPlaying, seriesOpen, readingPhase]);

  // Start is measured in foreground reading seconds, never cover dwell.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const story = currentStoryRef.current;
      if (story && readingClock.current.isRunning() && readingClock.current.activeSeconds() >= 3) {
        recordReaderEvent("start", story);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recordReaderEvent]);

  // The latest values the arrival effect needs, without making them reasons
  // to run it. See below.
  const arrivedOnce = useRef(false);
  const arrivalContext = useRef({ currentStory, recordReaderEvent });
  useEffect(() => {
    arrivalContext.current = { currentStory, recordReaderEvent };
  }, [currentStory, recordReaderEvent]);

  /**
   * Arriving at a boks: back to the top, a fresh reading clock, one
   * impression. The controls are left exactly as the reader had them.
   *
   * Keyed on the boks id alone. It used to depend on the story object and on
   * callbacks that change whenever the comment sheet opens or closes, so a
   * like - whose reload hands back a new object for the same boks - or simply
   * closing the comments ran it again: the text jumped to the top, the rail
   * the reader had just used vanished, the clock restarted and another
   * impression was logged for a boks already on screen.
   */
  useEffect(() => {
    const { currentStory: story } = arrivalContext.current;
    if (!story || !currentStoryId) return;
    // A bok that came with the page can be scrolled before the scripts are
    // here: the reader keeps their place, and the scroll is read as theirs.
    const came = !arrivedOnce.current;
    arrivedOnce.current = true;
    const ahead = came && (storyScroll.current?.scrollTop ?? 0) > 0;
    readingClock.current.hold();
    readingClock.current.restart();
    setReadingPhase("cover");
    setTextProgress(0);
    setFormatPlaying(false);
    if (ahead) storyScroll.current?.dispatchEvent(new Event("scroll"));
    else if (storyScroll.current) storyScroll.current.scrollTop = 0;
    if (wheelIdleTimer.current !== null) {
      window.clearTimeout(wheelIdleTimer.current);
      wheelIdleTimer.current = null;
    }
    // A wheel pull armed on the previous boks must not move on from this one.
    if (wheelReleaseTimer.current !== null) {
      window.clearTimeout(wheelReleaseTimer.current);
      wheelReleaseTimer.current = null;
    }
    wheelBoundaryArmed.current = { previous: false, next: false };
    wheelTravel.current = {
      x: 0,
      y: 0,
      lastAt: 0,
      atTop: false,
      atBottom: false,
      allowPrevious: false,
      allowNext: false,
    };
    const overflowTimer = window.setTimeout(updateStoryOverflow, 0);
    const wheelArmTimer = window.setTimeout(armWheelBoundary, 700);
    // Arriving at a boks neither shows the controls nor hides them. Showing
    // them read as the interface popping up by itself; hiding them took away
    // a rail the reader had deliberately opened, one boks after another, which
    // is what https://github.com/IvanCherep/boks/issues/1 reports. The reader
    // decides, and their decision carries across the whole feed.


    return () => {
      window.clearTimeout(overflowTimer);
      window.clearTimeout(wheelArmTimer);
    };
  }, [currentStoryId]);

  // Loading a feed under a directly opened Series shelf is not a view.
  // Expose only the bok actually drawn in the reader or its real player.
  // A bok that came with the page is on screen before the feed: its events wait
  // for the feed's answer, which says which experiment this visit belongs to.
  const feedAnswered = isSupabaseReader || phase === "failed";
  useEffect(() => {
    const { currentStory: story, recordReaderEvent: record } = arrivalContext.current;
    if (!story || !feedAnswered || onTheWay || (seriesOpen && !formatOnScreen) || exposedStories.current.has(story.id)) return;
    exposedStories.current.add(story.id);
    record("impression", story);
  }, [currentStoryId, feedAnswered, onTheWay, seriesOpen, formatOnScreen]);

  /**
   * A guest's read count. Separate from arrival because it has a second
   * trigger: nobody is a guest until the account lookup answers, so the first
   * boks is counted when that answer arrives, not when the boks does.
   */
  useEffect(() => {
    // A bok still on its way is not the one under the loading screen.
    if (!currentStoryId || onTheWay || !isGuestReader || countedAnonymousStories.current.has(currentStoryId)) return;
    const anonymousState = readAnonymousReadState();
    const alreadyRead = anonymousState.storyIds.includes(currentStoryId);

    if (!alreadyRead && anonymousState.storyIds.length >= anonymousReadLimits.requiredSignup) {
      window.setTimeout(() => {
        setGuestReadCount(anonymousState.storyIds.length);
        signupReasonRef.current = "required";
        setAuthReason("required");
        onboardingAuth.current = true;
        setAuthPanelOpen(true);
        setGuestNoticeStep(null);
      }, 0);
      return;
    }

    // Counted once it has actually been read a while - see `guestReadDwellMs`.
    const storyId = currentStoryId;
    const handle = window.setInterval(() => {
      if (!readingClock.current.isRunning() || readingClock.current.activeSeconds() * 1000 < guestReadDwellMs) return;
      window.clearInterval(handle);
      countedAnonymousStories.current.add(storyId);
      const nextCount = recordAnonymousBoksRead(storyId);
      setGuestReadCount(nextCount);

      // Prepared after real dwell, shown only at a reading break (ending or
      // next cover), persisted only once actually visible.
      const due = guestReminderFor(nextCount, shownGuestReminders());
      if (due) setGuestNoticeStep(due);
    }, 500);
    return () => window.clearInterval(handle);
  }, [currentStoryId, onTheWay, isGuestReader]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (readerInteractionBlocked) return;
      // `instanceof` rather than a cast: a key event aimed at the window or
      // the document has no `closest`, and calling it threw.
      const target = event.target;
      if (target instanceof Element && target.closest("button, a, input, textarea, select, [role='dialog'], [contenteditable='true']")) return;

      // Leave the browser's own shortcuts alone.
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      // Space and the down arrow used to change bok outright, so the first
      // press threw someone paging through a long story out of it. They
      // scroll now, and change bok only from the end of the text - the rule
      // the pull follows on a phone. See `readerKeyAction`.
      const element = storyScroll.current;
      const boundary = element ? getScrollBoundary(element) : { atTop: true, atBottom: true };
      const action = readerKeyAction(event.key, event.shiftKey, boundary);
      if (!action) return;
      event.preventDefault();

      if (action === "scroll-down" || action === "scroll-up") {
        if (!element) return;
        // A page for Space and the Page keys, a few lines for the arrows -
        // what the browser does for a page that scrolls on its own.
        const paging = event.key === " " || event.key === "PageDown" || event.key === "PageUp";
        const step = paging ? Math.round(element.clientHeight * 0.85) : 72;
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        element.scrollBy({ top: action === "scroll-down" ? step : -step, behavior: reduceMotion ? "auto" : "smooth" });
        return;
      }

      // Changing bok no longer flashes the controls in; see `toggleReaderChrome`.
      const axis = event.key === "ArrowLeft" || event.key === "ArrowRight" ? "horizontal" : "vertical";
      if (action === "next") void nextStory("keyboard", axis);
      else previousStory("keyboard", axis);
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    const context = document.modelContext;
    if (!context?.registerTool) return;

    const lifecycle = new AbortController();
    const register = async () => {
      await context.registerTool(
        {
          name: "boks_get_metrics",
          title: "Get boks metrics",
          description: "Read the current boks experiment metrics.",
          inputSchema: {
            type: "object",
            properties: {},
            additionalProperties: false,
          },
          annotations: { readOnlyHint: true, untrustedContentHint: false },
          execute() {
            return metricsRef.current;
          },
        },
        { signal: lifecycle.signal }
      );
    };

    register().catch(() => undefined);
    return () => lifecycle.abort();
  }, []);

  /**
   * Applies a change to the latest profile, not the one this render saw: a
   * like resolving after a swipe used to write back a profile without the
   * swipe's outcome, and the boks it had skipped could be served again.
   */
  function updateProfile(change: (current: ReaderProfile) => ReaderProfile) {
    setProfile((current) => {
      const next = change(current);
      saveProfile(next);
      return next;
    });
  }

  function clearStoryTransitionTimers() {
    storyTransitionTimers.current.forEach((timer) => window.clearTimeout(timer));
    storyTransitionTimers.current = [];
  }

  function transitionToStory(targetIndex: number, axis: StoryTransitionAxis = "horizontal") {
    if (!rankedStories.length || storyTransitionLocked.current) return false;

    const boundedIndex = Math.max(0, Math.min(rankedStories.length - 1, targetIndex));
    if (boundedIndex === selectedIndex) return false;

    // The comment sheet belongs to the boks being left; the controls belong to
    // the reader, and moving to the next boks is not a reason to take them away.
    setCommentOpen(false);
    const direction: ReaderNavigationDirection = boundedIndex < selectedIndex ? "previous" : "next";

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSelectedIndex(boundedIndex);
      return true;
    }

    clearStoryTransitionTimers();
    storyTransitionLocked.current = true;
    // Replace the story immediately, then let the new page settle. Waiting for
    // an exit animation made the gesture feel ignored and the eventual change
    // feel like a short jump rather than one continuous response.
    setSelectedIndex(boundedIndex);
    setStoryTransition({ phase: "entering", direction, axis });

    const transitionTimer = window.setTimeout(() => {
      storyTransitionLocked.current = false;
      setStoryTransition({ phase: "idle", direction: null, axis: null });
      storyTransitionTimers.current = [];
    }, storyTransitionDurationMs);
    storyTransitionTimers.current.push(transitionTimer);
    return true;
  }

  function move(delta: number, axis: StoryTransitionAxis = "horizontal") {
    formatFromSeries.current = false;
    return transitionToStory(selectedIndex + delta, axis);
  }

  function previousStory(
    reason: "swipe" | "button" | "keyboard" = "swipe",
    axis: StoryTransitionAxis = "horizontal"
  ) {
    if (storyTransitionLocked.current) return;
    if (selectedIndex <= 0) {
      revealReaderChrome(2400);
      return;
    }
    recordReadingOutcome(reason);
    haptic("selection");
    move(-1, axis);
  }

  function navigateStory(
    direction: ReaderNavigationDirection,
    reason: "swipe" | "button" | "keyboard" = "swipe",
    axis: StoryTransitionAxis = "horizontal"
  ) {
    if (direction === "previous") previousStory(reason, axis);
    else void nextStory(reason, axis);
  }

  /** "Try again" on a feed that failed: the feed, and the account if it never loaded. */
  async function retryFeed() {
    try {
      await loadFeed();
      if (!user) await adoptIdentity();
    } catch (error) {
      notify(readableBoksError(error, wordsNow().couldNotLoad));
    }
  }

  /** Today's letter: opened now (the envelope opens itself) or seen again. */
  async function openTodayLetter() {
    setAuthPanelOpen(false);
    passageSelection.clear();
    const firstOpening = !day.arrival?.letterOpened;
    setLetterView({ letter: null, status: "opening", firstOpening });
    try {
      const letter = await openDailyLetter();
      if (!letter) {
        setLetterView((current) => current && { ...current, status: "empty" });
        return;
      }
      day.letterOpened(letter.date);
      setLetterView((current) => current && { letter, status: "ready", firstOpening });
    } catch {
      setLetterView((current) => current && { ...current, status: "error" });
    }
  }

  function showLetter(letter: DailyLetter) {
    setAuthPanelOpen(false);
    setLetterView({ letter, status: "ready", firstOpening: false });
  }

  /** A bok opened from a letter or a saved line, with that line marked in it. */
  function openBokAtPassage(bokId: string, passage: string | null, entry: ReaderEntry, letter: DailyLetter | null) {
    setAuthPanelOpen(false);
    setLetterView(null);
    setLetterReturn(letter);
    setPassageMark(passage ? { storyId: bokId, passage, shown: false } : null);
    dailyTarget.current = { storyId: bokId, reached: currentStoryId === bokId };
    if (seriesOpen) openFeed();
    void openReadBoks(bokId, entry);
  }

  // The line from a shared link, as a letter from its sender, over the bok it came from.
  useEffect(() => {
    if (!pendingLineCode) return;
    let active = true;
    void loadLineLink(pendingLineCode).then((link) => {
      if (!active) return;
      setPendingLineCode(null);
      if (!link) { notify(dailyWords.lineLinkBroken); return; }
      setLetterView({ letter: link, status: "ready", firstOpening: true, note: dailyWords.linkNote });
    }, () => { if (active) setPendingLineCode(null); });
    return () => { active = false; };
  }, [dailyWords.linkNote, dailyWords.lineLinkBroken, notify, pendingLineCode]);

  async function deliverLine(draft: NonNullable<typeof lineDraft>): Promise<LineSendResult> {
    if (draft.mode === "world") return shareLine(draft.storyId, draft.passage);
    const [link, slug] = await Promise.all([createLineLink(draft.storyId, draft.passage), loadBokSlug(draft.storyId).catch(() => null)]);
    const url = new URL(bokShareUrl({ id: draft.storyId, slug }, window.location.origin));
    url.searchParams.set("line", link.code);
    return { created: link.created, url: url.href };
  }

  function sendSelectedLine(text: string, mode: LineSendMode) {
    if (!currentStory) return;
    passageSelection.clear();
    if (!hasSignedInAccount) {
      openAccount("manual", "general");
      setAuthNotice(dailyWords.signInToSend);
      return;
    }
    setLineDraft({ mode, storyId: currentStory.id, passage: text, title: currentStory.title, authorName: currentAuthorLabel });
  }

  async function saveSelectedLine(text: string) {
    if (!currentStory) return;
    passageSelection.clear();
    if (!hasSignedInAccount) {
      openAccount("manual", "general");
      setAuthNotice(dailyWords.signInToSave);
      return;
    }
    try {
      await saveLine(currentStory.id, text);
      notify(dailyWords.saved);
    } catch (error) {
      notify(readableBoksError(error, dailyWords.saveFailed));
    }
  }

  function openAccount(reason: "manual" | "notice" | "required" = "manual", intent: AuthIntent = "general", section?: YouSection) {
    onboardingAuth.current = reason !== "manual";
    // The moment a guest meets the sign-up, and why - the limit, a like, a
    // follow, a comment, the notice, or their own tap on the account button.
    // An account holder opening Settings is not a sign-up prompt.
    if (!hasSignedInAccount) {
      recordJourneyEvent(
        { event: "signup_prompt", reason: signupReason({ reason, intent }) },
        { visitorId: visitorId.current, sessionId: sessionId.current }
      );
    }
    commentAuthOpen.current = intent === "comment";
    if (!hasSignedInAccount) signupReasonRef.current = reason;
    setAuthReason(reason);
    setAuthInitialSection(section);
    setAuthIntent(intent);
    setAuthNotice("");
    setAuthPanelOpen(true);
    setGuestNoticeStep(null);
    revealReaderChrome(0);
  }

  /**
   * Opens a boks the reader chose. `entry` says how, and goes on its events -
   * see `entryRef`. The boks already on screen is simply shown from the top:
   * it already has its impression for this session.
   */
  async function openReadBoks(storyId: string, entry: ReaderEntry): Promise<boolean> {
    const request = ++storyOpenRequest.current;
    setOpenIssue(null);
    if (currentStoryId === storyId) {
      setOnTheWay(null);
      formatFromSeries.current = entry === "series";
      entryRef.current = { storyId, entry, arrived: true };
      if (storyScroll.current) storyScroll.current.scrollTop = 0;
      setAuthPanelOpen(false);
      hideReaderChrome();
      if (entry !== "series") addressBok(storyId);
      return true;
    }

    // Always fetched and resolved by id in the pending effect, against the
    // ranking as it is when the effect runs. This used to jump to an index
    // into this closure's ranking when the boks was already in it - but a
    // shared link is opened straight after the page's second feed request,
    // before that feed has rendered, and the index taken from the first feed
    // pointed at a different boks once the second landed. If the feed has the
    // boks too, the feed's copy wins in `rankedStories`.

    // From a shelf the card itself says it is opening; everything else waits in the bok's place.
    if (entry !== "series") setOnTheWay((waiting) => waiting?.bokId === storyId ? waiting : { bokId: storyId, soft: true });

    try {
      const loaded = await loadSupabaseStory(storyId);
      if (request !== storyOpenRequest.current) return false;
      if (!loaded) {
        setOnTheWay(null);
        setAuthPanelOpen(false);
        setOpenIssue({ kind: "unavailable", storyId, entry });
        return false;
      }

      const { story, likedByMe } = loaded;
      if (currentStoryRef.current && currentStoryRef.current.id !== story.id) recordOutcomeRef.current("button");
      formatFromSeries.current = entry === "series";
      entryRef.current = { storyId: story.id, entry, arrived: false };
      setLiked((state) => ({ ...state, [story.id]: likedByMe }));
      setLibraryEntry({ story, index: selectedIndex });
      setPendingLibraryStoryId(story.id);
      if (entry !== "series") addressBok(story.id);
      return true;
    } catch {
      if (request !== storyOpenRequest.current) return false;
      setOnTheWay(null);
      setAuthPanelOpen(false);
      setOpenIssue({ kind: "story", storyId, entry });
      return false;
    }
  }

  /**
   * Opens a piece in the format it was made for: a registered poem in the
   * poetry player, anything else in the cinema. The piece decides, never the
   * reader - the same rule the rail button has always followed.
   */
  function openReadingFormat(storyId: string) {
    seriesAsText.current = false;
    setOnTheWay(null);
    setOpenIssue(null);
    setFormatEnded(false);
    const request = ++formatRequest.current;
    // A format is reading too, so a guest who has used up their free boks
    // meets the same gate here as in the feed - it used to play over it.
    if (
      isGuestReader &&
      getAnonymousBoksReadCount() >= anonymousReadLimits.requiredSignup &&
      !readAnonymousReadState().storyIds.includes(storyId)
    ) {
      setSeriesOpening(null);
      closedFormat();
      openAccount("required");
      return;
    }
    // Either renderer brings its own voice. Silence the reading music without
    // forgetting the choice, so it returns after - see `closedFormat`.
    if (musicOn) musicPausedForFormat.current = true;
    stopReadingMusic(false);
    setMusicOn(false);
    setFormatPlaying(false);
    setFormatLoading(true);
    // Now, before the manifest loads: the tap that opened the format is what
    // lets a browser hand over the whole screen.
    takeFormatScreen();
    const manifestUrl = poemManifestFor(storyId);
    if (manifestUrl) {
      loadPoemManifest(manifestUrl)
        .then((manifest) => {
          if (request !== formatRequest.current) return;
          formatUsed.current = { storyId, format: "poem" };
          setPoem(manifest);
        }, () => {
          if (request !== formatRequest.current) return;
          setOpenIssue({ kind: "audio", storyId });
          closedFormat();
        })
        .finally(() => { if (request === formatRequest.current) { setSeriesOpening(null); setFormatLoading(false); } });
      return;
    }
    formatUsed.current = { storyId, format: "cinema" };
    setCinemaOpen(true);
    setFormatLoading(false);
    setSeriesOpening(null);
  }

  /**
   * One of the pages over the feed: home, search, premieres or authors. Each
   * has its own address, pushed, so Back steps through them as through pages.
   */
  function openHome(surface: HomeSurface = "home") {
    flushAftertaste();
    rememberSeenSeries(seriesStoryIds());
    setCommentOpen(false);
    setBokMenuOpen(false);
    setAuthorSheet(null);
    setSearchOpen(false);
    setOnTheWay(null);
    setSeriesOpen(true);
    setHomeSurface(surface);
    if (homeSurfaceFromPath(window.location.pathname) !== surface) {
      window.history.pushState({ boksView: "home" }, "", homeSurfacePath(surface));
    }
  }

  function openFeed(clearSeriesOrigin = true) {
    if (clearSeriesOrigin) {
      formatFromSeries.current = false;
      formatRequest.current += 1; storyOpenRequest.current += 1;
      pendingSeriesFormat.current = null;
      setOnTheWay(null);
      setFormatLoading(false); setSeriesOpening(null); setOpenIssue(null);
    }
    setSeriesOpen(false);
    // The feed is a page of its own (`/feed`): Back returns to the page it
    // was opened from. Text read from a Series stays in this reader instance;
    // the pushed entry is the app's own, so nothing remounts.
    if (homeSurfaceFromPath(window.location.pathname) !== null) {
      window.history.pushState({ boksView: "feed" }, "", feedPath);
    }
  }

  /** The next piece of a Series read as text: its text, still in the Series' order. */
  async function openSeriesText(piece: SeriesPiece) {
    const found = await openReadBoks(piece.storyId, "series");
    if (found) seriesAsText.current = true;
  }

  async function openSeriesPiece(piece: SeriesPiece, continueSequence = false, sequence?: SeriesPiece[]) {
    if (seriesOpening) return;
    const shelfScroll = document.querySelector(".bx-surface__scroll");
    if (shelfScroll) seriesScrollOnOpen.current = shelfScroll.scrollTop;
    // Heard marks may reorder the live shelf at an ending. Keep the actual
    // order chosen when this Series reading started, without wrapping.
    if (!continueSequence) setSeriesSequence(sequence ?? publishedSeriesPieces);
    formatFromSeries.current = true;
    pushBokEntry(piece.storyId, continueSequence);
    if (currentStoryId === piece.storyId) {
      entryRef.current = { storyId: piece.storyId, entry: "series", arrived: true };
      openReadingFormat(piece.storyId);
      return;
    }
    // The screen is asked for on the tap, not when the feed has landed: by
    // then the gesture that allows it may have gone stale.
    takeFormatScreen();
    setSeriesOpening(piece.storyId);
    pendingSeriesFormat.current = piece.storyId;
    const found = await openReadBoks(piece.storyId, "series");
    if (!found) {
      pendingSeriesFormat.current = null;
      setSeriesOpening(null);
      closedFormat();
    }
  }


  /**
   * A Series piece chosen on a page (home, search, an author's): listened to
   * as the Series, or read as text in the feed, from its first line. Either
   * way it carries the `series` entry and continues through the row it was
   * chosen from, and Back returns to the page.
   */
  async function openChosenPiece(storyId: string, mode: OpenMode, sequence: SeriesPiece[]) {
    if (seriesOpening) return;
    chosenPiece.current = { storyId, mode, sequence };
    // Straight from an author's page to the bok, without the page under it in between.
    if (authorSheet) { setAuthorSheet(null); setSearchOpen(false); setOnTheWay({ bokId: storyId, soft: true }); }
    const piece = seriesPieceFor(storyId);
    if (mode === "listen" && piece) { void openSeriesPiece(piece, false, sequence); return; }
    setSeriesSequence(sequence);
    setSeriesOpening(storyId);
    pushBokEntry(storyId);
    const found = await openReadBoks(storyId, "series");
    setSeriesOpening(null);
    if (!found) return;
    seriesAsText.current = true;
    pendingTextOpen.current = storyId;
    openFeed(false);
    if (currentStoryId === storyId) { pendingTextOpen.current = null; showText(true); }
  }

  /** The address names a bok chosen on a page that never came on screen. */
  function unopenedBokEntry() {
    const state = window.history.state as { boksView?: string; bokId?: string } | null;
    return pushedBokEntry.current && state?.boksView === "bok" && (seriesOpen || state.bokId !== currentStory?.id);
  }

  /** "It did not open" closes back to the page the bok was chosen on. */
  function dismissOpenIssue() {
    setOpenIssue(null);
    if (unopenedBokEntry()) window.history.back();
  }

  /** A bok found by search that is not a Series piece: in the feed, as a shared link opens it. */
  function openSearchBok(bokId: string) {
    openFeed();
    void openReadBoks(bokId, "search");
  }

  function measureText() {
    const viewport = storyScroll.current;
    const body = textRegion.current;
    if (!viewport || !body) return { phase: "cover" as const, progress: 0, scrollable: false };
    return textReadingState({ top: body.getBoundingClientRect().top - viewport.getBoundingClientRect().top, height: body.offsetHeight, viewport: viewport.clientHeight });
  }
  function isStoryScrollable() {
    // Listening uses real playback progress and the same time threshold.
    return formatUsed.current?.storyId === currentStory?.id || measureText().scrollable;
  }
  function updateStoryProgress() {
    if (!currentStory) return 0;
    if (formatOnScreen) return storyProgress.current[currentStory.id] ?? 0;
    const measured = measureText();
    const existing = storyProgress.current[currentStory.id] ?? 0;
    storyProgress.current[currentStory.id] = Math.max(existing, measured.progress);
    return storyProgress.current[currentStory.id];
  }
  function closeFormatOpening() {
    const request = ++formatRequest.current;
    setFormatLoading(false); setSeriesOpening(null); setOpenIssue(null);
    closedFormat();
    return request;
  }
  function backFromFormatLoading() {
    const request = closeFormatOpening();
    requestAnimationFrame(() => {
      if (request !== formatRequest.current) return;
      if (seriesOpen && currentStoryId) {
        // A directly opened shelf may have remounted when the bok arrived.
        const shelfScroll = document.querySelector(".bx-surface__scroll");
        if (shelfScroll) shelfScroll.scrollTop = seriesScrollOnOpen.current;
        shelfScroll?.querySelector<HTMLButtonElement>(`[data-series-bok-id="${CSS.escape(currentStoryId)}"]`)?.focus({ preventScroll: true });
      } else {
        coverRef.current?.querySelector<HTMLButtonElement>(".reader-play-button")?.focus({ preventScroll: true });
      }
    });
  }
  function readText(fromStart = false) {
    if (formatFromSeries.current) seriesAsText.current = true;
    closeFormatOpening();
    setCinemaOpen(false); setPoem(null); setFormatPlaying(false);
    if (seriesOpen) openFeed(false);
    showText(fromStart);
  }
  /** Scrolls the bok on screen to its text and starts the reading phase. */
  function showText(fromStart = false) {
    requestAnimationFrame(() => {
      const viewport = storyScroll.current;
      const body = textRegion.current;
      if (viewport && body && (fromStart || body.getBoundingClientRect().top >= viewport.getBoundingClientRect().bottom || body.getBoundingClientRect().bottom <= viewport.getBoundingClientRect().top + 80)) viewport.scrollTo({ top: viewport.scrollTop + (body.closest(".reader-content") ?? body).getBoundingClientRect().top - viewport.getBoundingClientRect().top, behavior: "instant" });
      setReadingPhase("reading");
    });
  }
  function onFormatPlayback(state: { playing: boolean; progress: number; ended: boolean }) {
    if (currentStory) storyProgress.current[currentStory.id] = Math.max(storyProgress.current[currentStory.id] ?? 0, state.progress);
    setFormatPlaying(state.playing && !state.ended);
    setFormatEnded(state.ended);
  }

  useEffect(() => {
    const viewport = storyScroll.current;
    const body = textRegion.current;
    if (!viewport || !body) return;
    const measure = () => {
      if (formatOnScreen) return;
      const reading = textReadingState({ top: body.getBoundingClientRect().top - viewport.getBoundingClientRect().top, height: body.offsetHeight, viewport: viewport.clientHeight });
      setReadingPhase(reading.phase); setTextProgress(reading.progress);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport); observer.observe(body);
    const frame = requestAnimationFrame(measure);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [currentStoryId, formatOnScreen]);

  // Keep the exit and heartbeat handlers pointing at the current closures
  // without re-binding listeners, which must survive the reading session.
  useEffect(() => {
    recordOutcomeRef.current = recordReadingOutcome;
    openReadBoksRef.current = openReadBoks;
    currentStoryRef.current = currentStory ?? null;
    recordHeartbeatRef.current = (story) => {
      updateStoryProgress();
      recordReaderEvent("heartbeat", story);
    };
    // Once per bok and session - the queue drops the rest - so this can be
    // called on every touch without counting them.
    recordTouchRef.current = (kind) => {
      const story = currentStoryRef.current;
      if (story) recordReaderEvent("touch", story, 1, { kind });
    };
  });

  /*
   * Did the reader touch the bok at all?
   *
   * On the window, in the capture phase, so every hand on the page counts -
   * the text, the controls, an immersive poem over the feed - and nothing the
   * reader's own handlers do (stopping propagation, changing bok) can hide it.
   * A press is classified when it is let go, while the bok it began on is
   * still the current one.
   */
  useEffect(() => {
    let down: { x: number; y: number } | null = null;
    const onDown = (event: PointerEvent) => {
      down = { x: event.clientX, y: event.clientY };
    };
    const onUp = (event: PointerEvent) => {
      if (!down) return;
      recordTouchRef.current(touchKind(event.clientX - down.x, event.clientY - down.y));
      down = null;
    };
    let cancelled = 0;
    const onCancel = () => {
      // A cancelled press is the browser taking over a gesture. When it is
      // scrolling the text the scroll handler says so first; give it the
      // moment to, so a reader is not counted as swiping who was reading.
      if (down) cancelled = window.setTimeout(() => recordTouchRef.current("swipe"), 300);
      down = null;
    };
    const onKey = (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey && !event.altKey) recordTouchRef.current("key");
    };
    const options = { capture: true, passive: true };
    window.addEventListener("pointerdown", onDown, options);
    window.addEventListener("pointerup", onUp, options);
    window.addEventListener("pointercancel", onCancel, options);
    window.addEventListener("keydown", onKey, options);
    return () => {
      window.removeEventListener("pointerdown", onDown, options);
      window.removeEventListener("pointerup", onUp, options);
      window.removeEventListener("pointercancel", onCancel, options);
      window.removeEventListener("keydown", onKey, options);
      window.clearTimeout(cancelled);
    };
  }, []);

  function recordReadingOutcome(reason: ReadOutcomeReason) {
    flushAftertaste(reason === "exit");
    if (!currentStory || !exposedStories.current.has(currentStory.id)) return;
    const key = `${sessionId.current}:${currentStory.id}`;
    if (trackedOutcomes.current.has(key)) return;

    trackedOutcomes.current.add(key);
    const elapsedSeconds = readingClock.current.activeSeconds();
    const progress = updateStoryProgress();
    const outcome = inferReadOutcome(currentStory, elapsedSeconds, progress, {
      // A bok that fits the screen never scrolls, and the outcome has to judge
      // it on attention alone rather than on a progress that cannot move.
      scrollable: isStoryScrollable(),
    });

    const judged = currentStory;
    updateProfile((current) => profileBump(current, judged, outcome));

    // A bok actually read is the only thing that moves the feedback count, and
    // the prompt waits for the third, tenth and thirtieth. Asking here rather
    // than on a timer means the question always follows a finished piece.
    // A guest who has just reached the sign-up wall is asked for an account,
    // not for feedback too: two sheets at once, and the feedback one waiting
    // under the wall to greet them right after they sign up (2026-11-20).
    const atGuestWall = isGuestReader && readAnonymousReadState().storyIds.length >= anonymousReadLimits.requiredSignup;
    if (outcome === "complete" && !atGuestWall) {
      const counted = countRead(feedbackState.current);
      const milestone = dueMilestone(counted);
      feedbackState.current = milestone ? markPrompted(counted, milestone) : counted;
      saveFeedbackState(feedbackState.current);
      if (milestone) setFeedbackMilestone(milestone);
    }
    recordReaderEvent(outcome, currentStory, outcome === "complete" ? Math.max(5, elapsedSeconds) : 1, {
      from: reason,
      inferred: true,
      progress: Math.round(progress * 100) / 100,
    });
  }

  async function nextStory(
    reason: "swipe" | "button" | "keyboard" = "swipe",
    axis: StoryTransitionAxis = "horizontal"
  ) {
    if (storyTransitionLocked.current) return;
    if (selectedIndex >= rankedStories.length - 1) {
      revealReaderChrome(2400);
      if (phase === "loading") notify(wordsNow().findingMore);
      else if (isSupabaseReader && !feedExhausted.current) {
        notify(wordsNow().findingMore);
        void loadMoreFeed();
      } else {
        notify(wordsNow().everything);
      }
      return;
    }
    recordReadingOutcome(reason);
    if (isGuestReader && getAnonymousBoksReadCount() >= anonymousReadLimits.requiredSignup) {
      openAccount("required");
      return;
    }
    haptic("selection");
    move(1, axis);
  }

  /**
   * Applies a language filter and reloads. Stored on the account when there is
   * one, and always remembered locally so a guest keeps their choice.
   */
  async function applyReadingLanguages(languages: readonly string[]) {
    const next = normalizeReadingLanguages(languages);
    readingLanguagesRef.current = next;
    rememberReadingLanguages(next);

    try {
      if (hasSignedInAccount) {
        await setMyReadingLanguages(next);
        setUser(await loadBoksUserContext());
      }
      await reloadFeedReleasing();
    } catch (error) {
      notify(readableBoksError(error, wordsNow().languagesFailed));
    }
  }

  /**
   * "Что почитать" -> Apply. A real new feed under the conditions, from the
   * server, starting on a bok other than the one on screen. Until it has
   * arrived nothing changes: the bok and the conditions on screen stay, and a
   * failure or an empty answer leaves them as they were. No read, skip or
   * like is recorded for pressing it. The ribbon plays after the new bok is
   * on screen (the effect below).
   */
  async function applyReadingRequest(draft: ReadingRequest, signal: AbortSignal): Promise<ApplyResult> {
    const request = normalizeReadingRequest(draft);
    const onScreen = currentStory?.id ?? null;
    // A new bok is the next bok: the guest limit applies as on a swipe.
    if (isGuestReader && getAnonymousBoksReadCount() >= anonymousReadLimits.requiredSignup) {
      openAccount("required");
      return "closed";
    }
    if (strictFacets(request)) {
      try {
        const matches = await countReadingRequestMatches({ readingLanguages: readingLanguagesRef.current, readingRequest: request, excludeBokId: onScreen });
        if (signal.aborted) return "error";
        if (!matches) return "empty";
      } catch {
        // A failed check is not an empty catalogue: the real load decides.
      }
    }
    if (signal.aborted) return "error";

    const previous = readingRequest.ref.current;
    const previousCover = captureIntentCover(coverRef.current);
    readingRequest.ref.current = isEmptyReadingRequest(request) ? normalizeReadingRequest(null) : request;
    excludeOnNextLoad.current = onScreen;
    let served: number;
    try {
      const data = await reloadFeedReleasing();
      served = data?.stories?.length ?? 0;
    } catch {
      readingRequest.ref.current = previous;
      setHold((current) => ({ ...current, release: false }));
      return "error";
    } finally {
      excludeOnNextLoad.current = null;
    }
    if (!served) {
      // Nothing came back after all: the previous conditions, and a feed under them.
      readingRequest.ref.current = previous;
      await reloadFeedReleasing().catch(() => undefined);
      return "empty";
    }
    readingRequest.apply(request);
    pendingRibbon.current = onScreen ? { previousCover, kind: request.mood, fromBokId: onScreen } : null;
    return "applied";
  }

  async function checkReadingRequest(draft: ReadingRequest, signal: AbortSignal) {
    const request = normalizeReadingRequest(draft);
    if (!strictFacets(request)) return true;
    const matches = await countReadingRequestMatches({ readingLanguages: readingLanguagesRef.current, readingRequest: request, excludeBokId: currentStory?.id ?? null });
    return signal.aborted ? true : matches > 0;
  }

  function openSearchResult(result: AuthorSearchResult) {
    if (result.target.kind === "byline") openAuthor(result.target.accountHandle, result.target.byline);
    else openAuthor(result.target.handle);
  }

  function openBokMenu() {
    setCommentOpen(false);
    setBokMenuOpen(true);
    revealReaderChrome(0);
  }

  /** Closing forgets the thank-you, so the next milestone opens asking again. */
  function closeFeedbackSheet() {
    setFeedbackMilestone(null);
    setFeedbackSent(false);
  }

  /** The bok's go. link; the menu turns it into the tryboks.com one for Russian networks. */
  function currentBokLink() {
    if (!currentStory || typeof window === "undefined") return "";
    const slug = menuSlug?.id === currentStory.id ? menuSlug.slug : null;
    return bokShareUrl({ id: currentStory.id, slug }, window.location.origin);
  }

  async function copyBokLink(url: string) {
    if (!currentStory || !url) return;
    try {
      await navigator.clipboard.writeText(url);
      notify(wordsNow().linkCopied);
    } catch {
      notify(url);
      return false;
    }
  }

  async function reportCurrentBok(kind: BokReportKind, reason: string): Promise<BokReportOutcome | null> {
    if (!currentStory) return null;
    if (accountSuspended) {
      showSuspension();
      return null;
    }

    setStatus("");
    const result = await reportBok({ reelId: currentStory.id, reason, kind });
    return result.status;
  }

  async function likeStory() {
    // Not known yet whether this reader has an account: asking them to make one would be a guess.
    if (!currentStory || !identitySettled) return;
    if (accountSuspended) {
      showSuspension();
      return;
    }
    if (!hasSignedInAccount) {
      setCommentOpen(false);
      rememberPendingLike(currentStory.id);
      openAccount("manual", "like");
      return;
    }

    // One write per boks at a time: a quick second tap used to race an
    // insert against a delete, and whichever landed last won.
    const story = currentStory;
    if (likesInFlight.current.has(story.id)) return;
    likesInFlight.current.add(story.id);

    const nextLiked = !isCurrentStoryLiked;
    if (nextLiked) haptic("confirm");
    setLiked((state) => ({ ...state, [story.id]: nextLiked }));

    try {
      if (isSupabaseReader) {
        await setSupabaseLike(supabaseUserId, story.id, nextLiked);
      }
    } catch (error) {
      // Rolled back only when the write itself failed. It used to be rolled
      // back when the feed reload after it failed too, which showed a saved
      // like as not liked for the rest of the visit.
      setLiked((state) => ({ ...state, [story.id]: !nextLiked }));
      notify(readableBoksError(error, wordsNow().likeFailed));
      return;
    } finally {
      likesInFlight.current.delete(story.id);
    }

    if (nextLiked) {
      recordReaderEvent("like", story);
      updateProfile((current) => profileBump(current, story, "like"));
    }
    // No feed reload. The count and the heart are already right locally
    // (`displayedLikeCount`), and reloading 80 boks for one tap was most of
    // the Worker's CPU and the database's load; the next feed ranks with it.
  }

  /**
   * Opening an author closes whatever else was covering the reading.
   *
   * `authorName` narrows it to one writer. The two taps on a byline mean
   * different things: the name is the writer, the @handle is the account that
   * published them. A publisher's catalogue has one account and many writers,
   * and sending both taps to the account answered "more by this writer" with
   * an alphabetical dump of everything the account had ever published.
   */
  function openAuthor(handle: string, authorName?: string, follow = false) {
    if (!handle) return;
    setCommentOpen(false);
    setBokMenuOpen(false);
    setAuthorSheet({ handle: bareHandle(handle), authorName, follow });
    revealReaderChrome(0);
    const path = authorPath(bareHandle(handle));
    if (authorFromPath(window.location.pathname)) window.history.replaceState(window.history.state, "", path);
    else window.history.pushState({ boksView: "author" }, "", path);
  }

  /**
   * Closes an author's page and puts the address back. The page's own Back
   * steps back in history when opening it pushed an entry; anything else (a
   * bok opened from it, a page landed on from a link) replaces the address.
   */
  function closeAuthor(how: "back" | "replace") {
    const closing = authorSheet?.handle ?? null;
    setAuthorSheet(null);
    // Opened as the example from the page for authors: Back goes back there (`author-landing.tsx`).
    if (how === "back" && takeReturnToAuthorLanding(closing)) { window.history.back(); return; }
    const state = window.history.state as { boksView?: string; landed?: boolean } | null;
    if (how === "back" && state?.boksView === "author" && !state.landed) { window.history.back(); return; }
    const base = seriesOpen ? homeSurfacePath(homeSurface) : feedPath;
    window.history.replaceState(null, "", base);
  }

  /**
   * A bok chosen on a page (Главная, a shelf, an author's page) gets an entry of its own, `/b/<slug>`:
   * the phone's Back and the player's ← return to that page, not past it. The next piece of the same
   * Series replaces the address instead of adding to it.
   */
  function pushBokEntry(storyId: string, replace = false) {
    const state = { boksView: "bok", bokId: storyId };
    // Tried again after a failure, the bok already has its entry.
    const here = window.history.state as { boksView?: string; bokId?: string } | null;
    const again = here?.boksView === "bok" && here.bokId === storyId;
    if ((replace || again) && pushedBokEntry.current) window.history.replaceState(state, "", bokPath(storyId));
    else { window.history.pushState(state, "", bokPath(storyId)); pushedBokEntry.current = true; }
    addressedBok.current = storyId;
    void loadBokSlug(storyId).then((slug) => {
      if (slug && addressedBok.current === storyId && isBokPath(window.location.pathname)) window.history.replaceState(state, "", bokPath(slug));
    });
  }

  /** The player's ←: back through the bok's own entry when it has one, so the page it came from returns. */
  function leaveFormat(close: () => void) {
    if (seriesOpen) flushAftertaste();
    const state = window.history.state as { boksView?: string } | null;
    if (pushedBokEntry.current && state?.boksView === "bok") { window.history.back(); return; }
    close();
  }

  /** A bok opened on its own gets its own address, `/b/<slug>`, until the reader moves on. */
  function addressBok(storyId: string) {
    addressedBok.current = storyId;
    void loadBokSlug(storyId).then((slug) => {
      if (addressedBok.current !== storyId || authorOpenRef.current || homeSurfaceFromPath(window.location.pathname) !== null) return;
      window.history.replaceState({ boksView: "bok", bokId: storyId }, "", bokPath(slug ?? storyId));
    });
  }

  function shareStory() { setShareOpen(true); }

  function adjustCommentCount(story: Story, change: number) {
    setCommentCountDeltas((current) => {
      const previous = current[story.id];
      const base = story.commentsCount;
      const added = (previous && previous.base === base ? previous.added : 0) + change;
      return { ...current, [story.id]: { base, added } };
    });
  }

  async function submitComment(body: string, parentCommentId: number | null): Promise<Comment> {
    if (!currentStory) throw new Error(wordsNow().noLongerOpen);
    if (accountSuspended) {
      showSuspension();
      throw new Error(user?.banReason || wordsNow().suspended);
    }
    if (!hasSignedInAccount) {
      openAccount("manual", "comment");
      throw new Error(wordsNow().joinConversation);
    }

    if (!isSupabaseReader) throw new Error(wordsNow().commentsUnavailable);
    const created = await submitSupabaseComment(currentStory.id, body, parentCommentId);

    recordReaderEvent("comment", currentStory);
    adjustCommentCount(currentStory, 1);
    return created;
  }

  /**
   * The account panel reports a changed account: today that is a saved
   * nickname or a sign-out. It used to close the panel on any signed-in user,
   * which meant saving a nickname made the whole panel vanish before the
   * reader could see it had worked - it read as "nothing happened". Sign-in
   * does not arrive through here at all: it lands as an auth state change
   * after the email link, so there is nothing this needs to dismiss.
   */
  const handleUserChanged = useCallback((nextUser: BoksUserContext | null) => {
    setUser(nextUser);
    // Signing in or out is also an answer about who this is.
    setIdentitySettled(true);
    if (nextUser && !nextUser.isAnonymous) setAuthReason("manual");
    // No feed reload: a saved nickname does not change what to read, sign-out
    // reloads the page, and a sign-in arrives as an auth state change.
  }, []);

  /** A saved reader profile, folded into the account everyone reads. */
  const adoptReaderProfile = useCallback((profile: MyReaderProfile) => {
    setUser((current) => current ? { ...current, readerProfile: profile } : current);
  }, []);

  const openReaderProfile = useCallback((handle: string) => {
    const bare = bareHandle(handle).toLowerCase();
    if (bare) setReaderProfileHandle(bare);
  }, []);

  const signOutFromPrompt = useCallback(async () => {
    await signOutBoksUser().catch(() => undefined);
    clearLocalReaderState();
    window.location.reload();
  }, []);

  const closeAccount = useCallback(() => {
    commentAuthOpen.current = false;
    setAuthPanelOpen(false);
  }, []);

  const clearCommentComposerFocusRequest = useCallback(() => setCommentComposerFocusRequested(false), []);

  /**
   * Languages changed in Settings (already saved there).
   *
   * Turning a language *off* is a new feed, from its first boks: what is on
   * screen, and much of what is queued behind it, may be in a language the
   * reader has just said they do not read.
   *
   * Turning one *on* is not. Nothing on the feed has stopped being readable,
   * so rebuilding it only threw the reader out of the piece they were in the
   * middle of - https://github.com/IvanCherep/boks/issues/5. The feed extends
   * itself as the reader approaches its end (`loadMoreFeed`) and reads the
   * filter from this same ref, so the new language arrives on its own; the
   * exhausted flag is cleared because there is more to fetch than there was.
   */
  const adoptReadingLanguages = useCallback(
    (languages: readonly string[]) => {
      const previous = readingLanguagesRef.current;
      const next = normalizeReadingLanguages(languages);
      readingLanguagesRef.current = next;

      if (readingLanguageChangeKeepsFeed(previous, next)) {
        feedExhausted.current = false;
        return;
      }

      reloadFeedReleasing().catch((error) =>
        notify(readableBoksError(error, wordsNow().feedLanguagesFailed))
      );
    },
    [notify, reloadFeedReleasing]
  );

  // The reader introduction never opens by itself (docs/onboarding.md): the cover
  // invites a guest who has not met it, and `?welcome=1` opens it on purpose.
  useEffect(() => {
    if (!identitySettled || onboardingChecked.current) return;
    const storage = (() => { try { return window.localStorage; } catch { return null; } })();
    const record = readOnboardingRecord(storage);
    const open = shouldOpenOnboarding(initialSearch.current);
    const timer = window.setTimeout(() => {
      onboardingChecked.current = true;
      setOnboardingRecord(record);
      if (open) setOnboardingOpen(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [identitySettled]);
  const onboardingInviteVisible = isGuestReader && !onboardingOpen && onboardingRecord !== undefined && shouldInviteToOnboarding({ signedIn: hasSignedInAccount, record: onboardingRecord });

  /** The answers are known (the shelf is behind): saved, and the feed rebuilt with them while the scenes play. */
  const applyOnboardingAnswers = useCallback((answers: OnboardingAnswers) => {
    const key = JSON.stringify([answers.status, answers.form, answers.readingLanguages, answers.classics.map((c) => c.id)]);
    if (onboardingApplied.current === key) return;
    onboardingApplied.current = key;
    const languages = normalizeReadingLanguages(answers.readingLanguages);
    void saveStartingPreferences(answers, { visitorId: visitorId.current })
      .catch(() => undefined)
      .then(() => {
        if (languages.length && languages.join() !== readingLanguagesRef.current.join()) {
          rememberReadingLanguages(languages);
          readingLanguagesRef.current = languages;
        }
        return reloadFeedReleasing();
      })
      .catch(() => undefined);
  }, [reloadFeedReleasing]);

  const finishOnboarding = useCallback((answers: OnboardingAnswers, options: { signIn?: boolean } = {}) => {
    const storage = (() => { try { return window.localStorage; } catch { return null; } })();
    const record: OnboardingRecord = { status: answers.status, at: Date.now(), ...(options.signIn ? { adoptPending: true, answers } : {}) };
    writeOnboardingRecord(storage, record);
    setOnboardingRecord(record);
    writeFlag(guestWelcomeKey, "1");
    setGuestWelcomeSeen(true);
    if (answers.status === "completed") applyOnboardingAnswers(answers);
    // A skip is worth keeping only as a first answer: it never replaces what a reader chose before.
    else if (!hasSignedInAccount && !onboardingRecord) void saveStartingPreferences(answers, { visitorId: visitorId.current }).catch(() => undefined);
    setOnboardingOpen(false);
  }, [applyOnboardingAnswers, hasSignedInAccount, onboardingRecord]);

  function clearBoundaryPull(immediate = false) {
    pullArmed.current = false;
    if (boundaryPullResetTimer.current !== null) {
      window.clearTimeout(boundaryPullResetTimer.current);
      boundaryPullResetTimer.current = null;
    }
    if (immediate) {
      setBoundaryPull(null);
      return;
    }
    setBoundaryPull((current) => current ? { ...current, progress: 0 } : null);
    boundaryPullResetTimer.current = window.setTimeout(() => {
      setBoundaryPull(null);
      boundaryPullResetTimer.current = null;
    }, 180);
  }

  function showBoundaryPull(next: BoundaryPullState) {
    if (boundaryPullResetTimer.current !== null) {
      window.clearTimeout(boundaryPullResetTimer.current);
      boundaryPullResetTimer.current = null;
    }
    if (next.direction === "previous" && selectedIndex === 0) { clearBoundaryPull(true); return; }
    // One tick at the moment letting go would change bok, so the commitment is
    // felt as well as seen - and one tick only, not one per touchmove.
    const armed = next.progress >= 1;
    if (armed && !pullArmed.current) haptic("selection");
    pullArmed.current = armed;
    setBoundaryPull(next);
  }

  function armWheelBoundary() {
    const element = storyScroll.current;
    if (!element) return;
    const boundary = getScrollBoundary(element);
    wheelBoundaryArmed.current = {
      previous: boundary.atTop,
      next: boundary.atBottom,
    };
    wheelIdleTimer.current = null;
  }

  function scheduleWheelBoundaryArm() {
    if (wheelIdleTimer.current !== null) window.clearTimeout(wheelIdleTimer.current);
    wheelIdleTimer.current = window.setTimeout(armWheelBoundary, 700);
  }

  function gestureStart(x: number, y: number): GestureStart {
    const boundary = storyScroll.current
      ? getScrollBoundary(storyScroll.current)
      : { atTop: true, atBottom: true };
    const now = performance.now();
    return { x, y, ...boundary, at: now, msSinceScroll: now - lastScrollAt.current };
  }

  /** Mirrors a boundary pull on screen, or takes the cue away if it retreated. */
  function followBoundaryPull(dx: number, dy: number, start: GestureStart) {
    if (Math.abs(dx) >= Math.abs(dy)) {
      clearBoundaryPull();
      return;
    }
    const pull = verticalBoundaryPull(dy, start, touchBoundaryPullThreshold, touchBoundaryPullDeadZone);
    if (pull) showBoundaryPull(pull);
    else clearBoundaryPull();
  }

  function onTouchStart(event: React.TouchEvent<HTMLElement>) {
    if (readerInteractionBlocked) {
      touchStart.current = null;
      return;
    }
    const target = event.target as HTMLElement;
    if (target.closest("button, a, input, textarea, select, [role='dialog']")) {
      touchStart.current = null;
      return;
    }
    const touch = event.touches[0];
    touchStart.current = gestureStart(touch.clientX, touch.clientY);
  }

  function onTouchMove(event: React.TouchEvent<HTMLElement>) {
    const start = touchStart.current;
    if (!start || readerInteractionBlocked) return;
    const touch = event.touches[0];
    followBoundaryPull(touch.clientX - start.x, touch.clientY - start.y, start);
  }

  function onTouchEnd(event: React.TouchEvent<HTMLElement>) {
    if (readerInteractionBlocked) {
      touchStart.current = null;
      return;
    }
    const start = touchStart.current;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    touchStart.current = null;

    const horizontal = horizontalNavigationIntent(dx, dy);
    const vertical = verticalBoundaryIntent(dy, start, touchBoundaryPullThreshold, touchBoundaryPullDeadZone);
    clearBoundaryPull(Boolean(horizontal || vertical));
    if (horizontal) {
      navigateStory(horizontal, "swipe", "horizontal");
      return;
    }
    if (vertical) {
      navigateStory(vertical, "swipe", "vertical");
      return;
    }

    // A tap. There used to be no branch for this at all on a phone - the
    // touch handler looked only for swipes and the pointer handler returns for
    // touch - so the one way to ask for the controls did nothing.
    const tap = readerTapAction({
      dx,
      dy,
      durationMs: performance.now() - start.at,
      msSinceScroll: start.msSinceScroll,
    });
    if (tap && !window.getSelection()?.toString()) toggleReaderChrome();
  }

  function onTouchCancel() {
    touchStart.current = null;
    clearBoundaryPull();
  }

  function onReaderPointerDown(event: React.PointerEvent<HTMLElement>) {
    if (readerInteractionBlocked) {
      pointerStart.current = null;
      return;
    }
    if (event.pointerType === "touch") return;
    const target = event.target as HTMLElement;
    if (target.closest("button, a, input, textarea, select, [role='dialog']")) return;
    pointerStart.current = gestureStart(event.clientX, event.clientY);
  }

  function onReaderPointerMove(event: React.PointerEvent<HTMLElement>) {
    const start = pointerStart.current;
    if (!start || event.pointerType === "touch" || readerInteractionBlocked) return;
    followBoundaryPull(event.clientX - start.x, event.clientY - start.y, start);
  }

  function onReaderPointerCancel() {
    pointerStart.current = null;
    clearBoundaryPull();
  }

  function onReaderPointerUp(event: React.PointerEvent<HTMLElement>) {
    if (readerInteractionBlocked) {
      pointerStart.current = null;
      return;
    }
    if (event.pointerType === "touch") return;
    const start = pointerStart.current;
    pointerStart.current = null;
    if (!start) return;

    const target = event.target as HTMLElement;
    if (target.closest("button, a, input, textarea, select, [role='dialog']")) return;

    // A mouse dragged across the text is selecting it - to copy a line - not
    // swiping. The check used to come after the swipe and pull were worked
    // out, so selecting a quote turned the page and recorded a skip.
    if (window.getSelection()?.toString()) {
      clearBoundaryPull();
      return;
    }

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const horizontal = horizontalNavigationIntent(dx, dy);
    const vertical = verticalBoundaryIntent(dy, start, touchBoundaryPullThreshold, touchBoundaryPullDeadZone);
    clearBoundaryPull(Boolean(horizontal || vertical));
    if (horizontal) {
      navigateStory(horizontal, "swipe", "horizontal");
      return;
    }
    if (vertical) {
      navigateStory(vertical, "swipe", "vertical");
      return;
    }

    // A click asks for the controls and nothing else. It used to turn the page
    // when it landed in the outer quarter - see `readerTapAction`.
    const tap = readerTapAction({
      dx,
      dy,
      durationMs: performance.now() - start.at,
      msSinceScroll: start.msSinceScroll,
    });
    if (tap && !window.getSelection()?.toString()) toggleReaderChrome();
  }

  function onStoryWheel(event: React.WheelEvent<HTMLDivElement>) {
    if (readerInteractionBlocked) return;
    const now = performance.now();
    if (now - lastWheelNavigationAt.current < 700) return;
    const currentBoundary = storyScroll.current
      ? getScrollBoundary(storyScroll.current)
      : { atTop: true, atBottom: true };
    // Trackpad momentum often pauses for 300-400 ms while one physical swipe
    // is still decelerating. Treat only a longer pause as a new boundary pull,
    // otherwise the reading scroll itself can accidentally advance the feed.
    if (now - wheelTravel.current.lastAt > 520) {
      wheelTravel.current = {
        x: 0,
        y: 0,
        lastAt: now,
        ...currentBoundary,
        allowPrevious: currentBoundary.atTop && wheelBoundaryArmed.current.previous,
        allowNext: currentBoundary.atBottom && wheelBoundaryArmed.current.next,
      };
      wheelBoundaryArmed.current = { previous: false, next: false };
      clearBoundaryPull(true);
    }
    scheduleWheelBoundaryArm();

    wheelTravel.current.x += event.deltaX;
    wheelTravel.current.y += event.deltaY;
    wheelTravel.current.lastAt = now;

    const horizontal = horizontalWheelIntent(wheelTravel.current.x, wheelTravel.current.y);
    if (horizontal) {
      cancelWheelRelease();
      lastWheelNavigationAt.current = now;
      wheelTravel.current = {
        x: 0,
        y: 0,
        lastAt: now,
        atTop: false,
        atBottom: false,
        allowPrevious: false,
        allowNext: false,
      };
      clearBoundaryPull(true);
      navigateStory(horizontal, "swipe", "horizontal");
      return;
    }

    const pull = verticalBoundaryPull(
      -wheelTravel.current.y,
      { atTop: wheelTravel.current.atTop, atBottom: wheelTravel.current.atBottom },
      wheelBoundaryPullThreshold,
      wheelBoundaryPullDeadZone
    );
    const boundaryWasArmed = pull
      ? pull.direction === "next"
        ? wheelTravel.current.allowNext
        : wheelTravel.current.allowPrevious
      : false;
    if (!pull || !boundaryWasArmed || Math.abs(wheelTravel.current.y) <= Math.abs(wheelTravel.current.x)) {
      // Scrolled back, or never a boundary pull: an armed pull is let go.
      cancelWheelRelease();
      return;
    }

    showBoundaryPull(pull);
    if (pull.progress < 1) {
      cancelWheelRelease();
      boundaryPullResetTimer.current = window.setTimeout(() => {
        clearBoundaryPull();
      }, 560);
      return;
    }

    // Armed. It used to change bok right here, the instant the travel filled -
    // which on a trackpad is a fraction of a second into a flick, so the cue
    // vanished before anyone saw it. Now it commits when the wheel goes quiet,
    // the wheel's version of letting go, and never before the armed cue has
    // been on screen long enough to read.
    if (wheelArmedAt.current === null) wheelArmedAt.current = now;
    if (wheelReleaseTimer.current !== null) window.clearTimeout(wheelReleaseTimer.current);
    const direction = pull.direction;
    const wait = Math.max(wheelReleaseMs, wheelArmedMinMs - (now - wheelArmedAt.current));
    wheelReleaseTimer.current = window.setTimeout(() => commitWheelPull(direction), wait);
  }

  function cancelWheelRelease() {
    if (wheelReleaseTimer.current !== null) window.clearTimeout(wheelReleaseTimer.current);
    wheelReleaseTimer.current = null;
    wheelArmedAt.current = null;
  }

  function commitWheelPull(direction: ReaderNavigationDirection) {
    const now = performance.now();
    wheelReleaseTimer.current = null;
    wheelArmedAt.current = null;
    lastWheelNavigationAt.current = now;
    wheelTravel.current = {
      x: 0,
      y: 0,
      lastAt: now,
      atTop: false,
      atBottom: false,
      allowPrevious: false,
      allowNext: false,
    };
    clearBoundaryPull(true);
    navigateStory(direction, "swipe", "vertical");
  }

  function onStoryScroll() {
    lastScrollAt.current = performance.now();
    // A pull at the edge can make the page bounce, and a bounce fires scroll
    // events. Clearing the cue on every one of them is what made it flicker
    // away in the middle of a pull - "sometimes it just isn't there". It goes
    // only if the text has really left the edge the pull started from.
    const element = storyScroll.current;
    if (element) {
      const boundary = getScrollBoundary(element);
      setBoundaryPull((pull) => {
        if (!pull) return pull;
        const stillAtEdge = pull.direction === "next" ? boundary.atBottom : boundary.atTop;
        if (!stillAtEdge) pullArmed.current = false;
        return stillAtEdge ? pull : null;
      });
    }
    updateStoryProgress();
    // A bok arrives at the top, so only a reader moves it this far.
    if (element && element.scrollTop > 24) recordTouchRef.current("scroll");
    const measured = measureText();
    setReadingPhase(measured.phase);
    setTextProgress(measured.progress);
    // Scrolling is reading. It puts the controls away and never brings them up.
    hideReaderChrome();
    updateStoryOverflow();
  }

  /**
   * Is there more text below the fold?
   *
   * Drives a soft fade at the bottom edge. Without it the last visible line is
   * sliced in half by the container, which reads as a rendering fault rather
   * than as "keep going" - and it is the one abrupt edge on an otherwise calm
   * page. The fade is removed at the end of the text so the final line is never
   * dimmed.
   */
  function updateStoryOverflow() {
    const element = storyScroll.current;
    if (!element) return;
    const remaining = element.scrollHeight - element.scrollTop - element.clientHeight;
    setStoryHasMore(remaining > 12);
  }

  const issueTitle = openIssue?.kind === "unavailable" ? t("Bok unavailable.", "Бок недоступен.") : openIssue?.kind === "audio" ? t("Audio unavailable", "Аудио недоступно") : t("Couldn’t load the bok.", "Не удалось загрузить бок.");
  const openIssuePanel = openIssue && <ReaderSheet label={issueTitle} onClose={dismissOpenIssue} className="reader-system-dialog">
    <div className="reader-system-page__body">
      <header className="reader-system-page__header"><button type="button" aria-label={t("Back", "Назад")} onClick={dismissOpenIssue}><ReaderBackIcon size={21} /></button><span>{openIssue.kind === "unavailable" ? t("Shared bok", "Ссылка на бок") : t("Connection error", "Ошибка соединения")}</span><span /></header>
      {openIssue.kind === "unavailable" ? <div className="reader-system-missing" aria-hidden="true"><span>b.</span><i /></div> : <div className="reader-system-art reader-system-art--offline" aria-hidden="true">·<i>—</i>·</div>}
      <h1 className="reader-system-title">{openIssue.kind === "unavailable" ? <>{t("Bok", "Бок")}<br />{t("unavailable.", "недоступен.")}</> : issueTitle}</h1>
    <div className="reader-system-actions">
      <p className="text-sm text-[var(--muted-foreground)]">{openIssue.kind === "unavailable" ? t("It may have been removed or is no longer published. You can keep reading from your feed.", "Возможно, его удалили или сняли с публикации. Вы можете продолжить чтение в ленте.") : t("Check your connection and try again.", "Проверьте соединение и попробуйте снова.")}</p>
      {openIssue.kind !== "unavailable" && <Button className="w-full" onClick={() => {
        const issue = openIssue;
        const chosen = chosenPiece.current;
        if (issue.kind === "audio") openReadingFormat(issue.storyId);
        else if (issue.entry === "series" && chosen?.storyId === issue.storyId) void openChosenPiece(chosen.storyId, chosen.mode, chosen.sequence);
        else if (issue.entry === "series" && seriesPieceFor(issue.storyId)) void openSeriesPiece(seriesPieceFor(issue.storyId)!);
        else void openReadBoks(issue.storyId, issue.entry);
      }}>{t("Try again", "Попробовать снова")}</Button>}
      {openIssue.kind === "audio" && <Button className="w-full" variant="secondary" onClick={() => readText()}>{t("Read text", "Читать текст")}</Button>}
      <Button className="w-full" variant={openIssue.kind === "unavailable" ? "default" : "ghost"} onClick={() => {
        if (unopenedBokEntry()) { pushedBokEntry.current = false; addressedBok.current = null; window.history.replaceState({ boksView: "feed" }, "", feedPath); }
        setOpenIssue(null);
        openFeed();
      }}>{openIssue.kind === "unavailable" ? t("Open another bok", "Открыть другой бок") : t("Back to the feed", "Вернуться в ленту")}</Button>
      {openIssue.kind === "unavailable" && <Button variant="ghost" onClick={() => { setOpenIssue(null); openAccount("manual", "general", "feedback"); }}>{t("Report a broken link", "Сообщить о нерабочей ссылке")}</Button>}
    </div>
    </div>
  </ReaderSheet>;

  const youOnPage = authPanelOpen && authReason === "manual" && authIntent === "general";
  const sectionOnPage = youOnPage || (Boolean(readerProfileHandle) && !profilePromptOpen);
  function closeReaderProfile() {
    setReaderProfileHandle(null);
    if (window.location.pathname.startsWith("/r/")) window.history.replaceState(null, "", seriesOpen ? homeSurfacePath(homeSurface) : feedPath);
  }
  /** The four sections work over You and over a reader's page: what is open steps aside first. */
  function leaveForSection(section: "feed" | "search" | "home" | "you") {
    if (readerProfileHandle) { closeReaderProfile(); setCommentOpen(false); }
    if (section === "you") { openAccount("manual"); return; }
    if (youOnPage) setAuthPanelOpen(false);
    if (section !== "feed") openHome(section);
    else if (seriesOpen) openFeed();
  }

  const accountPanel = (
        <>
        <UserAuthPanel
          open={authPanelOpen}
          intent={authIntent}
          initialSection={authInitialSection}
          reason={authReason}
          notice={authNotice}
          guestReadCount={guestReadCount}
          currentUser={user}
          identityPending={!identitySettled}
          onClose={closeAccount}
          onOpenReadBoks={async (storyId, openComments) => {
            // A boks from the library is read in the feed, so the shelf steps aside.
            if (seriesOpen) openFeed();
            const opened = await openReadBoks(storyId, "library");
            if (opened && openComments) setPendingCommentStoryId(storyId);
          }}
          onUserChanged={handleUserChanged}
          onEmailCodeVerified={authIntent === "comment" && commentOpen ? () => {
            if (!commentAuthOpen.current) return;
            closeAccount();
            setCommentComposerFocusRequested(true);
          } : undefined}
          onReadingLanguagesChanged={adoptReadingLanguages}
          onOpenFeed={() => { setAuthPanelOpen(false); openFeed(); }}
          onOpenSearch={() => { setAuthPanelOpen(false); openHome("search"); }}
          onOpenHome={() => { setAuthPanelOpen(false); openHome("home"); }}
          onOpenIntroduction={isSupabaseReader ? () => { setAuthPanelOpen(false); setOnboardingOpen(true); } : undefined}
          onOpenProfile={isSupabaseReader ? openReaderProfile : undefined}
          onReaderProfileSaved={adoptReaderProfile}
          daily={{
            openToday: () => void openTodayLetter(),
            openLetter: showLetter,
            openPassage: (bokId, passage) => openBokAtPassage(bokId, passage, "library", null),
            openGameBok: (bokId) => openBokAtPassage(bokId, null, "game", null),
            onGameAnswered: day.gameAnswered,
            status: {
              today: day.arrival?.date ?? null,
              total: day.arrival?.total ?? 0,
              letterWaiting: Boolean(day.arrival && !day.arrival.letterOpened),
              gameNew: day.gameNew,
              week: day.arrival?.week,
            },
          }}
        />
        <InviteNudge userId={hasSignedInAccount ? user?.userId ?? null : null} />
        <ReaderProfilePrompt
          user={hasSignedInAccount ? user : null}
          calm={!readerOverlayOpen && !dayCardVisible && !formatOnScreen && !seriesOpen && readingPhase !== "reading"}
          idle={!readerOverlayOpen && !dayCardVisible && !formatOnScreen && !seriesOpen && storyTransition.phase === "idle"}
          storyKey={currentStoryId}
          onSaved={adoptReaderProfile}
          onSignOut={() => void signOutFromPrompt()}
          onOpenChange={setProfilePromptOpen}
        />
        {readerProfileHandle && <ReaderProfileView
          key={readerProfileHandle}
          handle={readerProfileHandle}
          viewer={hasSignedInAccount ? user : null}
          onClose={closeReaderProfile}
          backLabel={youOnPage ? t("You", "Вы") : undefined}
          nav={{ onFeed: () => leaveForSection("feed"), onSearch: () => leaveForSection("search"), onHome: () => leaveForSection("home"), onYou: () => leaveForSection("you") }}
          onProfileSaved={adoptReaderProfile}
          onJoin={() => {
            // A guest signs up (the welcome form follows); an account with only
            // a @handle goes to its own cabinet, where the form opens.
            if (hasSignedInAccount && user?.handle) {
              setReaderProfileHandle(bareHandle(user.handle).toLowerCase());
              return;
            }
            setReaderProfileHandle(null);
            openAccount("manual", "cabinet");
          }}
          onOpenAuthor={(handle) => { setReaderProfileHandle(null); setAuthPanelOpen(false); openAuthor(handle); }}
          onOpenBok={(storyId) => {
            setReaderProfileHandle(null);
            setCommentOpen(false);
            setAuthPanelOpen(false);
            if (seriesOpen) openFeed();
            void openReadBoks(storyId, "library");
          }}
        />}
        </>
  );

  const dailyOverlays = <>
    {letterView && <LetterView
      key={letterView.letter?.date ?? "today"}
      letter={letterView.letter}
      status={letterView.status}
      firstOpening={letterView.firstOpening}
      note={letterView.note}
      isToday={Boolean(letterView.letter && !letterView.note && letterView.letter.date === day.arrival?.date)}
      onOpenWork={(letter) => letter.bokId && openBokAtPassage(letter.bokId, letter.passage, "letter", letter)}
      onOpenBok={(bokId) => openBokAtPassage(bokId, null, "letter", letterView.letter)}
      onOpenAuthor={(handle) => { setLetterView(null); openAuthor(handle); }}
      onClose={() => setLetterView(null)}
      onRetry={() => void openTodayLetter()}
    />}
    {lineDraft && <SendLineSheet
      mode={lineDraft.mode}
      passage={lineDraft.passage}
      title={lineDraft.title}
      authorName={lineDraft.authorName}
      handle={user?.handle ?? null}
      onSend={() => deliverLine(lineDraft)}
      onClose={() => setLineDraft(null)}
    />}
  </>;

  const searchPanel = searchOpen && (
    <ReaderSheet
      label={searchWords.title}
      onClose={() => setSearchOpen(false)}
      className={`reader-sheet--search${authorSheet ? " reader-sheet--under" : ""}`}
      inactive={Boolean(authorSheet)}
    >
      <AuthorSearchContent
        search={searchBoksAuthors}
        active={!authorSheet}
        onClose={() => setSearchOpen(false)}
        onOpenAuthor={openSearchResult}
      />
    </ReaderSheet>
  );

  /** The four sections (Лента, Поиск, Главная, Вы): a bar on a phone, a column on a computer. */
  /**
   * The sections stay drawn under an open panel, so the page beside them does
   * not move; there they cannot be used (from 1024 px) or are hidden (phone).
   */
  // You, opened by the reader (not a sign-in prompt), is a page beside the side
  // column on a computer: the column stays usable, marks You, and leaves it.
  function readerNav(active: "feed" | "search" | "home", className = "") {
    return (
      <ReaderNav
        className={className}
        inert={readerOverlayOpen && !sectionOnPage}
        active={youOnPage ? "you" : readerProfileHandle ? null : active}
        onFeed={() => leaveForSection("feed")}
        onSearch={() => leaveForSection("search")}
        onHome={() => leaveForSection("home")}
        onYou={() => leaveForSection("you")}
        youHasNews={profileWaiting}
      />
    );
  }
  const homeSurfaceView = seriesOpen && (
    <HomeSurfaceView
      surface={homeSurface}
      heard={seriesHeard}
      focusCollection={seriesCollection}
      openingStoryId={seriesOpening}
      signedIn={hasSignedInAccount}
      onPiecesChanged={setPublishedSeriesPieces}
      onOpenPiece={(piece, mode, sequence) => void openChosenPiece(piece.storyId, mode, sequence)}
      onOpenBok={openSearchBok}
      onOpenAuthor={(handle, name) => openAuthor(handle, name)}
      onNavigate={openHome}
      inert={readerOverlayOpen || formatOnScreen}
      navLive={sectionOnPage && !formatOnScreen}
      nav={!formatOnScreen && readerNav(homeSurface === "search" ? "search" : "home")}
    />
  );

  const authorPanel = authorSheet && (
    <AuthorSheet
      key={`${authorSheet.handle}|${authorSheet.authorName ?? ""}|${authorSheet.follow ? "follow" : ""}`}
      followOnOpen={authorSheet.follow}
      handle={authorSheet.handle}
      authorName={authorSheet.authorName}
      initialPage={authorSheet.arrived?.page}
      currentStoryId={currentStoryId}
      canFollow={hasSignedInAccount}
      identityPending={!identitySettled}
      onClose={() => closeAuthor("back")}
      onOpenWriter={(writer) => openAuthor(authorSheet.handle, writer)}
      onOpenAccount={authorSheet.authorName ? () => openAuthor(authorSheet.handle) : undefined}
      // The author's address stays in history under the bok's own entry: Back and the
      // player's ← return to this page (it used to be replaced by Главная).
      onOpenBok={(storyId, series) => {
        if (series) { void openChosenPiece(storyId, series.mode, series.sequence); return; }
        setAuthorSheet(null);
        setSearchOpen(false);
        // Opened over the home page: the text leaves it for the feed.
        if (seriesOpen) openFeed();
        pushBokEntry(storyId);
        void openReadBoks(storyId, "author");
      }}
      onRequestAccount={() => {
        // A guest who tapped Follow comes back to this author once signed in,
        // and the follow goes through then (the effect on `hasSignedInAccount`).
        rememberPendingFollow({ handle: authorSheet.handle, authorName: authorSheet.authorName });
        closeAuthor("replace");
        setSearchOpen(false);
        openAccount("manual", "follow");
      }}
    />
  );

  // One tree for every state, so nothing on screen is thrown away and built
  // again: the home page, an author's page or You opened before the feed has
  // arrived stay as they are when it does. `bare`: no bok is drawn under them.
  const bare = !currentStory || Boolean(onTheWay);
  const waitingScreen = onTheWay ? !formatOnScreen : !currentStory && !seriesOpen;
  return (
    <main
      style={currentStory && !bare ? { ...bokCoverStyle(currentStory.id), ...bokArtworkStyle(currentStory.id) } as React.CSSProperties : undefined}
      className={`reader-shell reader-v44 reader-viewport ${bare ? "" : `reader-phase--${readingPhase}`} overflow-hidden text-[var(--foreground)] ${
        !bare && (readerChromeVisible || commentOpen) ? "reader-shell--chrome" : "reader-shell--focus"
      } ${guestNoticeVisible ? "reader-shell--notice" : ""} ${coverInspection ? "reader-shell--artwork" : ""}`}
    >
      <section
        ref={setReaderScreen}
        className="reader-request-host relative mx-auto grid h-full min-w-0 w-full max-w-[1120px] grid-cols-1 overflow-hidden"
        onTouchStart={bare ? undefined : onTouchStart}
        onTouchMove={bare ? undefined : onTouchMove}
        onTouchEnd={bare ? undefined : onTouchEnd}
        onTouchCancel={bare ? undefined : onTouchCancel}
        onPointerDown={bare ? undefined : onReaderPointerDown}
        onPointerMove={bare ? undefined : onReaderPointerMove}
        onPointerUp={bare ? undefined : onReaderPointerUp}
        onPointerCancel={bare ? undefined : onReaderPointerCancel}
      >
        {/* The sections first, as on screen: Tab reaches them before the bok. */}
        {!seriesOpen && !formatOnScreen && readerNav("feed", bare ? "bx-nav--feed" : "bx-nav--feed reader-ui")}
        {currentStory && <article
          className="reader-card relative grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-[var(--reader)]"
          inert={readerInteractionBlocked ? true : undefined}
        >
          <header className="reader-topbar z-10 flex items-center justify-between px-5 pb-3 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8 sm:pt-6">
            {readingPhase !== "cover" && (
              <button className="reader-account-trigger reader-ui" onClick={() => storyScroll.current?.scrollTo({ top: 0, behavior: "smooth" })} aria-label={t("Back to cover", "К обложке")}>
                <ReaderBackIcon className="size-5" />
              </button>
            )}
            {readingPhase === "cover" ? (
              // On the cover the wordmark, where it always stood, leads home.
              <a
                className="reader-topbar__mark reader-home-link"
                href={homeSurfacePath("home")}
                aria-label={coverWords.home}
                onClick={(event) => {
                  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  openHome("home");
                }}
              >
                <BoksLogo seasonal />
              </a>
            ) : <span className="reader-topbar__mark"><BoksLogo seasonal={false} /></span>}
            <div className="reader-topbar__tools reader-ui">
              {readingPhase !== "cover" && <button type="button" aria-label={t("Text settings", "Настройки текста")} onClick={() => openAccount("manual", "general", "typography")}><ReaderTypeIcon size={23} /></button>}
            <button type="button" className="reader-more reader-ui" onClick={openBokMenu} aria-label={t("More about this bok", "Об этом боке")}>
              <ReaderMoreIcon className="size-5" />
            </button>
            </div>
          </header>

          <div
            key={currentStory.id}
            ref={storyScroll}
            className={`story-scroll reader-story-stage min-h-0 min-w-0 overflow-y-auto px-6 pb-32 sm:px-10 sm:pb-16 lg:px-16 lg:pb-6 ${
              storyHasMore ? "story-scroll--more" : ""
            } ${
              storyTransition.phase === "idle"
                ? ""
                : `story-transition--${storyTransition.phase}-${storyTransition.direction} story-transition--${storyTransition.axis}`
            }`}
            onScroll={onStoryScroll}
            onWheel={onStoryWheel}
          >
            <div className="reader-cover" ref={coverRef}>
              <header className="reader-cover__desktop-bar">
                {/* The wordmark stands at the top of the column beside it. */}
                <button type="button" onClick={openBokMenu} aria-label={t("More about this bok", "Об этом боке")}><ReaderMoreIcon size={23} /></button>
              </header>
              {getBokArtwork(currentStory) ? <CoverArtwork bokId={currentStory.id} artwork={getBokArtwork(currentStory)!} active={!readerInteractionBlocked && storyTransition.phase === "idle"} later={seriesOpen || Boolean(onTheWay)} /> : <span className="reader-cover__letter" aria-hidden="true">{currentStory.title.charAt(0)}</span>}
              <CoverHeading artwork={getBokArtwork(currentStory)}>
                <h1 style={coverTitleWord(currentStory.title)}>{currentStory.title}</h1>
                <button type="button" className="reader-cover__byline" onClick={() => openAuthor(currentStory.authorHandle, currentStory.authorName)} disabled={!currentStory.authorHandle}>{currentAuthorLabel}</button>
                {currentMusicBy && musicCreditLine(currentMusicBy, t) && <p className="reader-cover__music" translate="no">{musicCreditLine(currentMusicBy, t)}</p>}
                {currentStory.summary && <p className="reader-cover__summary" lang={currentStory.language || "und"} translate="no">{currentStory.summary}</p>}
              </CoverHeading>
              <div className="reader-cover__caption">
                {onboardingInviteVisible && (
                  <div className="boks-wtr intent-anchor intent-anchor--cover onboarding-invite">
                    <button type="button" className="intent-control" onClick={() => setOnboardingOpen(true)} disabled={readerInteractionBlocked || storyTransition.phase !== "idle"} aria-haspopup="dialog">
                      <span className="intent-trigger-art" aria-hidden="true">
                        <svg viewBox="0 0 24 24"><path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21" /><path d="M4 21h16" /><path d="M14.5 12v1.5" /></svg>
                      </span>
                      <span className="reading-trigger-copy">
                        <span data-intent-label>{t("Get to know boks", "Знакомство с boks")}</span>
                        <span className="reading-trigger-summary" aria-hidden="true">{t("A minute to tune boks to you", "Минута, чтобы подобрать боки под вас")}</span>
                      </span>
                    </button>
                  </div>
                )}
                {(isSupabaseReader || (arrivedBok && phase === "loading")) && (
                  <WhatToRead
                    value={readingRequest.request}
                    screenHost={readerScreen}
                    onApply={applyReadingRequest}
                    onOpenChange={setWhatToReadOpen}
                    checkAvailability={checkReadingRequest}
                    disabled={!isSupabaseReader || !whatToReadOpen && (readerInteractionBlocked || storyTransition.phase !== "idle")}
                  />
                )}
                <div className="reader-cover__buttons">
                  <button type="button" className="reader-read-button" onClick={() => readText(true)}><ReaderBookIcon size={19} />{t("Read", "Читать")}</button>
                  {currentSeriesPiece && <button type="button" className="reader-play-button" onClick={() => openReadingFormat(currentStory.id)}><ReaderPlayIcon size={18} />{t("Play", "Слушать")}{currentLength && <span className="reader-play-button__length">{currentLength}</span>}</button>}
                </div>
                {/* A computer has no swipe: two arrows where a phone shows the gesture. */}
                <div className="feed-cover-arrows">
                  <button type="button" disabled={selectedIndex === 0} onClick={() => previousStory("button")} aria-label={t("Previous bok", "Предыдущий бок")} title={t("Previous bok", "Предыдущий бок")}><ReaderBackIcon size={26} /></button>
                  <button type="button" onClick={() => void nextStory("button")} aria-label={t("Next bok", "Следующий бок")} title={t("Next bok", "Следующий бок")}><ReaderNextIcon size={26} /></button>
                </div>
                <button type="button" className="feed-swipe-hint" onClick={() => void nextStory("button")}>
                  <span>{selectedIndex > 0 ? t("Swipe between boks", "Листайте боки в обе стороны") : t("Swipe left for next bok", "Смахните влево к следующему боку")}</span>
                  <span className={`feed-swipe-gesture${selectedIndex > 0 ? " feed-swipe-gesture--both" : ""}`} aria-hidden="true"><i /><i /></span>
                </button>
              </div>
            </div>
            <div className="reader-content">
              {letterReturn && letterReturn.bokId === currentStory.id && <button type="button" className="daily-back-to-letter" onClick={() => showLetter(letterReturn)}><ReaderBackIcon size={16} />{dailyWords.backToLetter}</button>}
              <div className="reader-text-heading">
                <div className="feed-byline">
                  <button type="button" className="feed-byline__author" onClick={() => openAuthor(currentStory.authorHandle, currentStory.authorName)} disabled={!currentStory.authorHandle}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {currentPortrait && <img src={currentPortrait} alt="" width={36} height={36} loading="lazy" decoding="async" />}
                    <span>{currentAuthorLabel}</span>
                  </button>
                  <button type="button" className="feed-byline__settings" aria-label={t("Reading settings", "Настройки чтения")} onClick={() => openAccount("manual", "general", "typography")}><ReaderTypeIcon size={23} /></button>
                </div>
                <h2>{currentStory.title}</h2>
              </div>
              <div ref={textRegion} className={`story-copy${readsAsProse(storyBlocks) ? " story-copy--prose" : ""}`} lang={currentStory.language || "und"} translate="no">
                {storyBlocks.map((block, index) => {
                  const text = block.lines.join("\n");
                  const range = passageRanges?.find((candidate) => candidate.block === index);
                  return (
                    <p
                      key={`${currentStory.id}-${index}`}
                      className={block.kind === "verse" ? "story-verse" : ""}
                    >
                      <ItalicText text={text} highlight={range} highlightClassName="daily-passage" />
                    </p>
                  );
                })}
              </div>
              <div className="bok-endmark" aria-hidden="true">b.</div>
              <ReadingFinale key={currentStory.id} inline actions={finale} />
            </div>
          </div>

          <div className="reader-progress-ray" aria-hidden="true" style={{ width: `${textProgress * 100}%` }} />
          {boundaryPull && !readerInteractionBlocked && (boundaryPull.direction === "next" || selectedIndex > 0) && (
            <div className={`reader-edge-pull reader-edge-pull--${boundaryPull.direction}`} aria-hidden="true">
              <span style={{ transform: `scaleX(${boundaryPull.progress})`, opacity: .35 + boundaryPull.progress * .65 }} />
            </div>
          )}
        </article>}

        {currentStory && <nav className="reader-actions reader-ui" aria-label={t("Bok actions", "Действия с боком")} inert={readerInteractionBlocked}>
          <button type="button" className="reader-previous" aria-label={t("Previous bok", "Предыдущий бок")} disabled={selectedIndex === 0} onClick={() => previousStory("button")}><ReaderBackIcon size={23} /></button>
          <button type="button" className="reader-counted-action" aria-label={`${t(isCurrentStoryLiked ? "Remove like" : "Like", isCurrentStoryLiked ? "Убрать отметку нравится" : "Нравится")}, ${currentLikeCount}`} aria-pressed={isCurrentStoryLiked} onClick={() => void likeStory()}><ReaderHeartIcon size={23} fill={isCurrentStoryLiked ? "currentColor" : "none"} /><span className="reader-action-count" aria-hidden="true">{formatCompactCount(currentLikeCount)}</span></button>
          <button type="button" className="reader-counted-action" aria-label={`${t("Comments", "Комментарии")}, ${currentCommentCount}`} onClick={() => setCommentOpen(true)}><ReaderCommentsIcon size={23} /><span className="reader-action-count" aria-hidden="true">{formatCompactCount(currentCommentCount)}</span></button>
          <button type="button" aria-label={t("Share", "Поделиться")} onClick={() => void shareStory()}><ReaderShareIcon size={23} /></button>
          <button type="button" className="reader-next-arrow" onClick={(event) => { releaseFocus(event); nextStory("button"); }}>{t("Next bok", "Следующий бок")}</button>
        </nav>}

        {homeSurfaceView}
        {waitingScreen && (
          <div className={`reader-arriving${onTheWay?.soft ? " reader-arriving--soft" : ""}${seriesOpen ? " reader-arriving--over" : ""}`} inert={readerOverlayOpen}>
            <EmptyFeedScreen
              loading={Boolean(onTheWay) || phase === "loading"}
              notice={emptyFeedNotice({
                phase: onTheWay ? "loading" : phase,
                message: status,
                languages: readingLanguagesRef.current,
                coverage: user?.languageCoverage,
                uiLanguage,
              })}
              onAddLanguages={(offer) => void applyReadingLanguages([...readingLanguagesRef.current, ...offer])}
              onChangeLanguages={() => openAccount("manual", "general", "languages")}
              onRetry={() => void retryFeed()}
            />
          </div>
        )}

        {passageSelection.selection && !readerInteractionBlocked && (
          <SelectionMenu selection={passageSelection.selection} onShareWorld={(text) => sendSelectedLine(text, "world")} onSend={(text) => sendSelectedLine(text, "link")} onSave={(text) => void saveSelectedLine(text)} />
        )}
        {dayCardVisible && day.arrival && user?.handle && <DayCard arrival={day.arrival} gameNew={day.gameNew} gameToday={day.gameToday}
          onLetter={() => { closeDayCard(); void openTodayLetter(); }}
          onGame={() => { closeDayCard(); openAccount("manual", "general", "game"); }}
          onClose={closeDayCard} />}
        {onboardingOpen && (
          <OnboardingFrame
            language={uiLanguage}
            signedIn={hasSignedInAccount}
            readingLanguages={readingLanguagesRef.current}
            firstBook={onboardingFirstBook}
            onAnswers={applyOnboardingAnswers}
            onDone={(answers) => finishOnboarding(answers)}
            onSignIn={(answers) => { if (hasSignedInAccount) { finishOnboarding(answers); return; } finishOnboarding(answers, { signIn: true }); openAccount("notice"); }}
          />
        )}
        {guestWelcomeVisible && <GuestWelcome onCreate={() => { setGuestWelcomeSeen(true); openAccount("notice"); }} onClose={() => setGuestWelcomeSeen(true)} />}

        {guestNoticeVisible && guestNoticeStep && (
          <GuestReminderCard kind={guestNoticeStep.kind} count={guestReadCount} onCreate={() => openAccount("notice")} onClose={() => setGuestNoticeStep(null)} />
        )}

        {searchPanel}
        {authorPanel}

        {commentOpen && currentStory && (
          <CommentsSheet
            key={currentStory.id}
            storyId={currentStory.id}
            authorHandle={currentStory.authorHandle}
            initialComments={currentComments}
            hasSignedInAccount={hasSignedInAccount}
            viewerHandle={user?.handle ?? null}
            isSupabaseReader={isSupabaseReader}
            coveredByAccount={authPanelOpen}
            restoreComposerFocus={commentComposerFocusRequested ? clearCommentComposerFocusRequest : undefined}
            onClose={() => {
              setCommentOpen(false);
              clearCommentComposerFocusRequest();
            }}
            onRequestAccount={() => openAccount("manual", "comment")}
            onSubmit={submitComment}
            onStatus={notify}
            canModerate={isAdminReader}
            onDeleted={(removed) => adjustCommentCount(currentStory, -removed)}
            viewerProfile={hasSignedInAccount ? user?.readerProfile ?? null : null}
            onProfileSaved={adoptReaderProfile}
            onOpenProfile={openReaderProfile}
          />
        )}

        {feedbackMilestone !== null && (
          <FeedbackSheet
            milestone={feedbackMilestone}
            sent={feedbackSent}
            boksRead={feedbackState.current.reads}
            visitorId={visitorId.current}
            onSent={() => setFeedbackSent(true)}
            onClose={closeFeedbackSheet}
          />
        )}

        {bokMenuOpen && currentStory && (
          <BokMenuSheet
            story={currentStory}
            onClose={() => setBokMenuOpen(false)}
            link={currentBokLink()}
            onCopyLink={(url) => copyBokLink(url)}
            onReport={reportCurrentBok}
            onShare={() => { setBokMenuOpen(false); setShareOpen(true); }}
            onSettings={() => { setBokMenuOpen(false); openAccount("manual", "general", "typography"); }}
            formatLabel={cinemaOffered ? (cinemaIsFinished || poemManifestUrl ? t("Listen and read", "Слушать и читать") : t("Preview audio (admin)", "Проверить аудио (администратор)")) : undefined}
            onOpenFormat={cinemaOffered ? () => { setBokMenuOpen(false); openReadingFormat(currentStory.id); } : undefined}
            length={currentLength}
            musicOn={musicOn}
            onToggleMusic={() => { if (musicOn) stopReadingMusic(); else startReadingMusic(); setMusicOn(!musicOn); }}
            onHide={isAdminReader ? () => { setBokMenuOpen(false); openHideBok(); } : undefined}
            onAuthor={() => openAuthor(currentStory.authorHandle, currentStory.authorName)}
          />
        )}

        {accountPanel}
        {dailyOverlays}
        {openIssuePanel}

        {isAdminReader && (
          <BokLifecycleDialog target={hideTarget} onClose={() => setHideTarget(null)} onDone={afterHideBok} />
        )}
        {readerFlash && (
          <div className="reader-flash" role="status" aria-live="polite">
            <span>{readerFlash}</span>
            <button type="button" onClick={() => setReaderFlash("")} aria-label={t("Dismiss", "Закрыть")}>
              <X className="size-4" />
            </button>
          </div>
        )}

        {shareOpen && currentStory && <ShareCard story={currentStory} artwork={getBokArtwork(currentStory)} onClose={() => setShareOpen(false)} onShared={() => recordReaderEvent("share", currentStory)} />}
        {formatLoading && currentStory && <div className="format-loading">
          {getBokArtwork(currentStory) && <img className="format-status__cover" src={getBokArtwork(currentStory)!} alt="" />}
          <header className="format-top"><button type="button" aria-label={t("Back", "Назад")} onClick={backFromFormatLoading}><ReaderBackIcon /></button><span className="format-top__title">{currentStory.title}</span><span /></header>
          <FormatStatus onReadText={() => readText()} />
        </div>}
        {/* Above everything. The cinema prototype is offered to admins only;
            finished pieces to everyone. Time in a format counts as reading
            the boks under it, and its events carry `metadata.format` so an
            analysis can tell listening from reading - see `formatUsed`. */}
        {cinemaOpen && currentStory && cinemaOffered && (
          <div style={{ display: "contents" }} inert={readerOverlayOpen}><CinemaMode
            story={currentStory}
            finale={finale}
            recording={recording}
            autoPlay
            musicBy={currentMusicBy}
            curtain={Boolean(currentSeriesPiece)}
            suspended={readerOverlayOpen}
            onPlaybackChange={onFormatPlayback}
            onComments={() => setCommentOpen(true)}
            onReadText={readText}
            onOpenAuthor={currentStory.authorHandle ? () => openAuthor(currentStory.authorHandle, currentStory.authorName) : undefined}
            onClose={() => leaveFormat(() => setCinemaOpen(false))}
          /></div>
        )}

        {poem && currentStory && (
          <div style={{ display: "contents" }} inert={readerOverlayOpen}><ImmersivePoem manifest={poem} finale={finale} recording={recording} autoPlay musicBy={currentMusicBy}
            curtain={Boolean(currentSeriesPiece)}
            coverArtwork={getBokArtwork(currentStory) ?? undefined}
            suspended={readerOverlayOpen}
            onPlaybackChange={onFormatPlayback} onComments={() => setCommentOpen(true)} onReadText={readText}
            onOpenAuthor={currentStory.authorHandle ? () => openAuthor(currentStory.authorHandle, currentStory.authorName) : undefined}
            onClose={() => leaveFormat(() => setPoem(null))} /></div>
        )}
      </section>
    </main>
  );
}

/**
 * Set by the page for authors' "See an example" (`author-landing.tsx`): which
 * author it opened, and when. Read once, by that author page's Back, within
 * half an hour - never by a page opened later some other way.
 */
function takeReturnToAuthorLanding(handle: string | null) {
  try {
    const raw = window.sessionStorage.getItem("boks-return-to-author-landing");
    window.sessionStorage.removeItem("boks-return-to-author-landing");
    if (!raw || !handle) return false;
    const mark = JSON.parse(raw) as { handle?: string; at?: number };
    return mark.handle === bareHandle(handle) && Date.now() - (mark.at ?? 0) < 30 * 60 * 1000;
  } catch {
    return false;
  }
}
