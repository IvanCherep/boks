import { useEffect, useRef, useState } from "react";

const theme = "/voices/prelude.mp3";
// Leave encoded padding outside the loop so the eight bars meet on the beat.
const pickup = 0.3;
const bars = 28.235;

export function useCoverMusic(cover: boolean) {
  const [playing, setPlaying] = useState(false);
  const [available, setAvailable] = useState(false);
  const preference = useRef<boolean | null>(null);
  const control = useRef<{ toggle: () => void; leave: (quiet: boolean) => void } | null>(null);

  useEffect(() => {
    if (!cover) return;
    if (typeof AudioContext === "undefined") return;
    let context: AudioContext;
    try {
      context = new AudioContext();
    } catch {
      return;
    }
    const abort = new AbortController();
    const volume = context.createGain();
    volume.gain.value = 0;
    volume.connect(context.destination);
    let loop: AudioBufferSourceNode | undefined;
    let closed = false;
    let audible = false;
    let exitTime = 0;

    function ramp(to: number, seconds: number) {
      const now = context.currentTime;
      const value = volume.gain.value;
      volume.gain.cancelScheduledValues(now);
      volume.gain.setValueAtTime(value, now);
      volume.gain.linearRampToValueAtTime(to, now + seconds);
    }

    function update() {
      if (closed) return;
      const running = context.state === "running";
      const on = running && !!loop && !document.hidden && preference.current !== false;
      if (audible === on) return;
      audible = on;
      setPlaying(on);
      ramp(on ? 1 : 0, on ? 0.95 : 0.12);
    }

    function hide() {
      if (closed) return;
      volume.gain.cancelScheduledValues(context.currentTime);
      volume.gain.value = 0;
      audible = false;
      setPlaying(false);
      if (context.state === "running") void context.suspend().catch(() => {});
    }
    function visibility() {
      if (document.hidden) hide();
      else if (preference.current !== false) {
        void context.resume().then(update).catch(update);
      }
    }
    control.current = {
      toggle() {
        preference.current = !audible;
        if (!audible) void context.resume().then(update).catch(update);
        update();
      },
      leave(quiet) {
        if (quiet) preference.current = false;
        exitTime = quiet ? 0 : 1.04;
      },
    };
    context.addEventListener("statechange", update);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", visibility);
    // A suspended context stays silent until the reader taps the music button.
    // Decoding never gates the start of the film or a silent visit.
    fetch(theme, { signal: abort.signal })
      .then((r) => {
        if (!r.ok) throw new Error("Cover audio unavailable");
        return r.arrayBuffer();
      })
      .then((bytes) => context.decodeAudioData(bytes))
      .then((buffer) => {
        if (closed) return;
        loop = context.createBufferSource();
        loop.buffer = buffer;
        loop.loop = true;
        loop.loopStart = pickup;
        loop.loopEnd = pickup + bars;
        loop.connect(volume);
        loop.start(0, pickup);
        setAvailable(true);
        update();
      })
      .catch(() => {
        if (!closed) setAvailable(false);
      });

    return () => {
      closed = true;
      control.current = null;
      abort.abort();
      context.removeEventListener("statechange", update);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", visibility);
      setPlaying(false);
      const dispose = () => void context.close().catch(() => {});
      if (loop && audible && exitTime > 0) {
        ramp(0, exitTime);
        loop.stop(context.currentTime + exitTime);
        window.setTimeout(dispose, exitTime * 1000 + 80);
      } else dispose();
    };
  }, [cover]);

  return {
    available,
    playing,
    toggle: () => control.current?.toggle(),
    leave: (quiet: boolean) => control.current?.leave(quiet),
  };
}
