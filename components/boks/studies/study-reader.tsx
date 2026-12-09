"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type TouchEvent, type WheelEvent } from "react";
import { ItalicText } from "@/components/boks/italic-text";
import { ArrowLeft, Search, X } from "lucide-react";
import type { Story } from "@/components/boks/client-types";
import { createReaderClock } from "@/components/boks/reader-clock";
import { inferReadOutcome } from "@/components/boks/reader-behavior";
import { formatReaderBody, type ReaderBlock } from "@/components/boks/reader-text";
import type { StudyWords } from "@/components/boks/studies/study-copy";
import { BokCard, BokCover } from "@/components/boks/studies/study-forms";
import { bokArtworkFocus, getBokArtwork } from "@/components/boks/reader/bok-artwork";
import { BoksLogo } from "@/components/boks/reader/boks-logo";
import { ReaderNextIcon } from "@/components/boks/reader/reader-icons";
import { getScrollBoundary, horizontalNavigationIntent, horizontalWheelIntent, readerKeyAction, verticalBoundaryIntent } from "@/components/boks/reader-navigation";
import type { SessionMeasurement, SessionRead } from "@/lib/boks/studies/session";

/**
 * Reading inside a study, measured the way the feed measures: foreground
 * time only, how far down the text, and whether there was anything to scroll.
 * The outcome uses the feed's own rule (`inferReadOutcome`), so "read" means
 * the same thing in a study as in the product.
 */

export type ReadingMeasure = { activeSeconds: number; progress: number; scrollable: boolean };

/**
 * A foreground clock and the furthest scroll position of one element.
 * `subject` names what is being read; a new one starts both again.
 */
export function useReadingMeasure(active: boolean, subject?: string) {
  const scroller = useRef<HTMLDivElement | null>(null);
  const clock = useRef(createReaderClock());
  const furthest = useRef(0);

  useEffect(() => {
    const current = clock.current;
    if (!active) {
      current.pause();
      return;
    }
    current.restart();
    furthest.current = 0;
    if (document.hidden) current.pause();
    const onVisibility = () => (document.hidden ? current.pause() : current.resume());
    const tick = window.setInterval(() => current.mark(), 2000);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      current.pause();
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, subject]);

  const onScroll = useCallback(() => {
    const element = scroller.current;
    if (!element) return;
    const reach = (element.scrollTop + element.clientHeight) / Math.max(1, element.scrollHeight);
    furthest.current = Math.max(furthest.current, Math.min(1, reach));
  }, []);

  const read = useCallback((): ReadingMeasure => {
    clock.current.mark();
    const element = scroller.current;
    const scrollable = element ? element.scrollHeight > element.clientHeight + 24 : false;
    return {
      activeSeconds: Math.round(clock.current.activeSeconds() * 10) / 10,
      progress: scrollable ? Math.round(furthest.current * 1000) / 1000 : 1,
      scrollable,
    };
  }, []);

  return { scroller, onScroll, read };
}

export function TextBody({ story, blocks, illustrated = false, words }: { story: Story; blocks?: ReaderBlock[]; illustrated?: boolean; words?: StudyWords }) {
  const shaped = useMemo(() => blocks ?? formatReaderBody(story.body, story.title), [blocks, story.body, story.title]);
  const artwork = illustrated ? getBokArtwork(story) : null;
  return (
    <div className="study-text" lang={story.language && story.language !== "und" ? story.language : undefined}>
      {artwork && <img className="study-text__art" src={artwork} alt="" style={{ objectPosition: bokArtworkFocus(story.id) }} />}
      {story.authorName && <p className="study-eyebrow">{story.authorName}</p>}
      {story.title && <h1>{story.title}</h1>}
      {illustrated && words && <p className="study-text__duration">{words.minutesShort(story.minutes)}</p>}
      {shaped.map((block, index) =>
        block.kind === "verse" ? (
          <p key={index} className="study-text__verse">
            {block.lines.map((line, at) => <span key={at}><ItalicText text={line} /><br /></span>)}
          </p>
        ) : (
          <p key={index}><ItalicText text={block.lines.join(" ")} /></p>
        )
      )}
    </div>
  );
}

