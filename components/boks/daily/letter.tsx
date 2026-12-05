"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "@/app/daily.css";
import { BoksLogo } from "@/components/boks/reader/boks-logo";
import { ReaderBackIcon } from "@/components/boks/reader/reader-icons";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { calendarDate } from "@/lib/boks/daily/game-day";
import { longDate, stampDate } from "@/lib/boks/daily/days";
import { anniversary, eventHeading, isRoundAnniversary, lifeYears, loadAlmanac, type AlmanacSide } from "@/lib/boks/daily/almanac";
import { Envelope, type EnvelopeState } from "./envelope";
import { Postmark } from "./postmark";
import { useEscape } from "./use-escape";
import { loadLetterNews, type DailyLetter, type LetterNews, type LetterNewsItem } from "./data";
import { dailyMessages } from "./messages";

/** "From @north", "From a boks reader" or "From the boks editors". */
export function letterSignature(letter: Pick<DailyLetter, "source" | "senderHandle">, words: typeof dailyMessages.en) {
  if (letter.source === "editorial") return words.fromEditors;
  return letter.senderHandle ? words.fromHandle(letter.senderHandle) : words.fromReader;
}

/** A longer line gets a smaller face, so it still fits the paper. */
export function passageSize(passage: string) {
  const length = passage.length;
  if (length <= 60) return "l";
  if (length <= 140) return "m";
  return "s";
}

/**
 * Where the daily letter is: `envelope` while it is sealed or opening,
 * `unfolding` once the paper is out and the page of the day opens fold by
 * fold, `read` at rest. A letter seen before starts at `read`.
 */
type Stage = "envelope" | "unfolding" | "read";

/**
 * A letter, full screen. The daily letter is a short page for the day: the
 * reader's line, the day's holiday, a poet of the day and news from followed
 * authors. Opened for the first time it arrives sealed, opens itself and
 * unfolds. A line sent by link (`note`) stays a single line on paper.
 */
