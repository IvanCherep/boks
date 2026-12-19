import { useRef, useState, useEffect, type SyntheticEvent } from "react";
import { tourMedia } from "@/lib/boks/onboarding/tour-media";
import { at } from "./voice-excerpts";

type Status = "waiting" | "playing" | "paused" | "error" | "ended";
const av1Film = tourMedia("passage-av1.mp4");
const h264Film = tourMedia("passage-h264.mp4");
const av1Type = 'video/mp4; codecs="av01.0.09M.10, mp4a.40.2"';

export function usePlayback() {
  const av1Failed = useRef(false);
  const current = useRef<HTMLMediaElement | null>(null);
  const [status, setStatus] = useState<Status>("paused");
  const [credit, setCredit] = useState(0);
  const [time, setTime] = useState(0);

  const generation = useRef(0);
  const filmPause = useRef<number | null>(null);

  useEffect(() => {
    function hide() {
      if (document.hidden) current.current?.pause();
    }
    function freeze() {
      current.current?.pause();
    }
    window.addEventListener("pagehide", freeze);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", freeze);
      document.removeEventListener("visibilitychange", hide);
      current.current?.pause();
    };
  }, []);
  function stop() {
    generation.current++;
    current.current?.pause();
    current.current = null;
    setStatus("paused");
  }
  function update(el: HTMLMediaElement) {
    if (el !== current.current) return;
    // WebKit can report the first frame again just after an early pause.
    // The film has no user scrubber. Preserve the pause through a full reading.
    if (el.dataset.film && el.paused && filmPause.current !== null && !el.ended) {
      if (!el.seeking && el.currentTime === 0 && filmPause.current > 0) {
        const saved = filmPause.current;
        filmPause.current = null;
        el.currentTime = saved;
      }
    }
    setTime(el.currentTime);
    if (el.dataset.film === "flight") setCredit(at(el.currentTime));
  }
  // Select one file inside the gesture, before assigning a URL to the video.
  function startFilm(el: HTMLVideoElement) {
    const supported = !av1Failed.current && el.canPlayType(av1Type) !== "";
    start(el, supported ? av1Film : h264Film);
  }
  function failed(el: HTMLMediaElement, unsupported = false) {
    if (el !== current.current) return;
    // Some devices advertise AV1 but cannot decode this 10-bit stream.
    // Retry only once. A denied play gesture or an abort is not a codec failure.
    if (el.getAttribute("src") === av1Film && !av1Failed.current &&
        (unsupported || (el.error && el.error.code !== MediaError.MEDIA_ERR_ABORTED))) {
      av1Failed.current = true;
      const position = el.currentTime;
      start(el, h264Film);
      if (position > 0) el.currentTime = position;
      return;
    }
    setStatus("error");
  }
  // Every play starts in the original user gesture. Stale events from the
  // other element must not pause the visible one or finish its scene.
  function start(el: HTMLMediaElement, source?: string, stayPaused = false) {
    stop();
    const id = generation.current;
    current.current = el;
    if (el.dataset.film && source !== undefined) filmPause.current = null;
    if (source !== undefined) {
      if (el.getAttribute("src") !== source) {
        el.src = source;
        el.load();
      } else if (!el.error && el.currentTime !== 0) el.currentTime = 0;
    }
    if (el.error) el.load();
    update(el);
    if (stayPaused) return;
    if (el.dataset.film) filmPause.current = null;
    setStatus("waiting");
    el.play().catch((error) => {
      if (id === generation.current && error?.name !== "AbortError")
        failed(el, error?.name === "NotSupportedError");
    });
  }
  function toggle() {
    const el = current.current;
    if (!el) return;
    if (el.paused || el.error) start(el);
    else {
      if (el.dataset.film) filmPause.current = el.currentTime;
      el.pause();
      setStatus("paused");
    }
  }
  function handlers(end?: () => void) {
    type Event = SyntheticEvent<HTMLMediaElement>;
    function sync(e: Event) {
      update(e.currentTarget);
    }
    return {
      onLoadedMetadata: sync,
      onTimeUpdate: sync,
      onSeeked: sync,
      onWaiting: ({ currentTarget: el }: Event) => {
        if (el === current.current && !el.paused) setStatus("waiting");
      },
      onPlaying: ({ currentTarget: el }: Event) => {
        if (el === current.current && !el.paused) setStatus("playing");
      },
      onPause: ({ currentTarget: el }: Event) => {
        if (el === current.current && el.paused && !el.error && !el.ended) setStatus("paused");
      },
      onError: ({ currentTarget: el }: Event) => {
        if (el.error) failed(el);
      },
      onEnded: ({ currentTarget: el }: Event) => {
        if (el === current.current && el.ended) {
          update(el);
          setStatus("ended");
          end?.();
        }
      },
    };
  }
  return { status, credit, time, stop, startFilm, handlers, toggle };
}
