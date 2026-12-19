"use client";

import { useCallback, useEffect, useState } from "react";
import { Bookmark, ChevronRight } from "lucide-react";
import "@/app/daily.css";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { calendarDate } from "@/lib/boks/daily/game-day";
import { readableBoksError } from "@/lib/boks/errors";
import { bokArtworkFocus, getBokArtwork } from "@/components/boks/reader/bok-artwork";
import { coverVariant } from "@/lib/boks/cover-variant";
import { deleteSavedLine, loadMyDailyLetters, loadSavedLines, type DailyLetter, type SavedLine } from "./data";
import { dailyMessages } from "./messages";

const pageSize = 30;

/** The picture of the bok a line came from, when it has one. */
function lineArt(line: { bokId: string | null; title: string | null; authorName: string | null }) {
  const art = line.bokId ? getBokArtwork({ id: line.bokId, title: line.title ?? "", authorName: line.authorName ?? "" }) : null;
  return art ? { src: art, focus: bokArtworkFocus(line.bokId!) } : null;
}

/** The bok a line came from: its cover, title and author. */
function LineWork({ line }: { line: { bokId: string | null; title: string | null; authorName: string | null } }) {
  const art = lineArt(line);
  return <span className="daily-work">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {art && <img src={coverVariant(art.src, "s")} alt="" loading="lazy" decoding="async" style={{ objectPosition: art.focus }} />}
    <span><strong translate="no">{line.title}</strong>{line.authorName && <small translate="no">{line.authorName}</small>}</span>
  </span>;
}

/**
 * You → Settings → Received lines: every letter this account opened, newest
 * first. A letter opens again as it was; one whose work was taken down stays
 * in the list, marked unavailable, without its words.
 */
export function ReceivedLines({ todayWaiting, onOpenToday, onOpenLetter }: {
  todayWaiting: boolean;
  onOpenToday: () => void;
  onOpenLetter: (letter: DailyLetter) => void;
}) {
  const words = useMessages(dailyMessages);
  const language = useUiLanguage();
  const [letters, setLetters] = useState<DailyLetter[] | null>(null);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (before: string | null) => {
    setLoading(true);
    setFailed(false);
    try {
      const page = await loadMyDailyLetters(before, pageSize);
      setLetters((current) => before && current ? [...current, ...page] : page);
      setMore(page.length === pageSize);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(null), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return <div className="daily-lines">
    <h1 className="social-display">{words.receivedLines}</h1>
    {todayWaiting && <button type="button" className="daily-today-card" onClick={onOpenToday}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/you/letter.svg" alt="" width={92} height={78} />
      <span><strong>{words.aLineArrived}</strong><small>{words.todayLetterCard}</small></span>
      <ChevronRight aria-hidden="true" />
    </button>}
    {letters?.map((letter, index) => {
      const open = letter.available && Boolean(letter.passage);
      const from = letter.source === "editorial" ? words.fromEditors : letter.senderHandle ? `@${letter.senderHandle}` : words.fromReader;
      // The latest letter stands as a card over its bok's picture, as in the design; the earlier ones are a list.
      if (index === 0 && open) {
        const art = lineArt(letter);
        return <button key={letter.date} type="button" className="daily-letter-card" onClick={() => onOpenLetter(letter)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {art && <img src={art.src} alt="" decoding="async" style={{ objectPosition: art.focus }} />}
          <time dateTime={letter.date}>{calendarDate(letter.date, language)}</time>
          <blockquote lang="und" translate="no">{letter.passage}</blockquote>
          <cite translate="no">{letter.authorName}</cite>
          <span className="daily-letter-card__from"><span translate="no">{from}</span><ChevronRight aria-hidden="true" /></span>
        </button>;
      }
      return <button key={letter.date} type="button" className={`daily-line-row${letter.available ? "" : " is-unavailable"}`} onClick={() => onOpenLetter(letter)}>
        <span>
          <span className="daily-line-row__meta"><time dateTime={letter.date}>{calendarDate(letter.date, language)}</time><span translate="no">{from}</span></span>
          {open ? <span className="daily-line-row__text" lang="und" translate="no">{letter.passage}</span> : <span className="daily-line-row__gone">{words.unavailableLine}</span>}
          {open && <LineWork line={letter} />}
        </span>
        <ChevronRight aria-hidden="true" />
      </button>;
    })}
    {letters && !letters.length && !todayWaiting && <p className="daily-empty">{words.receivedEmpty}</p>}
    {failed && <p className="social-note" role="alert">{words.loadFailed} <button type="button" className="daily-link" onClick={() => void load(null)}>{words.tryAgain}</button></p>}
    {more && letters && <button type="button" className="daily-link daily-more" disabled={loading} onClick={() => void load(letters.at(-1)!.date)}>{words.showMore}</button>}
    {!letters && !failed && <p className="social-note" role="status">…</p>}
  </div>;
}

/** You → Settings → Saved lines: lines the reader kept, each opening its work there. */
export function SavedLines({ onOpenPassage, onStatus }: {
  onOpenPassage: (bokId: string, passage: string) => void;
  onStatus: (message: string) => void;
}) {
  const words = useMessages(dailyMessages);
  const language = useUiLanguage();
  const [items, setItems] = useState<SavedLine[] | null>(null);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  const load = useCallback(async (before: string | null) => {
    setLoading(true);
    setFailed(false);
    try {
      const page = await loadSavedLines(before, pageSize);
      setItems((current) => before && current ? [...current, ...page] : page);
      setMore(page.length === pageSize);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(null), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function remove(id: string) {
    setRemoving(id);
    try {
      await deleteSavedLine(id);
      setItems((current) => current?.filter((item) => item.id !== id) ?? null);
      onStatus(words.removed);
    } catch (error) {
      onStatus(readableBoksError(error, words.loadFailed));
    } finally {
      setRemoving(null);
    }
  }

  return <div className="daily-lines">
    <h1 className="social-display">{words.savedLines}</h1>
    {items?.map((item) => <div key={item.id} className={`daily-line-row daily-line-row--saved${item.available ? "" : " is-unavailable"}`}>
      <button type="button" disabled={!item.available || !item.bokId || !item.passage} onClick={() => item.bokId && item.passage && onOpenPassage(item.bokId, item.passage)}>
        {item.available && item.passage ? <span className="daily-line-row__text" lang="und" translate="no">{item.passage}</span> : <span className="daily-line-row__gone">{words.unavailableLine}</span>}
        {item.available && <LineWork line={item} />}
      </button>
      <button type="button" className="daily-line-row__remove" aria-label={words.remove} title={words.remove} disabled={removing === item.id} onClick={() => void remove(item.id)}><Bookmark aria-hidden="true" /></button>
    </div>)}
    {items && !items.length && <p className="daily-empty">{words.savedEmpty}</p>}
    {failed && <p className="social-note" role="alert">{words.loadFailed} <button type="button" className="daily-link" onClick={() => void load(null)}>{words.tryAgain}</button></p>}
    {more && items && <button type="button" className="daily-link daily-more" disabled={loading} onClick={() => void load(items.at(-1)!.savedAt)}>{words.showMore}</button>}
    {!items && !failed && <p className="social-note" role="status">…</p>}
  </div>;
}