export function LetterView({ letter, status, firstOpening, isToday, note, onOpenWork, onOpenBok, onOpenAuthor, onClose, onRetry }: {
  letter: DailyLetter | null;
  status: "opening" | "ready" | "error" | "empty";
  /** Play the opening: today's letter, opened just now. */
  firstOpening: boolean;
  isToday: boolean;
  /** In place of the date line: why this letter is here (a line sent by link). */
  note?: string;
  onOpenWork: (letter: DailyLetter) => void;
  /** A bok from the authors' news. */
  onOpenBok?: (bokId: string) => void;
  /** The poet of the day's page on boks. */
  onOpenAuthor?: (handle: string) => void;
  onClose: () => void;
  onRetry: () => void;
}) {
  const words = useMessages(dailyMessages);
  const language = useUiLanguage();
  const day = !note;
  const [envelope, setEnvelope] = useState<EnvelopeState>(firstOpening ? "sealed" : "open");
  const [stage, setStage] = useState<Stage>(firstOpening || !day ? "envelope" : "read");
  const closeRef = useRef<HTMLButtonElement>(null);
  const [almanac, setAlmanac] = useState<AlmanacSide | null>(null);
  const [news, setNews] = useState<LetterNews | null>(null);

  // Sealed while the letter is on its way; it opens itself once it has arrived.
  useEffect(() => {
    if (status !== "ready" || envelope !== "sealed") return;
    const timer = window.setTimeout(() => setEnvelope("opening"), 260);
    return () => window.clearTimeout(timer);
  }, [envelope, status]);
  useEffect(() => {
    if (envelope !== "opening") return;
    const timer = window.setTimeout(() => setEnvelope("open"), 1500);
    return () => window.clearTimeout(timer);
  }, [envelope]);
  // The daily letter: as soon as its top is out of the envelope, the page unfolds.
  useEffect(() => {
    if (!day || status !== "ready" || envelope !== "open" || stage !== "envelope") return;
    const timer = window.setTimeout(() => setStage("unfolding"), 150);
    return () => window.clearTimeout(timer);
  }, [day, envelope, stage, status]);
  useEffect(() => {
    if (stage !== "unfolding") return;
    const timer = window.setTimeout(() => setStage("read"), 2400);
    return () => window.clearTimeout(timer);
  }, [stage]);

  // The rest of the page, fetched while the envelope opens.
  const date = letter?.date ?? null;
  useEffect(() => {
    if (!day || !date) return;
    let active = true;
    void loadAlmanac(date, language).then((side) => { if (active) setAlmanac(side); }, () => undefined);
    void loadLetterNews(date).then((result) => { if (active) setNews(result); }, () => undefined);
    return () => { active = false; };
  }, [date, day, language]);

  useEscape(onClose);
  // Focus starts on the way out, once.
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  const ready = status === "ready" && letter;
  const shown = envelope === "open" || envelope === "opening";
  const sheet = day && ready && stage !== "envelope";
  return <div className={`daily-overlay daily-letter${sheet ? " daily-letter--sheet" : ""}`} role="dialog" aria-modal="true" aria-label={words.letter}
    onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()}
    onTouchStart={(event) => event.stopPropagation()} onTouchEnd={(event) => event.stopPropagation()}
    onWheel={(event) => event.stopPropagation()}>
    <header className="daily-overlay__bar">
      <button ref={closeRef} type="button" aria-label={words.close} onClick={onClose}><ReaderBackIcon size={22} /></button>
      <BoksLogo />
      <span />
    </header>
    {sheet
      ? <DayLetter letter={letter} almanac={almanac} news={news} isToday={isToday} unfolding={stage === "unfolding"}
        onOpenWork={onOpenWork} onOpenBok={onOpenBok} onOpenAuthor={onOpenAuthor} />
      : <div className="daily-letter__body">
        <span className={`daily-letter__from${ready && shown ? " is-shown" : ""}`}>{ready ? (day ? words.aLineArrived : letterSignature(letter, words)) : " "}</span>
        <Envelope state={ready ? envelope : "sealed"} className="daily-letter__envelope">
          {ready && day ? <div className="daily-paper daily-paper--day">
            {/* The top of the day's page, folded: the page itself unfolds from it. */}
            <p className="day-letter__eyebrow">{words.letterEyebrow}</p>
            <p className="day-letter__date">{longDate(letter.date, language)}</p>
            <Postmark caption={stampDate(letter.date)} />
          </div> : ready ? <div className="daily-paper">
            {letter.available && letter.passage ? <>
              <blockquote className={`daily-paper__line daily-paper__line--${passageSize(letter.passage)}`} lang="und" translate="no">{letter.passage}</blockquote>
              <i className="daily-paper__rule" aria-hidden="true" />
              <p className="daily-paper__source" translate="no">{[letter.authorName, letter.title].filter(Boolean).join(" · ")}</p>
            </> : <p className="daily-paper__gone">{words.unavailable}</p>}
          </div> : <div className="daily-paper" />}
        </Envelope>
        <div className="daily-letter__actions">
          {status === "opening" && <p className="daily-note" role="status">{words.opening}</p>}
          {status === "error" && <><p className="daily-note" role="alert">{words.letterFailed}</p><button type="button" className="daily-button" onClick={onRetry}>{words.tryAgain}</button></>}
          {status === "empty" && <p className="daily-note" role="status">{words.noLetter}</p>}
          {ready && !day && <div className={`daily-letter__done${shown ? " is-shown" : ""}`}>
            {letter.available && letter.bokId && <button type="button" className="daily-button" onClick={() => onOpenWork(letter)}>{words.openWork}</button>}
            <p className="daily-note">{note}</p>
          </div>}
        </div>
      </div>}
  </div>;
}

/** One fold of the page; they unfold one after another, in `index` order. */
function Fold({ index, className = "", children }: { index: number; className?: string; children: ReactNode }) {
  return <section className={`day-letter__fold ${className}`} style={{ "--fold": index } as CSSProperties}>{children}</section>;
}

