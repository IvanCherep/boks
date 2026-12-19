"use client";

import { useEffect, useId, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { ArrowUpRight, Bell, BookOpen, Check, ChevronLeft, ChevronRight, Gift, Globe, Info, LogOut, Mail, MessageCircle, Moon, PenLine, Shield, Trash2, UserRound, X } from "lucide-react";
import { NotificationSettings } from "./notifications/notification-settings";
import { notificationMessages } from "./notifications/messages";
import { ReaderTypeIcon as Type } from "./reader/reader-icons";
import type { BoksUserContext, MyReaderProfile, ReaderLibraryItem } from "./client-types";
import type { FollowedAuthor } from "./supabase-browser-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeSetting, useThemeLabel, useThemePreference } from "./theme-setting";
import { ReaderPreferenceControls } from "./reader-preference-controls";
import { useReaderPreferences } from "./reader-preferences";
import { ReaderNav } from "./home/reader-nav";
import { IntroductionIcon } from "./onboarding/introduction-icon";
import { supportedReadingLanguages } from "./reading-languages";
import { FeedbackForm } from "./feedback-form";
import { readFeedbackState } from "./feedback";
import { getBrowserId } from "./reader-behavior";
import { supportEmail, supportMailto } from "@/lib/boks/contact";
import { isValidBoksHandle, maxHandleLength, minHandleLength } from "@/lib/boks/contracts";
import { bareHandle } from "./reader/handles";
import { plural } from "@/lib/i18n/messages";
import { loadMyInvites } from "./author-spaces/data";
import { MyDaysPage } from "./daily/my-days";
import { useMessages } from "./ui-language";
import { dailyMessages } from "./daily/messages";
import { ReceivedLines, SavedLines } from "./daily/lines-pages";
import { AuthorGamePage } from "./daily/author-game";
import { loadMyDailyLetters, type DailyLetter } from "./daily/data";
import { authorPhotoPath } from "@/lib/boks/author/photo-path";
import { ReaderAvatar } from "./reader-profile/reader-avatar";
import { ReaderProfileEditor } from "./reader-profile/profile-editor";
import { ReaderQuests } from "./reader-profile/reader-quests";
import { readerProfilePath, readerSignature } from "./reader-profile/identity";
import { readerProfileMessages } from "./reader-profile/messages";
import { isReaderBackground, readerBackgroundSrc, rewardThumbSrc } from "./reader-profile/catalog";
import { loadMyReaderProfile } from "./reader-profile/data";
import { selectReaderLibraryItems } from "./reader-library";
import { getBokArtwork } from "./reader/bok-artwork";
import { coverVariant } from "@/lib/boks/cover-variant";
import { loadLiveSeries, type LiveSeriesSection } from "./series/live-series";

/** Where the line of the day and the game lead out of Settings; the reader owns them. */
export type DailyLinks = {
  openToday: () => void;
  openLetter: (letter: DailyLetter) => void;
  openPassage: (bokId: string, passage: string) => void;
  openGameBok: (bokId: string) => void;
  onGameAnswered: () => void;
  onStatus: (message: string) => void;
  /** The reader's day as the reader knows it (`useDailyAccount`): Settings asks nothing itself. */
  status: {
    today: string | null;
    total: number;
    letterWaiting: boolean;
    gameNew: boolean;
    /** This week, Monday first, and the days this account came (`get_daily_arrival`). */
    week?: readonly { date: string; visited: boolean }[];
  };
};

export type YouSection = "home" | "typography" | "languages" | "feedback" | "letters" | "saved" | "game" | "days" | "notifications";

/** Screens of their own, under «‹ Вы». */
type Page = "home" | "handle" | "following" | "delete" | "letters" | "saved" | "game" | "days" | "gifts";
/** Settings open in a dialog over the page: a sheet on a phone, a card on a computer. */
type Sheet = "typography" | "appearance" | "app-language" | "languages" | "notifications" | "account" | "feedback" | "feedback-sent" | "about";

const sheetSections: readonly YouSection[] = ["typography", "languages", "feedback", "notifications"];

/** The first line of a letter's passage, for the preview on the You page. */
function firstLine(passage: string | null) {
  return (passage ?? "").split("\n").map((line) => line.trim()).find(Boolean) ?? "";
}

/**
 * The You page (design kit v130, `#you`): the reader's profile, the library
 * (likes, saved lines, follows, history), every day (calendar, letters, the
 * game, gifts for quests), then settings and the rest. Presentation only: the
 * parent retains every account and language controller.
 */
export function YouSettings({ user, identityPending = false, activityLoaded = true, busy, handle, setHandle, languages, saveLanguages, saveHandle, follows, unfollowing, unfollow, deleteConfirmation, setDeleteConfirmation, deleteError, deleteAccount, signOut, onSignIn, onClose, onFeed, onSearch, onHome, onIntroduction, initialSection, daily, below, onOpenProfile, onReaderProfileSaved, library, onOpenActivity, onOpenBok, escapeRef }: {
  user: BoksUserContext | null;
  /** Not known yet whether there is an account: the card keeps its place and says nothing. */
  identityPending?: boolean;
  /** The likes and follows below are this reader's, not merely not read yet. */
  activityLoaded?: boolean;
  busy: boolean; handle: string; setHandle: (value: string) => void;
  languages: string[]; saveLanguages: (languages: string[]) => Promise<void>; saveHandle: () => Promise<void>;
  follows: FollowedAuthor[]; unfollowing: string | null; unfollow: (id: string) => Promise<void>;
  deleteConfirmation: string; setDeleteConfirmation: (value: string) => void; deleteError: string; deleteAccount: () => Promise<void>;
  signOut: () => Promise<void>; onSignIn: () => void; onClose: () => void;
  onFeed?: () => void; onSearch?: () => void; onHome?: () => void;
  /** The introduction to boks again (docs/onboarding.md). */
  onIntroduction?: () => void;
  initialSection?: YouSection;
  /** The line of the day and the game; absent where Settings opens outside the reader. */
  daily?: DailyLinks;
  /** In place of the library: a restricted account's notice. */
  below?: ReactNode;
  /** The reader's own page; without it, `/r/<handle>` opens it. */
  onOpenProfile?: (handle: string) => void;
  onReaderProfileSaved?: (profile: MyReaderProfile) => void;
  /** The account's latest boks (read, liked, commented): the library tiles draw from it. */
  library: readonly ReaderLibraryItem[];
  /** Likes, or the history of read boks and comments, on the activity screen. */
  onOpenActivity: (view: "liked" | "read") => void;
  /** A bok from a followed author's row: the page closes and the bok opens. */
  onOpenBok: (storyId: string) => void;
  /** Escape asks here first: an open dialog closes, a screen goes back to You. */
  escapeRef?: MutableRefObject<(() => boolean) | null>;
}) {
  const dailyWords = useMessages(dailyMessages);
  const notificationWords = useMessages(notificationMessages);
  const profileWords = useMessages(readerProfileMessages);
  const { preferences, t } = useReaderPreferences();
  const themePreference = useThemePreference();
  const themeLabel = useThemeLabel();
  const [profileEditing, setProfileEditing] = useState(false);
  // Fresh quest progress each time You opens: the card and the dot tell the truth.
  const youUserId = user && !user.isAnonymous ? user.userId : null;
  useEffect(() => {
    if (!youUserId) return;
    let active = true;
    loadMyReaderProfile().then((fresh) => { if (active && fresh) onReaderProfileSaved?.(fresh); }, () => undefined);
    return () => { active = false; };
    // Once per account and opening; the callback changes identity on every render upstream.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youUserId]);
  const signedIn = Boolean(user && !user.isAnonymous);
  const letterWaiting = Boolean(daily?.status.letterWaiting);
  const gameNew = Boolean(daily?.status.gameNew);
  const days = daily?.status.today ? { date: daily.status.today, total: daily.status.total } : null;
  // A page the team prepared for this account: say so where the cabinet is reached.
  const [pagesWaiting, setPagesWaiting] = useState(0);
  useEffect(() => {
    if (!user || user.isAnonymous) return;
    let active = true;
    void loadMyInvites().then((offers) => active && setPagesWaiting(offers.length));
    return () => { active = false; };
  }, [user]);
  // The latest letter, for the preview; today's is not shown before it is opened.
  const [lastLetter, setLastLetter] = useState<DailyLetter | null>(null);
  // The shelf's authors and Series: the library tiles' pictures before the reader has their own.
  const [shelf, setShelf] = useState<readonly LiveSeriesSection[]>([]);
  useEffect(() => {
    let live = true;
    void loadLiveSeries().then((sections) => { if (live) setShelf(sections); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!youUserId || !daily) return;
    let active = true;
    void loadMyDailyLetters(null, 1).then((letters) => active && setLastLetter(letters[0] ?? null), () => undefined);
    return () => { active = false; };
    // Once per account and opening, like the profile above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youUserId]);

  const startsInSheet = initialSection && sheetSections.includes(initialSection);
  const [page, setPage] = useState<Page>(!initialSection || startsInSheet ? "home" : initialSection as Page);
  const [sheet, setSheet] = useState<Sheet | null>(startsInSheet ? initialSection as Sheet : null);
  const sheetTrigger = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const openSheet = (next: Sheet) => {
    if (!sheet) sheetTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSheet(next);
  };
  const closeSheet = () => {
    setSheet(null);
    const trigger = sheetTrigger.current;
    sheetTrigger.current = null;
    if (trigger?.isConnected) window.setTimeout(() => trigger.focus({ preventScroll: true }), 0);
  };
  /** From a dialog to a screen of its own: the dialog goes, the screen opens at its top. */
  const goTo = (next: Page) => { setSheet(null); sheetTrigger.current = null; setPage(next); };
  useEffect(() => {
    contentRef.current?.closest(".social-page")?.scrollTo({ top: 0 });
    if (page !== "home") contentRef.current?.querySelector<HTMLButtonElement>(".you-back")?.focus({ preventScroll: true });
  }, [page]);
  useEffect(() => {
    if (!escapeRef) return;
    escapeRef.current = () => {
      if (sheet) { closeSheet(); return true; }
      if (page !== "home") { setPage("home"); return true; }
      return false;
    };
    return () => { escapeRef.current = null; };
  });

  const followName = (author: FollowedAuthor) => (author.pageId ? author.authorName : author.name) || `@${author.authorHandle}`;
  const bokCount = (count: number) => t(`${count} ${count === 1 ? "bok" : "boks"}`, `${count} ${plural("ru", count, { one: "бок", few: "бока", many: "боков", other: "бока" })}`);
  const languageName = (language: string) => language === "ru" ? "Русский" : "English";
  // The reader's profile (ADR 0018): the page when it is filled in, an invitation while it is not.
  const readerProfile = user?.readerProfile ?? null;
  const readerComplete = Boolean(readerProfile?.complete);
  const openOwnPage = () => {
    if (!user?.handle) return;
    if (onOpenProfile) onOpenProfile(user.handle);
    else window.location.href = readerProfilePath(user.handle);
  };
  // An author has two cabinets, plainly named: the reader's (this page, comments,
  // likes, follows) and the author's (/author). Neither edits the other.
  const isAuthorAccount = Boolean(readerProfile?.isAuthor);
  const restricted = Boolean(user?.bannedAt);
  const openQuests = (readerProfile?.quests ?? []).filter((quest) => !quest.claimed);
  const giftsWaiting = readerProfile?.rewardsWaiting ?? 0;
  const gameOffered = preferences.locale === "ru";
  const nav = onFeed && onSearch && onHome;

  const pageReady = page === "home" || page === "following"
    || (page === "handle" || page === "delete") && Boolean(user)
    || page === "gifts" && Boolean(user && readerProfile)
    || page === "game" && Boolean(daily)
    || (page === "letters" || page === "saved") && Boolean(daily && signedIn)
    || page === "days" && Boolean(daily && signedIn && days);
  const back = <button type="button" className="you-back" onClick={() => setPage("home")}><ChevronLeft aria-hidden="true" />{t("You", "Вы")}</button>;
  /** A row that opens one of the settings dialogs. */
  const row = (icon: ReactNode, label: ReactNode, value: ReactNode, next: Sheet) => (
    <button type="button" className="you-row" aria-haspopup="dialog" onClick={() => openSheet(next)}>{icon}<span>{label}</span>{value && <small>{value}</small>}<ChevronRight aria-hidden="true" /></button>
  );
  const link = (icon: ReactNode, label: ReactNode, href: string, external = false) => (
    <a className="you-row" href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined}>{icon}<span>{label}</span>{external ? <ArrowUpRight aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}</a>
  );
  const badge = (text: string | null) => text && <span className="you-badge">{text}</span>;

  // ---------------------------------------------------------------- profile
  const backdrop = readerProfile && isReaderBackground(readerProfile.background) ? readerBackgroundSrc(readerProfile.background).wide : null;
  const hero = user && readerProfile && !restricted ? (
    <button type="button" className={`you-hero${backdrop ? " is-painted" : ""}`} onClick={readerComplete ? openOwnPage : () => setProfileEditing(true)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {backdrop && <img className="you-hero__scene" src={backdrop} alt="" />}
      <span className="you-hero__face"><ReaderAvatar size="large" look={{ handle: user.handle, displayName: readerComplete ? readerProfile.displayName : null, avatar: readerProfile.avatar, photoVersion: readerProfile.authorPhotoVersion }} /></span>
      <span className="you-hero__name">
        <strong translate="no">{readerComplete ? readerSignature({ handle: user.handle, displayName: readerProfile.displayName }) : readerProfile.isAuthor && readerProfile.authorName ? readerProfile.authorName : `@${user.handle}`}</strong>
        <small>{readerComplete ? t("My profile", "Мой профиль") : readerProfile.isAuthor ? profileWords.profileCardInviteAuthor : profileWords.profileCardInvite}</small>
      </span>
      <ChevronRight aria-hidden="true" />
    </button>
  ) : user ? (
    <div className="you-hero">
      <span className="you-hero__face you-hero__face--mark" aria-hidden="true">@</span>
      <span className="you-hero__name"><strong translate="no">@{user.handle}</strong><small translate="no">{user.email}</small></span>
    </div>
  ) : identityPending ? <div className="you-hero" role="status" aria-label={t("Checking account…", "Проверяем аккаунт…")} /> : (
    <div className="you-hero you-hero--guest">
      <span className="you-hero__name">
        <strong>{t("Your account", "Ваш аккаунт")}</strong>
        <small>{t("Sign in to keep your reading history, like boks and comment.", "Войдите, чтобы сохранять историю чтения, ставить лайки и общаться.")}</small>
      </span>
      <Button className="you-hero__action" onClick={onSignIn}>{t("Create an account or sign in", "Создать аккаунт или войти")}</Button>
    </div>
  );
  const authorPhoto = user?.handle && readerProfile?.authorPhotoVersion ? authorPhotoPath(user.handle, readerProfile.authorPhotoVersion, "s") : null;
  const authorCabinet = user && !restricted && isAuthorAccount && (
    <a className="you-author" href="/author">
      <span className="you-author__face" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {authorPhoto ? <img src={authorPhoto} alt="" width={48} height={48} /> : <PenLine />}
      </span>
      <span><strong>{profileWords.authorCabinet}{badge(pagesWaiting > 0 ? t("ready", "готово") : null)}</strong><small translate="no">{readerProfile?.authorName ?? `@${user.handle}`}</small></span>
      <ChevronRight aria-hidden="true" />
    </a>
  );

  // ---------------------------------------------------------------- library
  // As in the design: the reader's own follows and history; before there are any, the shelf's
  // authors and its newest Series, so a tile never stands as an empty colour block.
  const readCovers = selectReaderLibraryItems(library, "read")
    .map((item) => getBokArtwork({ id: item.storyId, title: item.title, authorName: item.authorName }))
    .filter((art): art is string => Boolean(art));
  const followedFaces = follows.filter((author) => author.photoVersion)
    .map((author) => authorPhotoPath(author.authorHandle, author.photoVersion, "s")).filter((src): src is string => Boolean(src));
  const historyCovers = (readCovers.length || !activityLoaded ? readCovers : shelf.flatMap((section) => section.pieces.map((piece) => piece.cover)).filter(Boolean)).slice(0, 3);
  const portraits = (followedFaces.length || !activityLoaded ? followedFaces : shelf.map((section) => section.photo).filter((src): src is string => Boolean(src))).slice(0, 3);
  const likedCount = selectReaderLibraryItems(library, "liked").length;
  const libraryTiles = signedIn && !restricted && (
    <section className="you-section" aria-labelledby="you-library-title">
      <h2 id="you-library-title">{t("Library", "Библиотека")}</h2>
      <div className="you-tiles">
        <button type="button" className="you-tile you-tile--likes" onClick={() => onOpenActivity("liked")}>
          <strong>{t("Liked", "Нравится")}</strong><span className="sr-only">: {bokCount(likedCount)}</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="you-tile__art" aria-hidden="true"><img src="/you/library-likes.svg" alt="" /></span>
        </button>
        <button type="button" className="you-tile you-tile--lines" onClick={() => setPage("saved")}>
          <strong>{t("Quotes", "Цитаты")}</strong>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="you-tile__art" aria-hidden="true"><img src="/you/library-lines.svg" alt="" /></span>
        </button>
        <button type="button" className="you-tile you-tile--follows" onClick={() => setPage("following")}>
          <strong>{t("Following", "Подписки")}</strong><span className="sr-only">: {follows.length}</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {portraits.length > 0 && <span className="you-tile__art" aria-hidden="true">{portraits.map((src) => <img key={src} src={src} alt="" />)}</span>}
        </button>
        <button type="button" className="you-tile you-tile--history" onClick={() => onOpenActivity("read")}>
          <strong>{t("History", "История")}</strong>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {historyCovers.length > 0 && <span className="you-tile__art" aria-hidden="true">{historyCovers.map((src) => <img key={src} src={coverVariant(src, "s")} alt="" />)}</span>}
        </button>
      </div>
    </section>
  );

  // -------------------------------------------------------------- every day
  const locale = preferences.locale === "ru" ? "ru-RU" : "en-GB";
  const week = daily?.status.week ?? [];
  const weekday = (date: string) => {
    const label = new Date(`${date}T12:00:00`).toLocaleDateString(locale, { weekday: "short" }).replace(".", "");
    return label.charAt(0).toUpperCase() + label.slice(1);
  };
  const letterLine = firstLine(lastLetter?.passage ?? null);
  const everyDay = daily && !restricted && (signedIn || gameOffered) && (
    <section className="you-section" aria-labelledby="you-daily-title">
      <h2 id="you-daily-title">{t("Every day", "Каждый день")}</h2>
      <div className="you-daily">
        {signedIn && days && <button type="button" className="you-week" onClick={() => setPage("days")}>
          <span className="you-daily__title">{t("Calendar", "Календарь")}<ChevronRight aria-hidden="true" /></span>
          {week.length > 0 && <span className="you-week__days">{week.map((day) => <span key={day.date}>
            <small>{weekday(day.date)}</small>
            <b className={day.visited ? "is-visited" : undefined} aria-current={day.date === days.date ? "date" : undefined}>{Number(day.date.slice(8, 10))}</b>
          </span>)}</span>}
        </button>}
        {signedIn && <button type="button" className="you-letter" onClick={() => setPage("letters")}>
          <span className="you-daily__title">{dailyWords.receivedLines}{badge(letterWaiting ? dailyWords.todayWaiting : null)}<ChevronRight aria-hidden="true" /></span>
          {!letterWaiting && letterLine ? <>
            <em translate="no">{letterLine}</em>
            {lastLetter?.authorName && <small translate="no">{lastLetter.authorName}</small>}
          </> : <small>{dailyWords.receivedDetail}</small>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="you-letter__envelope" src="/you/letter.svg" alt="" />
        </button>}
        {gameOffered && <button type="button" className="you-daily-row" onClick={() => setPage("game")}>
          <i className="you-daily-row__icon" aria-hidden="true">?</i>
          <span>{dailyWords.guessAuthor}{badge(gameNew ? dailyWords.newText : null)}</span>
          <ChevronRight aria-hidden="true" />
        </button>}
        {signedIn && readerProfile && readerProfile.quests.length > 0 && <button type="button" className="you-daily-row" onClick={() => setPage("gifts")}>
          <i className="you-daily-row__icon you-daily-row__icon--gift" aria-hidden="true"><Gift /></i>
          <span>{t("Gifts for quests", "Подарки за задания")}{badge(giftsWaiting ? t("ready", "готово") : null)}</span>
          {openQuests.length > 0 && <span className="you-daily-row__gifts" aria-hidden="true">{openQuests.slice(0, 4).map((quest) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={quest.id} src={rewardThumbSrc(quest.reward)} alt="" width={26} height={26} />
          ))}</span>}
          <ChevronRight aria-hidden="true" />
        </button>}
      </div>
    </section>
  );

  // ---------------------------------------------------------------- settings
  const settings = <section className="you-section" aria-labelledby="you-settings-title">
    <h2 id="you-settings-title">{t("Settings", "Настройки")}</h2>
    <div className="you-list">
      {row(<Type />, t("Reading comfort", "Удобство чтения"), null, "typography")}
      {row(<Moon />, t("Appearance", "Оформление"), themeLabel(themePreference), "appearance")}
      {row(<Globe />, t("App language", "Язык приложения"), languageName(preferences.locale), "app-language")}
      {row(<BookOpen />, t("Reading languages", "Языки чтения"), languages.map(languageName).join(", "), "languages")}
      {row(<Bell />, notificationWords.title, null, "notifications")}
      {user && row(<UserRound />, t("Account", "Аккаунт"), <span translate="no">@{user.handle}</span>, "account")}
    </div>
  </section>;
  const more = <section className="you-section" aria-labelledby="you-more-title">
    <h2 id="you-more-title">{t("More", "Ещё")}</h2>
    <div className="you-list">
      {row(<MessageCircle />, t("Feedback", "Обратная связь"), null, "feedback")}
      {row(<Info />, t("About boks", "О boks"), null, "about")}
      {onIntroduction && <button type="button" className="you-row" onClick={onIntroduction}><IntroductionIcon /><span>{t("Get to know boks", "Знакомство с boks")}</span><ChevronRight aria-hidden="true" /></button>}
      {user && !restricted && !isAuthorAccount && link(<PenLine />, <>{pagesWaiting > 0 ? t("Author's cabinet", "Кабинет автора") : t("Become an author", "Стать автором")}{badge(pagesWaiting > 0 ? t("A page is ready for you", "Для вас готова страница") : null)}</>, "/author")}
      {user?.role === "admin" && link(<Shield />, t("Admin", "Админка"), "/admin")}
    </div>
  </section>;

  // ------------------------------------------------------------------ sheets
  const sheetTitles: Record<Sheet, string> = {
    typography: t("Reading comfort", "Удобство чтения"), appearance: t("Appearance", "Оформление"),
    "app-language": t("App language", "Язык приложения"), languages: t("Reading languages", "Языки чтения"),
    notifications: notificationWords.title, account: t("Account", "Аккаунт"),
    feedback: t("Feedback", "Обратная связь"), "feedback-sent": t("Feedback sent", "Отзыв отправлен"), about: t("About boks", "О boks"),
  };
  const sheetBody = (current: Sheet) => {
    if (current === "typography" || current === "app-language") return <ReaderPreferenceControls page={current} />;
    if (current === "appearance") return <ThemeSetting />;
    if (current === "languages") return <>
      <p className="you-sheet__note">{t("Which languages should the feed show boks in? You can choose both.", "На каких языках показывать боки в ленте? Можно выбрать оба.")}</p>
      <div className="you-choices">{supportedReadingLanguages.map((language) => {
        const selected = languages.includes(language); const held = user?.languageCoverage?.[language];
        return <button key={language} type="button" role="checkbox" aria-checked={selected} disabled={busy || selected && languages.length === 1} onClick={() => void saveLanguages(selected ? languages.filter((value) => value !== language) : [...languages, language])}>
          <span translate="no">{languageName(language)}{held !== undefined && <small>{bokCount(held)}</small>}</span>
          <i aria-hidden="true">{selected && <Check />}</i>
        </button>;
      })}</div>
      {languages.every((language) => user?.languageCoverage?.[language] === 0) && <p className="you-sheet__note">{t("No available boks in these languages yet.", "На выбранных языках пока нет доступных боков.")}</p>}
      <p className="you-sheet__note">{t("Adding a language keeps your current bok. Removing one updates your feed.", "Добавление языка сохраняет текущий бок. Удаление обновляет ленту.")}</p>
      <Button className="you-sheet__done" onClick={closeSheet}>{t("Done", "Готово")}</Button>
    </>;
    if (current === "notifications") return signedIn && user ? <div className="you-notifications"><NotificationSettings email={user.email} /></div> : <>
      <p className="you-sheet__note">{notificationWords.signIn}</p>
      <Button className="you-sheet__done" onClick={() => { closeSheet(); onSignIn(); }}>{t("Create an account or sign in", "Создать аккаунт или войти")}</Button>
    </>;
    if (current === "account" && user) return <>
      <div className="you-account-identity">
        <span><strong translate="no">@{user.handle}</strong><small translate="no">{user.email}</small></span>
        <button type="button" onClick={() => goTo("handle")}>{t("Edit", "Изменить")}</button>
      </div>
      <div className="you-list">
        {readerProfile && !restricted && <button type="button" className="you-row" onClick={() => { closeSheet(); setProfileEditing(true); }}><PenLine /><span>{t("Edit profile", "Редактировать профиль")}</span><ChevronRight aria-hidden="true" /></button>}
        {readerComplete && !restricted && <button type="button" className="you-row" onClick={() => { closeSheet(); openOwnPage(); }}><UserRound /><span>{profileWords.profileCardTitle}</span><ChevronRight aria-hidden="true" /></button>}
        <button type="button" className="you-row" onClick={() => setSheet("notifications")}><Bell /><span>{notificationWords.title}</span><ChevronRight aria-hidden="true" /></button>
        <button type="button" className="you-row" disabled={busy} onClick={() => void signOut()}><LogOut /><span>{t("Sign out", "Выйти")}</span></button>
        {user.role !== "admin" && <button type="button" className="you-row you-row--danger" onClick={() => goTo("delete")}><Trash2 /><span>{t("Delete account", "Удалить аккаунт")}</span><ChevronRight aria-hidden="true" /></button>}
      </div>
    </>;
    if (current === "feedback") return <>
      <p className="you-sheet__note">{t("Tell us about a problem or suggest an improvement.", "Расскажите о проблеме или предложите улучшение.")}</p>
      <FeedbackForm presentation="letter" onSent={() => setSheet("feedback-sent")} surface="settings" boksRead={readFeedbackState().reads} visitorId={getBrowserId("boks-reader")} />
      <p className="you-sheet__note">{t("For a reply, write to", "Чтобы получить ответ, напишите на")} <a href={supportMailto}>{supportEmail}</a>.</p>
    </>;
    if (current === "feedback-sent") return <>
      <p className="you-sheet__note">{t("Thank you. Your feedback has been received.", "Спасибо. Ваш отзыв получен.")}</p>
      <Button className="you-sheet__done" onClick={closeSheet}>{t("Done", "Готово")}</Button>
    </>;
    if (current === "about") return <>
      <p className="you-sheet__note">{t("Poems and stories you can read in 15 minutes or less.", "Стихи и рассказы, которые можно прочитать целиком за 15 минут.")}</p>
      <div className="you-list">
        {link(<BookOpen />, t("Mission and story", "История и миссия"), "/about", true)}
        <button type="button" className="you-row" onClick={() => setSheet("feedback")}><MessageCircle /><span>{t("Feedback", "Обратная связь")}</span><ChevronRight aria-hidden="true" /></button>
        {link(<Shield />, t("Privacy", "Конфиденциальность"), "/privacy", true)}
        {link(<Info />, t("Terms", "Условия использования"), "/terms", true)}
        <a className="you-row" href={supportMailto}><Mail /><span translate="no">{supportEmail}</span><ChevronRight aria-hidden="true" /></a>
      </div>
      <details className="you-licenses"><summary>{t("Open-source licences", "Лицензии открытого ПО")}</summary><p>Source Serif 4 · SIL Open Font License 1.1</p><a href="/licenses/source-serif-4-OFL.txt" target="_blank" rel="noreferrer">{t("Read font licence", "Лицензия шрифта")}</a><p>React, Supabase, Radix, Lucide</p><a href="/licenses/third-party-notices.txt" target="_blank" rel="noreferrer">{t("All software notices", "Все лицензии ПО")}</a><p>{t("Public-domain literature transcribed by Wikisource volunteers.", "Общественное достояние, оцифрованное волонтёрами Wikisource.")}</p><a href="/terms#catalogue" target="_blank" rel="noreferrer">{t("Where the texts come from", "Источники текстов")}</a></details>
    </>;
    return null;
  };
  const wideSheet = sheet === "typography" || sheet === "notifications" || sheet === "feedback";

  return <div className={`you-settings-screen you-settings-screen--${page}`} ref={contentRef}>
    {profileEditing && user && <ReaderProfileEditor handle={user.handle} profile={readerProfile} mode={readerComplete ? "edit" : "invite"} onClose={() => setProfileEditing(false)} onSaved={(profile) => { setProfileEditing(false); onReaderProfileSaved?.(profile); }} />}
    <div className="you-screen" inert={sheet ? true : undefined}>
      {page === "home" && <div className="you-home">
        <h1 className="sr-only">{t("You", "Вы")}</h1>
        {!nav && <button type="button" className="you-back" onClick={onClose}><ChevronLeft aria-hidden="true" />{t("Back", "Назад")}</button>}
        {hero}
        {authorCabinet}
        {restricted ? <div className="you-section you-restriction">{below}</div> : libraryTiles}
        {everyDay}
        <div className="you-columns">{settings}{more}</div>
      </div>}

      {page === "handle" && user && <div className="you-subpage you-subpage--narrow">{back}<h1 className="you-title">{t("Your handle", "Ваше @имя")}</h1><p className="you-lead">{t("This is how you appear in comments, follows and your public profile.", "Так вы представлены в комментариях, подписках и публичном профиле.")}</p><label className="you-field">{t("Unique @handle", "Уникальное @имя")}<Input name="boks-nickname" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} minLength={minHandleLength} maxLength={maxHandleLength} value={handle} aria-invalid={handle.length > 0 && !isValidBoksHandle(handle)} onChange={(event) => setHandle(event.target.value)} /></label><p className="social-note">{t("English letters, numbers and underscores. Starts with a letter.", "Латинские буквы, цифры и подчёркивание. Начинается с буквы.")}</p><Button className="you-wide-button" disabled={busy || handle === user.handle || !isValidBoksHandle(handle)} onClick={() => void saveHandle()}>{t(`Save @${handle || "…"}`, `Сохранить @${handle || "…"}`)}</Button><Button className="you-wide-button" variant="outline" onClick={() => setPage("home")}>{t("Cancel", "Отмена")}</Button><p className="social-note">{t("Your published bylines stay as they were. A pen name belongs to a bok.", "Подписи опубликованных произведений не изменятся. Подпись относится к боку.")}</p></div>}

      {page === "following" && <div className="you-subpage">{back}<h1 className="you-title">{t("Following", "Подписки")}</h1>
        <div className="you-follows">{follows.map((author) => {
          // The author's Series from the shelf, as in the design; an author without them keeps the name and the count.
          const pieces = author.pageId ? [] : (shelf.find((section) => section.handle.toLowerCase() === author.authorHandle.replace(/^@/, "").toLowerCase())?.pieces ?? []).slice(0, 3);
          return <section className="you-follow" key={author.authorUserId} aria-label={followName(author)}>
            <div className="you-follow__author">
              {author.photoVersion
                // eslint-disable-next-line @next/next/no-img-element
                ? <img className="you-follow__face" src={authorPhotoPath(author.authorHandle, author.photoVersion, "s") ?? undefined} alt="" width={76} height={76} />
                : <span className="you-follow__face" aria-hidden="true">{followName(author).replace(/^@/, "")[0]?.toUpperCase()}</span>}
              <div className="you-follow__words">
                <a className="you-follow__name" href={`/?author=${encodeURIComponent(author.authorHandle)}`}><strong translate="no">{followName(author)}</strong><small>{author.pageId ? t("A boks editorial page", "Страница редакции boks") : author.published > 0 ? bokCount(author.published) : t("To the page", "На страницу")}<ChevronRight aria-hidden="true" /></small></a>
                <button type="button" className="you-follow__toggle" disabled={unfollowing === author.authorUserId} aria-label={t(`Unfollow ${followName(author)}`, `Отписаться: ${followName(author)}`)} onClick={() => void unfollow(author.authorUserId)}><Check aria-hidden="true" />{t("Following", "Вы подписаны")}</button>
              </div>
            </div>
            {pieces.length > 0 && <div className="you-follow__boks">{pieces.map((piece) => <div className="bx-work" key={piece.storyId}>
              <button type="button" className="bx-poster" onClick={() => onOpenBok(piece.storyId)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverVariant(piece.cover, "s")} alt="" loading="lazy" decoding="async" style={{ objectPosition: piece.coverFocus || undefined }} />
                <span className="bx-poster__credit"><span className="bx-poster__title" translate="no">{piece.title}</span></span>
              </button>
            </div>)}</div>}
          </section>;
        })}</div>
        {!follows.length && <div className="you-empty"><p>{t("Follow accounts from their profile or from a bok.", "Подпишитесь на аккаунт из его профиля или бока.")}</p>
          <a className="you-empty__go" href="/authors">{t("Authors", "Авторы")}<ChevronRight aria-hidden="true" /></a></div>}
      </div>}

      {page === "delete" && user && <div className="you-subpage you-subpage--narrow">{back}<span className="social-eyebrow">{t("This cannot be undone", "Это нельзя отменить")}</span><h1 className="you-title">{t("Delete account", "Удалить аккаунт")}</h1><p className="you-lead">{t("We’ll delete your email, profile, likes, comments, follows and reading history.", "Будут удалены email, профиль, лайки, комментарии, подписки и история чтения.")}</p><p className="you-deletion-note">{t("Published boks are hidden and no longer carry your name.", "Опубликованные боки будут скрыты и больше не будут связаны с вашим именем.")}</p><label className="you-field">{t(`Type @${user.handle} to confirm`, `Введите @${user.handle} для подтверждения`)}<Input value={deleteConfirmation} autoComplete="off" spellCheck={false} onChange={(event) => setDeleteConfirmation(event.target.value)} /></label>{deleteError && <p role="alert" className="you-danger-link">{deleteError}</p>}<Button className="you-wide-button" variant="destructive" onClick={() => void deleteAccount()} disabled={busy || bareHandle(deleteConfirmation.trim()).toLowerCase() !== (user.handle ?? "").toLowerCase()}>{t("Delete my account", "Удалить мой аккаунт")}</Button><Button className="you-wide-button" variant="outline" onClick={() => setPage("home")}>{t("Keep my account", "Сохранить аккаунт")}</Button></div>}

      {page === "letters" && daily && signedIn && <div className="you-subpage you-subpage--daily">{back}<ReceivedLines todayWaiting={letterWaiting} onOpenToday={daily.openToday} onOpenLetter={daily.openLetter} /></div>}
      {page === "saved" && daily && signedIn && <div className="you-subpage you-subpage--daily">{back}<SavedLines onOpenPassage={daily.openPassage} onStatus={daily.onStatus} /></div>}
      {page === "days" && daily && signedIn && days && <div className="you-subpage you-subpage--daily">{back}<MyDaysPage today={days.date} /></div>}
      {page === "game" && daily && <div className="you-subpage you-subpage--daily">{back}<AuthorGamePage signedIn={signedIn} onSignIn={onSignIn} onOpenWork={daily.openGameBok} onAnswered={daily.onGameAnswered} /></div>}
      {page === "gifts" && user && readerProfile && <div className="you-subpage">{back}
        <ReaderQuests profile={readerProfile} likedIds={selectReaderLibraryItems(library, "liked").map((item) => item.storyId)} onProfile={(profile) => onReaderProfileSaved?.(profile)} onEditProfile={() => setProfileEditing(true)} />
      </div>}
      {/* A screen whose data went away (signed out, no daily links): back to You rather than a blank page. */}
      {!pageReady && <div className="you-subpage">{back}</div>}
    </div>
    {nav && <ReaderNav variant="bar" className="you-tabs" active="you" inert={Boolean(sheet)} onFeed={onFeed} onSearch={onSearch} onHome={onHome} onYou={() => { setSheet(null); setPage("home"); contentRef.current?.closest(".social-page")?.scrollTo({ top: 0, behavior: "smooth" }); }} />}
    {sheet && <YouSheet title={sheetTitles[sheet]} wide={wideSheet} onClose={closeSheet}>{sheetBody(sheet)}</YouSheet>}
  </div>;
}

/** A dialog over the You page: from the bottom on a phone, in the middle on a computer. */
function YouSheet({ title, wide, onClose, children }: { title: string; wide: boolean; onClose: () => void; children: ReactNode }) {
  const { t } = useReaderPreferences();
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>(".you-sheet__close")?.focus({ preventScroll: true });
  }, [title]);
  return <div className="you-sheet-layer">
    <div className="you-sheet-backdrop" aria-hidden="true" onClick={onClose} />
    <div className={`you-sheet${wide ? " you-sheet--wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby={titleId} ref={panel}>
      <header><h2 id={titleId}>{title}</h2><button type="button" className="you-sheet__close" aria-label={t("Close", "Закрыть")} onClick={onClose}><X aria-hidden="true" /></button></header>
      <div className="you-sheet__body">{children}</div>
    </div>
  </div>;
}
