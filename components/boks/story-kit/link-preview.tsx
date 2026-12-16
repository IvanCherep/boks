"use client";

import { useEffect, useRef, useState } from "react";
import { defineMessages } from "@/lib/i18n/messages";
import { useMessages } from "@/components/boks/ui-language";

const messages = defineMessages({
  caption: "Link preview", moving: "Telegram", still: "Still image",
  pause: "Pause animation", play: "Play animation", retry: "Try again",
  loading: "Loading preview…", unavailable: "Could not load the link preview.",
  unpublished: "No public preview for this link yet.",
}, { ru: {
  caption: "Превью ссылки", moving: "Telegram", still: "Без анимации",
  pause: "Приостановить анимацию", play: "Воспроизвести анимацию", retry: "Повторить",
  loading: "Загружаем превью…", unavailable: "Не удалось загрузить превью ссылки.",
  unpublished: "У этой ссылки пока нет публичного превью.",
}});

type Preview = { site: string; title: string; description: string; image: string | null; video: string | null };
type Result = Preview | "loading" | "unavailable" | "unpublished";

/** Our own pictures are read from this copy of the site: the page may name another of our hosts (tryboks.com from go.tryboks.com), which the page's rules do not load. */
function ownMedia(address: string): string | null {
  if (!address) return null;
  if (typeof window === "undefined") return address;
  try {
    const url = new URL(address, window.location.origin);
    const ours = url.hostname === window.location.hostname || url.hostname === "tryboks.com" || url.hostname.endsWith(".tryboks.com");
    return ours ? url.pathname + url.search : url.toString();
  } catch {
    return null;
  }
}

/** What a messenger reads from a page of ours: its Open Graph tags. */
export function readPreview(html: string): Preview | null {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const meta = (name: string) =>
    doc.querySelector(`meta[property="${name}"]`)?.getAttribute("content") || doc.querySelector(`meta[name="${name}"]`)?.getAttribute("content") || "";
  const title = meta("og:title");
  if (!title) return null;
  return {
    site: meta("og:site_name") || "boks",
    title,
    description: meta("og:description"),
    image: ownMedia(meta("og:image")),
    video: ownMedia(meta("og:video") || meta("og:video:url")),
  };
}

/** The link as Telegram shows it: read from the page itself, as the messenger does. */
export function LinkPreview({ path }: { path: string }) {
  const w = useMessages(messages);
  const url = typeof window === "undefined" ? path : new URL(path, window.location.origin).toString();
  const [result, setResult] = useState<Result>("loading");
  const [attempt, retry] = useState(0);
  const [still, setStill] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setResult("loading");
      setImageError(false);
      setVideoError(false);
      setPlaying(false);
      try {
        const response = await fetch(path, { signal: controller.signal, headers: { Accept: "text/html" } });
        const data = response.ok ? readPreview(await response.text()) : null;
        if (!controller.signal.aborted) setResult(data ?? (response.status === 404 ? "unpublished" : "unavailable"));
      } catch {
        if (!controller.signal.aborted) setResult("unavailable");
      }
    }
    void load();
    return () => controller.abort();
  }, [path, attempt]);

  if (typeof result === "string") return (
    <div className="kit-url-state" role="status">
      {w[result]}
      {result === "unavailable" && <button type="button" onClick={() => retry(n => n + 1)}>{w.retry}</button>}
    </div>
  );

  const video = !videoError && result.video;
  const image = !imageError && result.image;
  const moving = video && (!still || !image);
  const failedMedia = !video && !image && Boolean(result.video || result.image);
  return (
    <div className="kit-url">
      <figure aria-label={w.caption}>
        <a href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, "")}</a>
        <div className="kit-url-body">
          <span>{result.site}</span>
          <strong>{result.title}</strong>
          {result.description && <p>{result.description}</p>}
          {moving ? (
            <div className="kit-url-video">
              <video ref={player} src={video || undefined} poster={image || undefined} muted playsInline loop
                autoPlay={!window.matchMedia("(prefers-reduced-motion: reduce)").matches}
                onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setVideoError(true)} />
              <button type="button" aria-label={playing ? w.pause : w.play}
                onClick={() => {
                  const el = player.current;
                  if (el?.paused) void el.play().catch(() => setPlaying(false));
                  else el?.pause();
                }}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d={playing ? "M5 4h3v12H5zm7 0h3v12h-3z" : "M5 3l12 7-12 7z"}/></svg>
              </button>
            </div>
          ) : image ? <img src={image} alt="" referrerPolicy="no-referrer" onError={() => setImageError(true)}/> : null}
        </div>
      </figure>
      {failedMedia && <div className="kit-url-choice" role="status">{w.unavailable}<button type="button" onClick={() => retry(n => n + 1)}>{w.retry}</button></div>}
      {video && image && <div className="kit-url-choice" role="group" aria-label={w.caption}>
        <button type="button" aria-pressed={!still} onClick={() => setStill(false)}>{w.moving}</button>
        <button type="button" aria-pressed={still} onClick={() => { setStill(true); setPlaying(false); }}>{w.still}</button>
      </div>}
    </div>
  );
}