/** The page of the day, on paper. */
function DayLetter({ letter, almanac, news, isToday, unfolding, onOpenWork, onOpenBok, onOpenAuthor }: {
  letter: DailyLetter;
  almanac: AlmanacSide | null;
  news: LetterNews | null;
  isToday: boolean;
  unfolding: boolean;
  onOpenWork: (letter: DailyLetter) => void;
  onOpenBok?: (bokId: string) => void;
  onOpenAuthor?: (handle: string) => void;
}) {
  const words = useMessages(dailyMessages);
  const language = useUiLanguage();
  const year = Number(letter.date.slice(0, 4));
  const poet = almanac?.poet ?? null;
  const holiday = almanac?.holiday ?? null;
  const poetAnniversary = poet ? anniversary(poet, year, language) : null;
  const showNews = news && (news.items.length > 0 || isToday);
  let fold = 0;
  return <div className="day-letter__scroll">
    <article className={`day-letter${unfolding ? " is-unfolding" : ""}`}>
      <Fold index={fold++} className="day-letter__head">
        <div>
          <p className="day-letter__eyebrow">{words.letterEyebrow}</p>
          <h1 className="day-letter__date">{longDate(letter.date, language)}</h1>
        </div>
        <Postmark caption={stampDate(letter.date)} />
      </Fold>

      <Fold index={fold++} className="day-letter__line">
        <p className="day-letter__kicker"><span>{words.lineOfTheDay}</span><span>{letterSignature(letter, words)}</span></p>
        {letter.available && letter.passage ? <>
          <blockquote className={`daily-paper__line daily-paper__line--${passageSize(letter.passage)}`} lang="und" translate="no">{letter.passage}</blockquote>
          <i className="daily-paper__rule" aria-hidden="true" />
          <p className="daily-paper__source" translate="no">{[letter.authorName, letter.title].filter(Boolean).join(" · ")}</p>
          {letter.bokId && <button type="button" className="day-letter__link" onClick={() => onOpenWork(letter)}>{words.openWork}<span aria-hidden="true"> →</span></button>}
        </> : <p className="daily-paper__gone">{words.unavailable}</p>}
      </Fold>

      {holiday && <Fold index={fold++} className="day-letter__holiday">
        <p className="day-letter__kicker"><span>{words.todayHoliday}</span></p>
        <h2 className="day-letter__title">{holiday.title}</h2>
        <p className="day-letter__note">{holiday.note}</p>
      </Fold>}

      {poet && <Fold index={fold++} className="day-letter__poet">
        <p className="day-letter__kicker"><span>{words.onThisDay}</span><span>{eventHeading(poet.event, language)}</span></p>
        <div className="day-letter__portrait-row">
          {poet.photo && <figure className="day-letter__portrait">
            <img src={poet.photo} alt="" width={240} height={300} loading="lazy" decoding="async" />
          </figure>}
          <div className="day-letter__who">
            <h2 className="day-letter__title" translate="no">{poet.name}</h2>
            <p className="day-letter__years">{lifeYears(poet, language)}</p>
            {poet.about && <p className="day-letter__about">{poet.about}</p>}
            {poetAnniversary && <p className={`day-letter__anniversary${isRoundAnniversary(year - poet.year) ? " is-round" : ""}`}>{poetAnniversary}</p>}
          </div>
        </div>
        {poet.handle && onOpenAuthor && <button type="button" className="day-letter__link" onClick={() => onOpenAuthor(poet.handle!)}>{words.poetPage}<span aria-hidden="true"> →</span></button>}
        {almanac && almanac.also.length > 0 && <p className="day-letter__also">
          <span>{words.alsoOnThisDay}</span> {almanac.also.map((other) => `${other.name} (${other.event === "birth" ? words.bornShort : words.diedShort} ${other.year})`).join(", ")}
        </p>}
        {poet.credit && <p className="day-letter__credit">{words.photoCredit(poet.credit)}</p>}
      </Fold>}

      {showNews && <Fold index={fold++} className="day-letter__news">
        <p className="day-letter__kicker"><span>{words.fromYourAuthors}</span></p>
        {news.items.length > 0
          ? <ul className="day-letter__news-list">
            {news.items.map((item) => <NewsRow key={item.bokId} item={item} onOpen={onOpenBok} />)}
          </ul>
          : <p className="day-letter__note">{news.follows ? words.authorsQuiet : words.followToGetNews}</p>}
      </Fold>}

      <Fold index={fold++} className="day-letter__end">
        <p className="day-letter__signoff">{isToday ? words.untilTomorrow : words.receivedOn(calendarDate(letter.date, language))}</p>
        <p className="day-letter__signature" aria-hidden="true">boks</p>
      </Fold>
    </article>
  </div>;
}

function NewsRow({ item, onOpen }: { item: LetterNewsItem; onOpen?: (bokId: string) => void }) {
  const words = useMessages(dailyMessages);
  const photo = item.authorHandle && item.photoVersion ? `/a/${item.authorHandle}/photo?v=${item.photoVersion}&s=s` : null;
  const initial = item.authorName.replace(/^@/, "").slice(0, 1).toUpperCase();
  return <li>
    <button type="button" className="day-letter__news-row" onClick={() => onOpen?.(item.bokId)} disabled={!onOpen}>
      <span className="day-letter__avatar" aria-hidden="true">{photo ? <img src={photo} alt="" width={44} height={44} loading="lazy" /> : initial}</span>
      <span className="day-letter__news-text">
        <strong translate="no">{item.authorName}</strong>
        <small>{item.format === "series" ? words.newSeries : words.newBok} <em translate="no">«{item.title}»</em></small>
      </span>
      <span className="day-letter__news-go" aria-hidden="true">→</span>
    </button>
  </li>;
}
