"use client";
import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, ArrowLeft, ArrowRight, LoaderCircle, Pause, Play, RotateCcw } from "lucide-react";
import type { UiLanguage } from "@/lib/i18n/ui-language";
import { voices, guide } from "./voice-copy";
import { records, passageSeconds } from "./voice-excerpts";
import { useCoverMusic } from "./voice-prelude";
import { VoiceGuide } from "./voice-guide";
import { type Chapter, nextChapter, swipedChapter } from "./voice-tour";
import { usePlayback } from "./voice-player";
import { tourMedia } from "@/lib/boks/onboarding/tour-media";

type Scene = "guide" | "flight";

const startImage = tourMedia("start.jpg");

/** The authors' own lines for the silent film, kept out of this repository (`tour-media.ts`). */
function useLines() {
  const [lines, setLines] = useState<string[][]>([]);
  useEffect(() => {
    let live = true;
    fetch(tourMedia("tour.json"))
      .then((answer) => (answer.ok ? (answer.json() as Promise<{ lines?: string[][] }>) : null))
      .then((value) => { if (live && value?.lines) setLines(value.lines); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);
  return lines;
}

export function ReaderVoices({
  language,
  onFinish,
  signedIn = false,
}: {
  language: UiLanguage;
  signedIn?: boolean;
  onFinish: (register: boolean, completed: boolean) => void;
}) {
  const w = voices[language],
    copy = guide[language];
  const [muted, mute] = useState(false);
  const [scene, show] = useState<Scene>("guide");
  const [chapter, go] = useState<Chapter>("feed");
  const [entrance, setEntrance] = useState<"pending" | "revealed" | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const root = useRef<HTMLElement>(null),
    flight = useRef<HTMLVideoElement>(null);
  const p = usePlayback();
  const touring = scene === "guide",
    playingFilm = scene === "flight";
  const music = useCoverMusic(touring && chapter === "feed");
  const waiting = p.status === "waiting",
    error = p.status === "error",
    playing = p.status === "playing";
  const label = waiting
    ? w.loading
    : error
      ? w.retry
      : playing
        ? w.pause
        : p.status === "ended"
          ? w.again
          : w.play;
  const icon = waiting ? (
    <LoaderCircle className="bv-loading" />
  ) : error || p.status === "ended" ? (
    <RotateCcw />
  ) : playing ? (
    <Pause fill="currentColor" />
  ) : (
    <Play fill="currentColor" />
  );
  const index = playingFilm ? p.credit : 0;
  const work = records[index];
  const cueTime = p.time - work.start;
  const phrase = w.phrases[index];
  const line = useLines()[index]?.[p.time >= work.change ? 1 : 0];
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
  }, [scene, chapter]);

  // Wide crops start lower to keep the Snow Maiden in view. Track media time
  // so a pause preserves the exact framing.
  useEffect(() => {
    const video = flight.current;
    const landscape = video?.parentElement;
    if (!video || !landscape) return;
    if (touring) landscape.style.removeProperty("--snow-focus");
    if (!playingFilm || index !== 0) return;
    const wide = window.matchMedia("(min-aspect-ratio: 3/4) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    function follow() {
      if (!video || !landscape || !wide.matches) return;
      const t = Math.min(1, video.currentTime / 4.65);
      const y = 75 - 21 * t * t * (3 - 2 * t);
      landscape.style.setProperty("--snow-focus", y.toFixed(3) + "%");
      if (playing && t < 1) frame = requestAnimationFrame(follow);
    }
    function resize() {
      cancelAnimationFrame(frame);
      follow();
    }
    follow();
    wide.addEventListener("change", resize);
    return () => {
      cancelAnimationFrame(frame);
      wide.removeEventListener("change", resize);
    };
  }, [playingFilm, playing, index, touring]);

  // Keep the opening still in place until a decoded frame can replace it.
  // Playback itself must start synchronously with the gesture on iOS.
  useEffect(() => {
    const video = flight.current;
    if (!video || entrance !== "pending") return;
    const reveal = () => setEntrance("revealed");
    const frame = video.requestVideoFrameCallback?.((_, metadata) => {
      if (metadata.mediaTime < 1 || playing) reveal();
    });
    // Some WebKit versions suppress callbacks for transparent video.
    const fallback = playing ? window.setTimeout(reveal, 90) : undefined;
    return () => {
      if (frame !== undefined) video.cancelVideoFrameCallback(frame);
      window.clearTimeout(fallback);
    };
  }, [entrance, playing]);

  useEffect(() => {
    if (entrance !== "revealed") return;
    const done = window.setTimeout(() => setEntrance(null), 1350);
    return () => window.clearTimeout(done);
  }, [entrance]);

  function begin(quiet = false) {
    if (!flight.current) return;
    flight.current.parentElement?.style.removeProperty("--snow-focus");
    music.leave(quiet);
    flight.current.muted = quiet;
    mute(quiet);
    setEntrance("pending");
    show("flight");
    p.startFilm(flight.current);
  }
  function closeMedia() {
    setEntrance(null);
    p.stop();
    show("guide");
  }
  function navigate(to: Chapter) {
    if (chapter === "feed" && to === "community") begin(true);
    else go(to);
  }
  function afterFlight() {
    go("community");
    closeMedia();
  }
  function finish(register = false) {
    p.stop();
    onFinish(register && !signedIn, chapter === "account");
  }
  function back() {
    if (touring) finish();
    else closeMedia();
  }
  return (
    <main
      className="bv"
      data-scene={scene}
      data-index={index}
      data-entrance={entrance ?? undefined}
      tabIndex={-1}
      ref={root}
      aria-label={w.intro}
      lang={language}
      onTouchStart={(e) => {
        const finger = e.touches[0];
        touch.current = touring && e.touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null;
      }}
      onTouchCancel={() => {
        touch.current = null;
      }}
      onTouchEnd={(e) => {
        const start = touch.current;
        touch.current = null;
        if (!touring || !start || e.touches.length) return;
        const finger = e.changedTouches[0];
        const to = swipedChapter(
          chapter,
          finger.clientX - start.x,
          finger.clientY - start.y,
          e.currentTarget.clientWidth,
        );
        if (to !== chapter) navigate(to);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          back();
          return;
        }
        if (e.repeat) return;
        if (playingFilm && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
          e.preventDefault();
          if (e.key === "ArrowRight") go("community");
          closeMedia();
        } else if (touring && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
          e.preventDefault();
          navigate(nextChapter(chapter, e.key === "ArrowRight" ? 1 : -1));
        } else if (e.target === e.currentTarget && (e.key === " " || e.key === "Enter")) {
          e.preventDefault();
          if (!touring) p.toggle();
          else if (chapter === "feed") begin();
          else go(nextChapter(chapter, 1));
        }
      }}
    >
      <div className="bv-land" aria-hidden="true">
        <img className="bv-picture" src={index === 0 ? startImage : work.image} alt="" />
        <video
          ref={flight}
          data-film="flight"
          preload="none"
          playsInline
          disablePictureInPicture
          disableRemotePlayback
          className={playingFilm && entrance !== "pending" ? "bv-visible" : ""}
          muted={muted}
          poster={startImage}
          {...p.handlers(afterFlight)}
        />
      </div>
      <div className="bv-wash" aria-hidden="true" />
      <div className="bv-flight-wash" aria-hidden="true" />
      {(touring || entrance) && (
        <VoiceGuide
          leaving={!touring}
          chapter={chapter}
          go={go}
          language={language}
          signedIn={signedIn}
          music={music}
          film={begin}
          finish={finish}
        />
      )}
      {playingFilm && (
        <>
          <button className="bv-tap" tabIndex={-1} aria-hidden="true" aria-label={label} onClick={p.toggle}>
            {!playing && (
              <span className="bv-center" data-buffering={waiting}>
                {icon}
                {error && w.retry}
              </span>
            )}
          </button>
          {!muted && (
            <div
              className="bv-phrase"
              key={work.slug}
              data-show={cueTime >= [1.15, 0.32, 0.46][index] && cueTime < [8.1, 6.65, 5.94][index]}
              data-accent={cueTime >= [3.5, 1.48, 2.83][index]}
            >
              <div>
                <span>{phrase[0]}</span>
              </div>
              <div>
                <em>{phrase[1]}</em>
              </div>
            </div>
          )}
          <div className="bv-caption">
            {muted && line && (
              <div className="bv-line" lang="ru" key={line}>
                {line}
              </div>
            )}
            <div className="bv-credit" key={work.slug} lang="ru" aria-live="polite">
              <img className="bv-face" src={work.face} alt="" />
              <div>
                <h1>{work.title}</h1>
                <span>{work.name}</span>
              </div>
            </div>

            <div className="bv-actions">
              <button className="bv-control" onClick={p.toggle} aria-label={label}>
                {icon}
              </button>
              <button
                className="bv-sound"
                onClick={() => {
                  if (flight.current) flight.current.muted = !muted;
                  mute(!muted);
                }}
                aria-label={muted ? copy.unmute : copy.mute}
              >
                {muted ? <VolumeX /> : <Volume2 />}
              </button>
              <button className="bv-listen" onClick={afterFlight}>
                {copy.next}
                <ArrowRight />
              </button>
            </div>
          </div>
          <div className="bv-chapters" aria-hidden="true">
            {records.map((v, i) => {
              const end = records[i + 1]?.start ?? passageSeconds;
              return (
                <div key={v.slug} style={{ flex: end - v.start }}>
                  <i
                    style={{
                      transform:
                        "scaleX(" + Math.min(1, Math.max(0, (p.time - v.start) / (end - v.start))) + ")",
                    }}
                  />
                </div>
              );
            })}
          </div>
        </>
      )}
      {!touring && (
        <div className="bv-top">
          <button onClick={back}>
            <ArrowLeft />
            {w.back}
          </button>
          {muted && (
            <button onClick={() => finish()}>
              {w.enter}
              <ArrowRight />
            </button>
          )}
        </div>
      )}
    </main>
  );
}
