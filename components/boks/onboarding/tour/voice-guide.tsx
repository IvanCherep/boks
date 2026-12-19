import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Heart,
  Music,
  VolumeX,
  MessageCircle,
  UserRoundPlus,
} from "lucide-react";
import { anonymousReadLimits } from "@/components/boks/reader-behavior";
import type { UiLanguage } from "@/lib/i18n/ui-language";
import { Tickets, KidsPreview } from "./voice-coming";
import { Ribbon, Snow } from "./voice-art";
import { authors, nextPlace } from "./voice-authors";
import { guide } from "./voice-copy";
import { chapters, type Chapter } from "./voice-tour";

type Props = {
  language: UiLanguage;
  chapter: Chapter;
  signedIn: boolean;
  leaving: boolean;
  music: { playing: boolean; available: boolean; toggle: () => void };
  go: (chapter: Chapter) => void;
  film: (muted: boolean) => void;
  finish: (register: boolean) => void;
};

function SoundContours() {
  return (
    <svg className="wg-lines" viewBox="0 0 440 245" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: 25 }, (_, i) => (
        <path
          key={i}
          d={
            "M-32 " +
            (90 + 4 * i) +
            " C85 " +
            (326 - 10 * i) +
            " 270 " +
            (-133 + 14 * i) +
            " 465 " +
            (194 - 6 * i)
          }
        />
      ))}
    </svg>
  );
}

function LibraryArt({ mode }: { mode: number }) {
  const shape =
    mode === 2
      ? "M50 95C39 83 3 62 3 33C3 7 35 -2 50 22C65 -2 97 7 97 33C97 62 61 83 50 95Z"
      : "M50 7 C76 7 96 24 96 47 C96 71 74 87 50 87 Q40 87 33 84 L10 94 16 72 C9 66 4 57 4 47 C4 24 24 7 50 7Z";
  return (
    <svg className="wg-echo" viewBox="0 0 218 150" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => {
        const j = 8 - i;
        return (
          <g
            key={i}
            transform={
              "translate(" + (102 - j * 11) + " " + (8 + j * 4) + ") rotate(" + (10 - j * 4) + " 50 50)"
            }
          >
            <path d={shape} style={{ animationDelay: i * 0.055 + "s" }} />
            {mode === 1 &&
              i === 8 &&
              [32, 50, 68].map((x, k) => (
                <circle cx={x} cy="48" r="5" key={k} style={{ animationDelay: 0.66 + k * 0.1 + "s" }} />
              ))}
          </g>
        );
      })}
    </svg>
  );
}

