"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { defineMessages } from "@/lib/i18n/messages";
import { setUiLanguagePreference, useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { chooseTheme } from "@/components/boks/theme";
import { loadBoksUserContext, loadMyAuthorAccess, loadMyAuthorPage } from "@/components/boks/supabase-browser-data";
import { signOutBoksUser } from "@/lib/boks/supabase-client";
import { authorInitials } from "@/components/boks/author-rings";
import { setCabinetAuthor, useCabinetAuthor, context as cabinetAuthor, useEditorialChat } from "./cabinet-data";
import "@/app/author-office.css";
import "@/app/author-shell.css";

/**
 * The author cabinet's frame (Boks-Author-Desk 2026-12-16, `press/shell.js`):
 * a side column on a computer, a top bar and a bottom bar of four sections
 * with «Ещё» on a phone, the account at the foot. Every cabinet page sits in
 * it: /author (Боки, Страница, Визитка, Книги), /author/desk, /author/chat,
 * /author/billing.
 *
 * While it is on screen <html> carries `has-author`, which is what the
 * design's own rules (`app/author-office.css`) need; nothing outside the
 * cabinet is touched by them.
 */

export type CabinetSection = "workshop" | "library" | "manage" | "card" | "books" | "editorial" | "billing";

const words = defineMessages(
  {
    workshop: "Workshop", library: "Boks", manage: "Page", card: "Card", books: "Books",
    editorial: "Editorial chat", chat: "Chat", billing: "Documents", more: "More",
    author: "Author", cabinet: "Author cabinet", home: "Workshop", account: "Account",
    myPage: "Open my page", read: "Read boks", language: "Русский", dark: "Dark mode", light: "Light mode",
    signOut: "Sign out", close: "Close",
  },
  {
    ru: {
      workshop: "Мастерская", library: "Боки", manage: "Страница", card: "Визитка", books: "Книги",
      editorial: "Чат с редакцией", chat: "Чат", billing: "Документы", more: "Ещё",
      author: "Автор", cabinet: "Кабинет автора", home: "Мастерская", account: "Аккаунт",
      myPage: "Открыть мою страницу", read: "Читать boks", language: "English", dark: "Тёмная тема", light: "Светлая тема",
      signOut: "Выйти", close: "Закрыть",
    },
  },
);

const links: { id: CabinetSection; href: string; icon: ReactNode }[] = [
  { id: "workshop", href: "/author/desk", icon: <path d="M4 16 16 4l4 4L8 20l-5 1zM14 6l4 4" /> },
  { id: "library", href: "/author#library", icon: <path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14" /> },
  { id: "manage", href: "/author#my-page", icon: <><circle cx="12" cy="7" r="3" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></> },
  { id: "card", href: "/author#card", icon: <><rect x="2.5" y="4.5" width="19" height="15" rx="2.5" /><circle cx="8.25" cy="10" r="1.8" /><path d="M5.5 15.5a2.8 2.8 0 0 1 5.5 0M14 10h4.5M14 14h3" /></> },
  { id: "books", href: "/author#books", icon: <path d="M6 20V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v15l-6-4z" /> },
  { id: "editorial", href: "/author/chat", icon: <><path d="M21.5 11.5A9.5 9 0 0 1 7 19.3L2.4 21l1.4-5.1A9.5 9 0 1 1 21.5 11.5Z" /><path d="M7.8 11.5h.1m4.1 0h.1m4.1 0h.1" strokeWidth="2.3" /></> },
  { id: "billing", href: "/author/billing", icon: <path d="M5 4a2 2 0 0 1 2-2h7l5 5v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4ZM13 2v6h6M8.5 12h7m-7 4h5" /> },
];
/** On a phone four sections stay in the bottom bar; the rest are under «Ещё». */
const quick = new Set<CabinetSection>(["workshop", "library", "manage", "editorial"]);

const Svg = ({ children, strokeWidth }: { children: ReactNode; strokeWidth?: number }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={strokeWidth ?? 1.7} strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);

/** The wordmark, letter by letter from the brand file, so it takes the cabinet's red. */
const Mark = () => (
  <svg viewBox="0 0 860 386" aria-hidden="true">
    {["b", "o", "k", "s"].map((letter) => <use key={letter} href={`/author/boks-wordmark.svg#letter-${letter}`} />)}
  </svg>
);

/** A guest or a reader on a cabinet address: no cabinet frame, but the wordmark and the way back to reading. */
function Bare({ children }: { children: ReactNode }) {
  const t = useMessages(words);
  return <>
    <header className="au-bare">
      <a className="au-bare__mark" href="/" aria-label={t.read}><Mark /></a>
      <a className="au-bare__read" href="/">{t.read}</a>
    </header>
    {children}
  </>;
}

/** Where on /author the address points: the design's `page()` (author-page.js). */
function sectionOfHash(hash: string): CabinetSection {
  if (hash.startsWith("#my-page-kit/book/")) return "library";
  if (/^#book/.test(hash)) return "books";
  if (/^#card/.test(hash)) return "card";
  if (/^#(my-page|profile-)/.test(hash)) return "manage";
  return "library";
}

/** The design narrows the frame while a piece, a picture or a form fills the page. */
function focusedOf(section: CabinetSection, hash: string) {
  const work = section === "workshop" && (hash === "#add" || hash.startsWith("#w/"));
  return { work, focused: work || /^#(profile-(photo|preview)|book-edit|my-page-|stats\/|bok\/|card-(?!design))/.test(hash) };
}

type Slots = { mail: HTMLElement | null; table: HTMLElement | null };
const SlotContext = createContext<Slots>({ mail: null, table: null });
/** The Workshop's places in the frame: the envelope in the phone's top bar, the objects on the desk. */
export const useShellSlots = () => useContext(SlotContext);

/**
 * `section`: the page's own section; /author passes "hash" and the section
 * follows the address. `signedIn`: known by the page (the cabinet, which shows
 * the frame only to those it opens for); else the frame asks, and whoever has
 * no cabinet (a guest, a reader) sees the page without it.
 */
export function AuthorShell({ section, signedIn, requireAuthor, children }: {
  section: CabinetSection | "hash"; signedIn?: boolean;
  /** A page that means nothing without a cabinet sends the visitor to the cabinet's door (/author). */
  requireAuthor?: boolean;
  children: ReactNode;
}) {
  // null while unknown; the same rule as /author: published boks, an own page, or the team.
  const [author, setAuthor] = useState<boolean | null>(signedIn === undefined ? null : signedIn);
  useEffect(() => {
    if (signedIn !== undefined) return;
    let live = true;
    loadBoksUserContext()
      .then(async (user) => {
        if (!user || user.isAnonymous) return false;
        const access = await loadMyAuthorAccess();
        return access.admin || access.published > 0 || access.hasPage;
      })
      .then((value) => { if (live) setAuthor(value); })
      .catch(() => { if (live) setAuthor(false); });
    return () => { live = false; };
  }, [signedIn]);
  const bare = author === false;
  useEffect(() => {
    if (bare && requireAuthor) window.location.replace("/author");
  }, [bare, requireAuthor]);
  if (bare) return requireAuthor ? null : <Bare>{children}</Bare>;
  // While it is still being read the frame stands, but asks for nothing.
  return <Frame section={section} known={author === true}>{children}</Frame>;
}

function Frame({ section, known, children }: { section: CabinetSection | "hash"; known: boolean; children: ReactNode }) {
  const t = useMessages(words);
  const language = useUiLanguage();
  const [hash, setHash] = useState("");
  const [slots, setSlots] = useState<Slots>({ mail: null, table: null });
  const [extraOpen, setExtraOpen] = useState(false);
  // Which of the two account buttons opened the menu: the side column's or the phone's top bar.
  const [accountAt, setAccountAt] = useState<"side" | "phone" | null>(null);
  const accountOpen = accountAt !== null;

  const extraToggle = useRef<HTMLButtonElement>(null);
  const extraPanel = useRef<HTMLDivElement>(null);
  const chat = useEditorialChat();
  // Stable refs: a new function each render would hand React null, then the node, on every render.
  const tableRef = useCallback((node: HTMLDivElement | null) => setSlots((s) => (s.table === node ? s : { ...s, table: node })), []);
  const mailRef = useCallback((node: HTMLDivElement | null) => setSlots((s) => (s.mail === node ? s : { ...s, mail: node })), []);
  useCabinetAuthor();
  const me = cabinetAuthor().profile;

  // The design's rules apply while the frame is on screen, and only then.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add("has-author");
    return () => root.classList.remove("has-author");
  }, []);

  // The address decides the section on /author, and the frame's width everywhere.
  useEffect(() => {
    const sync = () => { setHash(window.location.hash); setExtraOpen(false); setAccountAt(null); };
    sync();
    for (const event of ["popstate", "hashchange", "author-view"]) window.addEventListener(event, sync);
    return () => { for (const event of ["popstate", "hashchange", "author-view"]) window.removeEventListener(event, sync); };
  }, []);

  // The name and photo at the foot, on pages without the cabinet's own read of them.
  useEffect(() => {
    if (!known || cabinetAuthor().profile.handle) return;
    let live = true;
    loadMyAuthorPage()
      .then((page) => { if (live && !cabinetAuthor().profile.handle) setCabinetAuthor({ handle: page.handle, name: page.name, photoVersion: page.photoVersion, photo: page.photo ?? null }); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [known]);

  const current: CabinetSection = section === "hash" ? sectionOfHash(hash) : section;
  const { work, focused } = focusedOf(current, hash);
  const unread = chat?.unread ?? 0;

  // A popup closes on a tap outside it, on Escape, and when the address changes.
  const close = useCallback((restore = false) => {
    setExtraOpen(false);
    setAccountAt(null);
    if (restore) extraToggle.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!extraOpen && !accountOpen) return;
    const outside = (event: Event) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (extraPanel.current?.contains(target) || (target as Element).closest?.(".au-account")) return;
      if ((target as Element).closest?.(".au-overflow,.pd-switch")) return;
      close();
    };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); close(true); } };
    document.addEventListener("pointerdown", outside, { capture: true });
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside, { capture: true });
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", key);
    };
  }, [extraOpen, accountOpen, close]);
  useEffect(() => {
    if (!extraOpen) return;
    const first = extraPanel.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? extraPanel.current?.querySelector<HTMLElement>("a,button");
    first?.focus({ preventScroll: true });
  }, [extraOpen]);

  // Arrow keys move through «Ещё», as in the design's cabinet-controls.
  function moveInPanel(event: React.KeyboardEvent<HTMLDivElement>) {
    const options = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("a,button"));
    const index = options.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (event.key === "ArrowDown") next = (index + 1) % options.length;
    else if (event.key === "ArrowUp") next = (index + options.length - 1) % options.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = options.length - 1;
    if (next < 0) return;
    event.preventDefault();
    options[next]?.focus({ preventScroll: true });
  }

  const label = (id: CabinetSection, short = false) => (short && id === "editorial" ? t.chat : t[id]);
  const nav = (items: typeof links, short = false) => items.map((link) => (
    <a key={link.id} href={link.href} data-section={link.id} aria-current={link.id === current ? "page" : undefined}>
      <Svg>{link.icon}</Svg>
      <span>{label(link.id, short)}</span>
      {link.id === "editorial" && unread > 0 && <b aria-label={String(unread)}>{unread}</b>}
    </a>
  ));

  const initials = authorInitials(me.name.startsWith("@") ? "" : me.name, me.handle).slice(0, 2) || "b";
  const account = (at: "side" | "phone") => (
    <button type="button" className="pd-switch" aria-haspopup="menu" aria-expanded={accountAt === at} aria-label={t.account}
      onClick={() => { setExtraOpen(false); setAccountAt((open) => (open === at ? null : at)); }}>
      <span className="pn-person">
        {/* eslint-disable-next-line @next/next/no-img-element -- the author's small photo, already sized by the server */}
        <span className="pn-avatar av-author">{me.image ? <img src={me.image} alt="" /> : initials}</span>
        <span>{me.name || t.cabinet}<small>{t.author}</small></span>
      </span>
      <Svg><path d="m7 10 5 5 5-5" /></Svg>
    </button>
  );

  // Under the account at the foot of the side column; under the top bar on a phone.
  const accountMenu = (at: "side" | "phone") => accountAt === at && (
    <div className="au-account" role="menu" onKeyDown={moveInPanel}>
      {me.handle && <a role="menuitem" href={`/@${me.handle}`}>{t.myPage}</a>}
      <a role="menuitem" href="/">{t.read}</a>
      <button role="menuitem" type="button" onClick={() => { setUiLanguagePreference(language === "ru" ? "en" : "ru"); close(); }}>{t.language}</button>
      <button role="menuitem" type="button" onClick={() => { chooseTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"); close(); }}>
        <span className="au-theme--to-dark">{t.dark}</span><span className="au-theme--to-light">{t.light}</span>
      </button>
      <button role="menuitem" type="button" onClick={() => { void signOutBoksUser().finally(() => window.location.replace("/author")); }}>{t.signOut}</button>
    </div>
  );

  return (
    <SlotContext.Provider value={slots}>
      <div className={`au-office${focused ? " au-focused" : ""}${work ? " au-interior" : ""}`}>
        <div className={`ow-layout ws-${current} is-author`}>
          <aside className="ow-side pn">
            <div className="ow-brandline"><a className="ow-brand" href="/author/desk" aria-label={t.cabinet}><Mark /></a></div>
            <div className="ws-role">{t.author}</div>
            <nav aria-label={t.cabinet}>{nav(links)}</nav>
            <div className="ow-foot">{account("side")}{accountMenu("side")}</div>
          </aside>
          <main className="ow-canvas">
            {current === "workshop" && <div className="writers-table" aria-hidden="true" ref={tableRef} />}
            <header className="ow-phone pn">
              <a href="/author/desk" className="ow-return" aria-label={t.home}><Mark /></a>
              {account("phone")}
              {current === "workshop" && <div id="workshop-mail" ref={mailRef} />}
              {accountMenu("phone")}
            </header>
            <div className="ow-paper"><div id="manuscript">{children}</div></div>
          </main>
          <nav className="ow-bottom pn" aria-label={t.cabinet}>
            {nav(links.filter((link) => quick.has(link.id)), true)}
            <button ref={extraToggle} type="button" className="au-overflow" aria-controls="au-extra" aria-expanded={extraOpen}
              onClick={() => { setAccountAt(null); setExtraOpen((open) => !open); }}
              onKeyDown={(event) => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setExtraOpen(true); } }}>
              <Svg strokeWidth={3.4}><path d="M5 12h.01M12 12h.01M19 12h.01" /></Svg>
              <span>{t.more}</span>
            </button>
            <div id="au-extra" className="au-extra" hidden={!extraOpen} ref={extraPanel} onKeyDown={moveInPanel}
              onClick={(event) => { if ((event.target as Element).closest("a,button")) close(); }}>
              {nav(links.filter((link) => !quick.has(link.id)))}
            </div>
          </nav>
        </div>
      </div>
    </SlotContext.Provider>
  );
}
