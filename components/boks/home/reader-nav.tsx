"use client";

import { useEffect, useState } from "react";
import type React from "react";
import { feedPath, homeSurfacePath } from "@/lib/boks/reader-address";
import { defineMessages } from "@/lib/i18n/messages";
import { useMessages } from "@/components/boks/ui-language";
import { ReaderBookIcon, ReaderHomeIcon, ReaderSearchIcon, ReaderSidebarIcon, ReaderUserIcon } from "@/components/boks/reader/reader-icons";
import { ThemeButton } from "@/components/boks/home/theme-button";

/**
 * The reader's four sections, the same everywhere: Лента, Поиск, Главная, Вы
 * (redesign v130, 2026-12-16; the order is the owner's).
 *
 * On a phone a bar at the bottom; from 1024 px a column on the left that the
 * reader can widen to show the names, remembered in this browser. Each item is
 * a real link to its address, so a new tab or a long press does the expected
 * thing; a plain click stays in the page and the reader switches the section.
 */
export type ReaderSection = "feed" | "search" | "home" | "you";

const navMessages = defineMessages({
  sections: "boks sections", feed: "Feed", search: "Search", home: "Home", you: "You",
  expand: "Expand menu", collapse: "Collapse menu", news: "something new for you", homeLink: "boks, home page",
}, { ru: {
  sections: "Разделы boks", feed: "Лента", search: "Поиск", home: "Главная", you: "Вы",
  expand: "Развернуть меню", collapse: "Свернуть меню", news: "для вас есть новое", homeLink: "boks, главная",
} });

const sidebarKey = "boks-sidebar-expanded";

/** The left column's state lives on <html>, so the page's own layout can follow it in CSS. */
function useSidebarExpanded(enabled: boolean) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let stored = false;
    try { stored = window.localStorage.getItem(sidebarKey) === "true"; } catch { /* storage is optional */ }
    const timer = window.setTimeout(() => setExpanded(stored), 0);
    return () => window.clearTimeout(timer);
  }, [enabled]);
  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.toggleAttribute("data-sidebar-open", expanded);
    return () => { root.removeAttribute("data-sidebar-open"); };
  }, [enabled, expanded]);
  function toggle() {
    setExpanded((value) => {
      const next = !value;
      try { window.localStorage.setItem(sidebarKey, String(next)); } catch { /* this tab only */ }
      return next;
    });
  }
  return [expanded, toggle] as const;
}

/** A plain click is the page's; a click meant for a new tab or window is the browser's. */
function inPage(event: React.MouseEvent<HTMLAnchorElement>, go: () => void) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  go();
}

export function ReaderNav({
  active,
  onFeed,
  onSearch,
  onHome,
  onYou,
  youHasNews = false,
  className = "",
  variant = "full",
  inert = false,
}: {
  active: ReaderSection | null;
  onFeed: () => void;
  onSearch: () => void;
  onHome: () => void;
  onYou: () => void;
  /** A dot on You: the reader profile waits to be filled in (ADR 0018). */
  youHasNews?: boolean;
  className?: string;
  /**
   * "bar": only the bar at the bottom, for a panel that covers the page on a
   * phone (You); from 1024 px it is not drawn, the page's own column stays.
   */
  variant?: "full" | "bar";
  /** Under an open panel: seen, not used (from 1024 px; a phone hides it). */
  inert?: boolean;
}) {
  const words = useMessages(navMessages);
  const full = variant === "full";
  const [expanded, toggle] = useSidebarExpanded(full);
  const items: { id: ReaderSection; href?: string; label: string; icon: React.ReactNode; go: () => void }[] = [
    { id: "feed", href: feedPath, label: words.feed, icon: <ReaderBookIcon size={22} />, go: onFeed },
    { id: "search", href: homeSurfacePath("search"), label: words.search, icon: <ReaderSearchIcon size={22} />, go: onSearch },
    { id: "home", href: homeSurfacePath("home"), label: words.home, icon: <ReaderHomeIcon size={22} />, go: onHome },
    { id: "you", label: words.you, icon: <ReaderUserIcon size={22} />, go: onYou },
  ];
  return (
    <div className={`bx-nav${full ? "" : " bx-nav--bar"} ${className}`} inert={inert || undefined}>
      {full && <a className="bx-nav__brand" href={homeSurfacePath("home")} aria-label={words.homeLink} onClick={(event) => inPage(event, onHome)}>
        <span className="bx-nav__monogram" aria-hidden="true">b<i>.</i></span>
        <span className="bx-nav__wordmark" aria-hidden="true">boks<i>.</i></span>
      </a>}
      <nav className="bx-nav__tabs" aria-label={words.sections}>
        {items.map((item) => {
          const inner = <>
            <span className="bx-nav__icon">
              {item.icon}
              {item.id === "you" && youHasNews && <span className="bx-nav__dot" aria-hidden="true" />}
            </span>
            <span className="bx-nav__label">{item.label}</span>
            {item.id === "you" && youHasNews && <span className="sr-only">: {words.news}</span>}
          </>;
          // You opens over the page: a panel, not an address of its own.
          return item.id === "you"
            ? <button key={item.id} type="button" className="bx-nav__tab" aria-current={active === item.id ? "page" : undefined} aria-haspopup="dialog" onClick={item.go}>{inner}</button>
            : <a key={item.id} href={item.href} className="bx-nav__tab" aria-current={active === item.id ? "page" : undefined} onClick={(event) => inPage(event, item.go)}>{inner}</a>;
        })}
      </nav>
      {full && <ThemeButton variant="nav" />}
      {full && <button type="button" className="bx-nav__toggle" aria-expanded={expanded} onClick={toggle} aria-label={expanded ? words.collapse : words.expand}>
        <span className="bx-nav__icon"><ReaderSidebarIcon size={22} /></span>
        <span className="bx-nav__label">{expanded ? words.collapse : words.expand}</span>
      </button>}
    </div>
  );
}