export function VoiceGuide({ language, chapter, go, film, leaving, music, finish, signedIn }: Props) {
  const w = guide[language],
    step = chapters.indexOf(chapter);
  const [topic, setTopic] = useState(0);

  const people = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState(false);
  const [positions, setPositions] = useState(() => authors.map((_, i) => i));
  const author = positions.indexOf(0);
  const current = authors[author];
  useEffect(() => {
    if (chapter !== "community" || topic !== 0 || picked) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hover = window.matchMedia("(hover: hover)");
    const timer = window.setInterval(() => {
      const group = people.current;
      if (!group || document.hidden || reduce.matches || group.matches(":focus-within, :active")) return;
      if (hover.matches && group.querySelector(".wg-portrait:hover")) return;
      setPositions((slots) => slots.map((place) => nextPlace[place]));
    }, 3000);
    return () => window.clearInterval(timer);
  }, [chapter, topic, picked]);

  function selectAuthor(index: number) {
    setPicked(true);
    setPositions((slots) =>
      slots.map((slot) => (slot === 0 ? slots[index] : slot === slots[index] ? 0 : slot)),
    );
  }
  const end = chapter === "account";
  const topics = [w.following, w.talk, w.like];
  const activeTitle = [
    [w.follow, w.followEnd, w.followHint],
    [w.discussion, w.discussionEnd, w.discussHint],
    [w.liked, w.likedEnd, w.likedHint],
  ][topic];
  const labels = [w.label, w.actions, w.events, w.kids, w.account + " " + w.accountEnd];
  const advance = () => (end ? finish(!signedIn) : go(chapters[step + 1]));
  const preview = chapter === "events" || chapter === "kids";

  // The new colours come up over the ones just left. Over the section's own
  // near-black every change of scene began with a dark blink (2026-12-19).
  const surface = useRef<HTMLElement>(null);
  const left = useRef("");
  useLayoutEffect(() => {
    const section = surface.current;
    const palette = section?.querySelector(".wg-palette");
    if (!section || !palette) return;
    const colours = chapter === "feed" ? "" : getComputedStyle(palette).backgroundImage;
    section.style.backgroundImage = colours && left.current;
    left.current = colours;
  }, [chapter, topic]);
  return (
    <section className="wg" ref={surface} inert={leaving} data-chapter={chapter} data-topic={topic}>
      <div className="wg-palette" key={chapter + topic} aria-hidden="true" />
      {chapter === "feed" && <Snow />}
      <header className="wg-head">
        <Ribbon />
        {chapter === "feed" && music.available && (
          <button
            className="wg-music"
            aria-label={w.music}
            aria-pressed={music.playing}
            title={music.playing ? w.musicOff : w.musicOn}
            onClick={music.toggle}
          >
            <Music aria-hidden="true" />
            <span>{w.music}</span>
          </button>
        )}
        {preview && <span className="wg-soon">{w.soon}</span>}
        {!end && !preview && (
          <button className="wg-skip" onClick={() => finish(false)}>
            {w.skip}
            <ArrowUpRight />
          </button>
        )}
      </header>
      <div className="wg-body" key={chapter} aria-live="polite">
        {chapter === "feed" && (
          <div className="wg-type">
            <h1>
              {w.welcome} <span className="wg-wordmark">{w.brand}</span>
            </h1>
            <div className="wg-cover">
              <span>
                {w.works}
                <br />
                {w.reading} <em>{w.byAuthor}</em>
              </span>
              <span>
                {w.each}
                <br />
                <em>{w.art}</em>
              </span>
            </div>
          </div>
        )}
        {chapter === "community" && (
          <>
            <div key={topic} className="wg-type">
              <h1>
                {activeTitle[0]}
                <br />
                <em>{activeTitle[1]}</em>
              </h1>
              <p>{activeTitle[2]}</p>
            </div>
            <div className="wg-art wg-social">
              <div className="wg-example" key={topic}>
                {topic === 0 ? (
                  <div className="wg-people" ref={people} aria-live={picked ? "polite" : "off"}>
                    <div className="wg-orbit">
                      <SoundContours />
                      {authors.map((r, i) => (
                        <button
                          key={r.handle}
                          className="wg-portrait"
                          aria-label={r.name}
                          aria-pressed={author === i}
                          data-place={positions[i]}
                          onClick={() => selectAuthor(i)}
                        >
                          <img src={r.face} alt="" />
                        </button>
                      ))}
                    </div>
                    <div className="wg-poet">
                      <strong lang="ru">{current.name}</strong>
                    </div>
                  </div>
                ) : (
                  <div className="wg-feature">
                    <LibraryArt mode={topic} />
                  </div>
                )}
              </div>
              <div className="wg-topics" role="group" aria-label={w.actions}>
                {[UserRoundPlus, MessageCircle, Heart].map((Icon, i) => (
                  <button key={topics[i]} aria-pressed={topic === i} onClick={() => setTopic(i)}>
                    <Icon />
                    <span>{topics[i]}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {chapter === "events" && (
          <>
            <div className="wg-type">
              <h1>{w.events}</h1>
              <div className="wg-city">
                {w.eventsLine}
                <br />
                <em>{w.near}</em>
              </div>
            </div>
            <Tickets language={language} />
          </>
        )}
        {chapter === "kids" && <KidsPreview language={language} />}
        {end && (
          <>
            <div className="wg-type">
              <h1>
                {signedIn ? w.member : w.account}
                <br />
                <em>{signedIn ? w.memberEnd : w.accountEnd}</em>
              </h1>
              <p>{signedIn ? w.memberHint : w.accountHint(anonymousReadLimits.requiredSignup)}</p>
            </div>
            <div className="wg-art wg-reasons">
              {(
                [
                  [Heart, w.keep],
                  [UserRoundPlus, w.people],
                  [MessageCircle, w.conversation],
                ] as const
              ).map(([Icon, copy]) => (
                <div key={copy}>
                  <Icon />
                  {copy}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <footer className="wg-footer">
        {chapter === "feed" ? (
          <>
            <button className="wg-action wg-play" onClick={() => film(false)}>
              {w.start}
              <ArrowRight />
            </button>
            <button className="wg-quiet" onClick={() => film(true)}>
              <VolumeX />
              {w.quiet}
            </button>
          </>
        ) : (
          <>
            <div className="wg-buttons">
              <button className="wg-back" onClick={() => go(chapters[step - 1])} aria-label={w.back}>
                <ArrowLeft />
              </button>
              <button className="wg-action" onClick={advance}>
                {end ? (signedIn ? w.open : w.register) : chapter === "community" ? w.preview : w.next}
                <ArrowRight />
              </button>
            </div>
            {end && !signedIn ? (
              <button className="wg-guest" onClick={() => finish(false)}>
                {w.guest}
              </button>
            ) : (
              <nav className="wg-steps" aria-label={w.label}>
                {chapters.map((c, i) => (
                  <button
                    key={c}
                    aria-label={labels[i]}
                    aria-current={step === i ? "step" : undefined}
                    onClick={() => go(c)}
                  >
                    <span />
                  </button>
                ))}
              </nav>
            )}
          </>
        )}
      </footer>
    </section>
  );
}