/** One text to read to its end, then a button. Used by the protocols that hand out a text. */
export function StudyTextReader({ story, words, note, progressLabel, doneLabel, onDone, feed = false }: {
  story: Story;
  words: StudyWords;
  note?: ReactNode;
  progressLabel?: string;
  doneLabel?: string;
  /** A3 uses the ordinary illustrated cover and reading surface. */
  feed?: boolean;
  onDone: (measure: ReadingMeasure) => void;
}) {
  const [cover, setCover] = useState(feed);
  const { scroller, onScroll, read } = useReadingMeasure(!feed || !cover, story.id);
  const advance = () => onDone(cover && feed ? { activeSeconds: 0, progress: 0, scrollable: false } : read());
  const swipe = useFeedSwipe(advance);
  if (feed) return (
    <div className={`study-feed reader-v44 reader-phase--${cover ? "cover" : "text"}`} tabIndex={0} {...swipe}>
      <StudyFeedHeader progress={progressLabel} cover={cover} />
      {cover ? <BokCover story={story} words={words} opening onOpen={() => setCover(false)} onNext={advance} /> :
        <div className="study-feed__text" ref={scroller} onScroll={onScroll}><TextBody story={story} words={words} />
          <button type="button" className="study-button study-reader__done" onClick={advance}>{doneLabel ?? words.a3Next}<ReaderNextIcon size={20} /></button>
        </div>}
    </div>
  );
  return (
    <div className="study-reader" ref={scroller} onScroll={onScroll}>
      {progressLabel && <p className="study-eyebrow study-reader__progress">{progressLabel}</p>}
      {note && <p className="study-reader__note">{note}</p>}
      <TextBody story={story} />
      <button type="button" className="study-button study-reader__done" onClick={() => onDone(read())}>
        {doneLabel ?? words.finishReading}
      </button>
    </div>
  );
}

/** The same horizontal intent as the reader; vertical gestures remain text scrolling. */
function useFeedSwipe(next: () => void, previous?: () => void) {
  const origin = useRef<{ x: number; y: number; atTop: boolean; atBottom: boolean } | null>(null);
  const wheel = useRef({ x: 0, y: 0, at: 0, navigatedAt: 0 });
  const boundary = (root: HTMLElement) => {
    const text = root.querySelector<HTMLElement>(".study-feed__text");
    return text ? getScrollBoundary(text) : { atTop: true, atBottom: true };
  };
  const navigate = (direction: "next" | "previous" | null) => {
    if (direction === "next") next();
    else if (direction === "previous") previous?.();
  };
  const start = (target: EventTarget, root: HTMLElement, x: number, y: number) => {
    if ((target as HTMLElement).closest("button,a,input,textarea,select")) { origin.current = null; return; }
    origin.current = { x, y, ...boundary(root) };
  };
  const finish = (x: number, y: number) => {
    const at = origin.current;
    origin.current = null;
    if (!at || window.getSelection()?.toString()) return;
    const dx = x - at.x, dy = y - at.y;
    navigate(horizontalNavigationIntent(dx, dy) ?? verticalBoundaryIntent(dy, at, 150, 18));
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType !== "touch") start(event.target, event.currentTarget, event.clientX, event.clientY);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType !== "touch") finish(event.clientX, event.clientY);
    },
    onPointerCancel: (event: PointerEvent<HTMLElement>) => { if (event.pointerType !== "touch") origin.current = null; },
    onTouchStart: (event: TouchEvent<HTMLElement>) => {
      const touch = event.touches[0];
      start(event.target, event.currentTarget, touch.clientX, touch.clientY);
    },
    onTouchEnd: (event: TouchEvent<HTMLElement>) => {
      const touch = event.changedTouches[0];
      finish(touch.clientX, touch.clientY);
    },
    onTouchCancel: () => { origin.current = null; },
    onWheel: (event: WheelEvent<HTMLElement>) => {
      const now = performance.now();
      if (now - wheel.current.navigatedAt < 700) return;
      if (now - wheel.current.at > 520) { wheel.current.x = 0; wheel.current.y = 0; }
      wheel.current.x += event.deltaX; wheel.current.y += event.deltaY; wheel.current.at = now;
      const direction = horizontalWheelIntent(wheel.current.x, wheel.current.y);
      if (direction) { wheel.current.navigatedAt = now; navigate(direction); }
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if ((event.target as HTMLElement).closest("button,a,input,textarea,select")) return;
      const action = readerKeyAction(event.key, event.shiftKey, boundary(event.currentTarget));
      if (!action) return;
      event.preventDefault();
      if (action === "next" || action === "previous") navigate(action);
      else {
        const text = event.currentTarget.querySelector<HTMLElement>(".study-feed__text");
        text?.scrollBy({ top: (action === "scroll-down" ? 1 : -1) * text.clientHeight * .8, behavior: "smooth" });
      }
    },
  };
}

function StudyFeedHeader({ cover, progress, words, onClose }: { cover: boolean; progress?: string; words?: StudyWords; onClose?: () => void }) {
  return <header className="study-feed__header">
    <span className="study-feed__progress">{progress}</span>
    <BoksLogo seasonal={cover} />
    {onClose && words ? <button type="button" onClick={onClose} aria-label={words.endSession} title={words.endSession}><X size={21} /></button> : <span />}
  </header>;
}

function formatLeft(seconds: number) {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Below this much attention a text was passed over, and the survey does not ask about it. */
export const surveyMinimumSeconds = 5;

/**
 * Ten minutes in one interface, measured.
 *
 * The session clock is wall time, as a real break is; each text's own clock
 * is foreground time. Leaving a text - swiping on, going back to the cards or
 * the catalogue, the timer running out - closes its read.
 */
function useSession(kind: SessionMeasurement["interface"], set: SessionMeasurement["set"], minutes: number, offered: string[]) {
  const started = useRef(0);
  const reads = useRef<SessionRead[]>([]);
  const shown = useRef<string[]>([]);
  const counters = useRef({ searches: 0, filters: 0 });
  useEffect(() => {
    started.current = Date.now();
  }, []);
  const elapsed = () => (started.current ? (Date.now() - started.current) / 1000 : 0);
  const close = (story: Story, openedAt: number, measure: ReadingMeasure) => {
    if (measure.activeSeconds <= 0 && measure.progress <= 0) return;
    reads.current.push({
      bokId: story.id,
      openedAt: Math.round(openedAt),
      activeSeconds: measure.activeSeconds,
      progress: measure.progress,
      scrollable: measure.scrollable,
      outcome: inferReadOutcome(story, measure.activeSeconds, measure.progress, { scrollable: measure.scrollable }),
    });
  };
  const finish = (endedBy: SessionMeasurement["endedBy"]): SessionMeasurement => ({
    interface: kind,
    ...(set ? { set } : {}),
    minutes,
    offered,
    shown: [...shown.current],
    reads: reads.current,
    ...(kind === "catalogue" ? { searches: counters.current.searches, filters: counters.current.filters } : {}),
    endedBy,
    elapsedSeconds: Math.round(elapsed()),
  });
  const count = (what: "searches" | "filters") => {
    counters.current[what] += 1;
  };
  const show = (id: string) => { if (!shown.current.includes(id)) shown.current.push(id); };
  return { elapsed, close, finish, count, show };
}

function SessionTimer({ words, minutes, onExpire, onEnd, staticPreview = false, hidden = false }: {
  words: StudyWords;
  minutes: number;
  onExpire: () => void;
  onEnd: () => void;
  staticPreview?: boolean;
  hidden?: boolean;
}) {
  const [left, setLeft] = useState(minutes * 60);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  });
  useEffect(() => {
    if (staticPreview) return;
    const until = Date.now() + minutes * 60 * 1000;
    const handle = window.setInterval(() => {
      const remaining = (until - Date.now()) / 1000;
      setLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(handle);
        expire.current();
      }
    }, 500);
    return () => window.clearInterval(handle);
  }, [minutes, staticPreview]);
  if (hidden) return null;
  return (
    <div className="study-session__bar">
      <span role="timer" aria-live="off">{words.timeLeft(formatLeft(left))}</span>
      <button type="button" className="study-button study-button--outline" onClick={onEnd}>{words.endSession}</button>
    </div>
  );
}

/** The text currently open, with its own measure; reports on the way out. */
function OpenText({ story, words, measureRef, onBack, feed = false }: {
  story: Story;
  words: StudyWords;
  /** Lets the session read this text's measure when the timer ends it. */
  measureRef: { current: (() => ReadingMeasure) | null };
  onBack: (measure: ReadingMeasure) => void;
  feed?: boolean;
}) {
  const { scroller, onScroll, read } = useReadingMeasure(true);
  useEffect(() => {
    measureRef.current = read;
    return () => {
      measureRef.current = null;
    };
  }, [measureRef, read]);
  return (
    <div className={feed ? "study-feed__text" : "study-reader study-reader--session"} ref={scroller} onScroll={onScroll}>
      <button type="button" className="study-reader__back" onClick={() => onBack(read())}>
        <ArrowLeft aria-hidden="true" /> {words.back}
      </button>
      <TextBody story={story} />
    </div>
  );
}

type BrowseProps = {
  words: StudyWords;
  stories: Story[];
  minutes: number;
  set?: "a" | "b";
  /** Gallery only: keep the example timer at its start. Never set by a protocol. */
  staticPreview?: boolean;
  illustrated?: boolean;
  onFinish: (measurement: SessionMeasurement, opened: Story[]) => void;
};

/** Texts with enough attention to ask about, in the order they were first opened. */
function openedStories(measurement: SessionMeasurement, stories: Story[]) {
  const seen = new Set<string>();
  const byId = new Map(stories.map((story) => [story.id, story]));
  const result: Story[] = [];
  for (const read of measurement.reads) {
    if (seen.has(read.bokId) || read.activeSeconds < surveyMinimumSeconds) continue;
    seen.add(read.bokId);
    const story = byId.get(read.bokId);
    if (story) result.push(story);
  }
  return result;
}

/**
 * The feed: one bok a screen, in the order given, previous and next.
 *
 * `inline` shows the text itself on the screen (study a2's "text in the
 * feed"); `cards` shows a cover with a Read button that opens the text on its
 * own screen - the live product's mobile reader, and the shape rg2's feed arm
 * uses. The order is the slate's and is never changed here.
 */
export function FeedBrowser({ words, stories, minutes, set, mode, onFinish, staticPreview = false, illustrated = true }: BrowseProps & { mode: "inline" | "cards" | "feed" }) {
  const session = useSession(mode, set, minutes, stories.map((story) => story.id));
  const [index, setIndex] = useState(0);
  const [reading, setReading] = useState<{ story: Story; openedAt: number } | null>(null);
  // RG2 uses full texts too; only A2 cards open a separate reader.
  const inline = mode !== "cards";
  const story = stories[index];
  const shownAt = useRef(0);
  const { scroller: inlineScroller, onScroll: onInlineScroll, read: readInline } = useReadingMeasure(inline && !reading, story?.id);
  const openMeasure = useRef<(() => ReadingMeasure) | null>(null);
  const ended = useRef(false);

  useEffect(() => {
    shownAt.current = session.elapsed();
    if (story) session.show(story.id);
    inlineScroller.current?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, story?.id]);

  const leaveInline = () => {
    if (inline && story) session.close(story, shownAt.current, readInline());
  };
  const go = (step: 1 | -1) => {
    const next = index + step;
    if (next < 0) return;
    if (next >= stories.length) { end("participant"); return; }
    if (reading && openMeasure.current) session.close(reading.story, reading.openedAt, openMeasure.current());
    else leaveInline();
    setReading(null);
    setIndex(next);
  };
  const end = (endedBy: "timer" | "participant") => {
    if (ended.current) return;
    ended.current = true;
    if (reading && openMeasure.current) session.close(reading.story, reading.openedAt, openMeasure.current());
    else leaveInline();
    const measurement = session.finish(endedBy);
    onFinish(measurement, openedStories(measurement, stories));
  };
  const swipe = useFeedSwipe(() => go(1), () => go(-1));
  const cover = !inline && !reading;

  return (
    <div className={`study-feed reader-v44 reader-phase--${cover ? "cover" : "text"}`} tabIndex={0} {...swipe}>
      <SessionTimer words={words} minutes={minutes} staticPreview={staticPreview} hidden onExpire={() => end("timer")} onEnd={() => end("participant")} />
      <StudyFeedHeader cover={cover} words={words} onClose={() => end("participant")} />
      {reading ? <OpenText story={reading.story} words={words} feed measureRef={openMeasure} onBack={(measure) => {
        session.close(reading.story, reading.openedAt, measure);
        setReading(null);
      }} /> : story && (inline ? (
        <div className="study-feed__text" ref={inlineScroller} onScroll={onInlineScroll} key={story.id}>
          <TextBody story={story} illustrated={illustrated} words={words} />
          <button type="button" className="study-button study-reader__done" onClick={() => index + 1 < stories.length ? go(1) : end("participant")}>{words.a3Next}<ReaderNextIcon size={20} /></button>
        </div>
      ) : (
        <BokCover key={story.id} story={story} words={words} opening={mode === "cards"} onOpen={() => setReading({ story, openedAt: session.elapsed() })} onNext={() => index + 1 < stories.length ? go(1) : end("participant")} />
      ))}
    </div>
  );
}

/** Verse or prose, read from the text the way the reader lays it out. */
function isVerse(story: Story) {
  const blocks = formatReaderBody(story.body, story.title);
  const verse = blocks.filter((block) => block.kind === "verse").reduce((sum, block) => sum + block.lines.length, 0);
  const prose = blocks.filter((block) => block.kind === "prose").reduce((sum, block) => sum + block.lines.length, 0);
  return verse > prose;
}

/** rg2's control: the same texts as a catalogue with search and filters. */
export function CatalogueBrowser({ words, stories, minutes, onFinish }: BrowseProps) {
  const session = useSession("catalogue", undefined, minutes, stories.map((story) => story.id));
  const [query, setQuery] = useState("");
  const [shape, setShape] = useState<"all" | "verse" | "prose">("all");
  const [short, setShort] = useState(false);
  const [language, setLanguage] = useState("all");
  const [reading, setReading] = useState<{ story: Story; openedAt: number } | null>(null);
  const openMeasure = useRef<(() => ReadingMeasure) | null>(null);
  const ended = useRef(false);
  const verse = useMemo(() => new Map(stories.map((story) => [story.id, isVerse(story)])), [stories]);
  const languages = useMemo(
    () => [...new Set(stories.map((story) => story.language).filter((code): code is string => Boolean(code && code !== "und")))].sort(),
    [stories]
  );
  const searched = useRef("");

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    // Alphabetical: a catalogue's order is not a recommendation.
    return stories
      .filter((story) => !needle || `${story.title} ${story.authorName}`.toLowerCase().includes(needle))
      .filter((story) => shape === "all" || (shape === "verse") === verse.get(story.id))
      .filter((story) => !short || story.minutes <= 5)
      .filter((story) => language === "all" || story.language === language)
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [stories, query, shape, short, language, verse]);

  const end = (endedBy: "timer" | "participant") => {
    if (ended.current) return;
    ended.current = true;
    if (reading && openMeasure.current) session.close(reading.story, reading.openedAt, openMeasure.current());
    const measurement = session.finish(endedBy);
    onFinish(measurement, openedStories(measurement, stories));
  };
  const filter = (apply: () => void) => {
    session.count("filters");
    apply();
  };

  return (
    <div className="study-session">
      <SessionTimer words={words} minutes={minutes} onExpire={() => end("timer")} onEnd={() => end("participant")} />
      {reading ? (
        <OpenText story={reading.story} words={words} measureRef={openMeasure} onBack={(measure) => {
          session.close(reading.story, reading.openedAt, measure);
          setReading(null);
        }} />
      ) : (
        <div className="study-catalogue">
          <label className="study-search">
            <Search aria-hidden="true" />
            <input
              type="search"
              value={query}
              placeholder={words.search}
              onChange={(event) => setQuery(event.target.value)}
              onBlur={() => {
                if (query.trim() && query.trim() !== searched.current) {
                  searched.current = query.trim();
                  session.count("searches");
                }
              }}
            />
          </label>
          <div className="study-filters">
            {(["all", "verse", "prose"] as const).map((value) => (
              <button key={value} type="button" aria-pressed={shape === value} onClick={() => filter(() => setShape(value))}>
                {value === "all" ? words.filterAll : value === "verse" ? words.filterPoems : words.filterProse}
              </button>
            ))}
            <button type="button" aria-pressed={short} onClick={() => filter(() => setShort(!short))}>{words.filterShort}</button>
            {languages.length > 1 && (
              <select aria-label={words.filterLanguage} value={language} onChange={(event) => filter(() => setLanguage(event.target.value))}>
                <option value="all">{words.filterLanguage}</option>
                {languages.map((code) => <option key={code} value={code}>{code.toUpperCase()}</option>)}
              </select>
            )}
          </div>
          {shown.length === 0 && <p className="study-muted">{words.nothingFound}</p>}
          <div className="study-boks study-boks--catalogue">
            {shown.map((story) => (
              <BokCard key={story.id} story={story} words={words} onOpen={() => setReading({ story, openedAt: session.elapsed() })} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
