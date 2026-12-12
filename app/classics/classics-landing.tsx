"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, AudioLines, Clock3, Pause, Play } from "lucide-react";
import { BoksLogo } from "@/components/boks/reader/boks-logo";
import { setUiLanguagePreference, useMessages, useUiLanguage } from "@/components/boks/ui-language";
import type { ClassicRecording } from "./recordings";
import { classicsWords } from "./words";
import { supportMailto } from "@/lib/boks/contact";
import { uiLanguageNames } from "@/lib/i18n/ui-language";
import { coverSrcSet } from "@/lib/boks/cover-variant";

// Inside the app: links stay on the site that served the page.
const boks = "";
/** Cards: one column up to 400 px on a phone, three across from 621 px. */
const cardSizes = "(max-width: 620px) min(400px, calc(100vw - 40px)), 260px";
const excerptSeconds = 24;
const samples = { original: "/classics/yesenin-archive.mp3", restored: "/classics/yesenin-restored.mp3" };
type Version = keyof typeof samples;

function clock(seconds: number) {
  const n = Math.floor(seconds);
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}

export function ClassicsLanding({ recordings }: { recordings: ClassicRecording[] }) {
  const w = useMessages(classicsWords);
  const language = useUiLanguage();
  const audio = useRef<HTMLAudioElement>(null);
  const [version, setVersion] = useState<Version>("restored");
  const [playing, setPlaying] = useState(false);
  const [hasListened, setHasListened] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [failed, setFailed] = useState(false);
  const seekAfterLoad = useRef<number | null>(null);

  function start(player: HTMLAudioElement) {
    setFailed(false);
    void player.play().catch((error: Error) => {
      if (error.name !== "AbortError") setFailed(true);
    });
  }

  function toggle() {
    const player = audio.current;
    if (!player) return;
    if (!player.paused) return player.pause();
    // MP3 padding can extend the decoded duration just beyond the slider's end.
    if (player.ended || (seekAfterLoad.current ?? player.currentTime) >= excerptSeconds) {
      if (seekAfterLoad.current !== null) seekAfterLoad.current = 0;
      else player.currentTime = 0;
    }
    start(player);
  }

  function switchVersion(next: Version) {
    const player = audio.current;
    if (!player || next === version) return;
    const resume = !player.paused;
    const position = player.ended ? 0 : (seekAfterLoad.current ?? player.currentTime);
    player.pause();
    seekAfterLoad.current = position;
    player.src = samples[next];
    player.load();
    setVersion(next);
    setElapsed(position);
    setFailed(false);
    if (resume) start(player);
  }

  function seek(position: number) {
    const player = audio.current;
    if (!player) return;
    if (player.readyState >= HTMLMediaElement.HAVE_METADATA) player.currentTime = position;
    else {
      seekAfterLoad.current = position;
      player.load();
    }
    setElapsed(position);
  }

  const featured = recordings.find((recording) => recording.id === "fa0a11f3-6f54-434b-8010-4c32e3b66c96");
  const playLabel = playing ? w.pause : w.play;
  const PlayIcon = playing ? Pause : Play;

  return <main className="classics">
    <header className="cl-header cl-width">
      <a className="cl-wordmark" href="/"><BoksLogo series seasonal={false} /></a>
      <nav className="cl-nav">
        <a className="cl-section-link" href="#restoration">{w.archive}</a>
        <a className="cl-section-link" href="#recordings">{w.recordings}</a>
        <div className="cl-languages">
          {(["ru", "en"] as const).map((lang) => <button key={lang} type="button" lang={lang}
            aria-label={uiLanguageNames[lang]} aria-pressed={language === lang}
            onClick={() => setUiLanguagePreference(lang)}>{lang.toUpperCase()}</button>)}
        </div>
        <a className="cl-site" href="/">{w.site}<ArrowUpRight aria-hidden size={15} /></a>
      </nav>
    </header>

    <section className="cl-hero cl-width" aria-labelledby="cl-title">
      <div className="cl-intro">
        <div className="cl-eyebrow"><AudioLines size={23} aria-hidden />{w.kicker}</div>
        <h1 id="cl-title">{w.heading}<br /><em>{w.accent}</em></h1>
        <p>{w.intro}</p>
        <a className="cl-partner-credit" href="#partner">
          {w.partnerCredit} <strong>{w.partnerName}</strong><ArrowDown size={12} aria-hidden />
        </a>
      </div>
      <div className="cl-art" aria-hidden="true">
        <div className="cl-record"><span className="cl-label">boks</span></div>
        <div className="cl-sleeve">
          <img src="/classics/yesenin.webp" alt="" fetchPriority="high" />
          <div className="cl-sleeve-top"><span>{w.sleeveLegend}</span><span>1922</span></div>
          <div className="cl-sleeve-name"><span>{w.sleeveName}</span><strong>{w.sleeveSurname}</strong></div>
        </div>
      </div>
    </section>

    <section className="cl-story" id="restoration" aria-labelledby="cl-restoration-title">
      <div className="cl-story-grid cl-width">
        <div className="cl-story-copy">
          <div className="cl-eyebrow">{w.archiveKicker}</div>
          <h2 id="cl-restoration-title">{w.archiveTitle}</h2>
          <p>{w.archiveCopy}</p>
          <p>{w.archiveExample}</p>
          <p>{w.compare}</p>
        </div>
        <figure className="cl-comparison">
          <img src="/classics/yesenin-overlay.webp" alt={w.overlayAlt} width="1400" height="619" loading="lazy" decoding="async" />
          <figcaption>
            <span>{w.original}</span>
            <span>{w.restored}</span>
          </figcaption>
        </figure>
      </div>
    </section>

    <section className={hasListened ? "cl-strip cl-strip--following" : "cl-strip"} id="sample" aria-label={w.excerpt}>
      <div className="cl-player cl-width">
        <button type="button" className="cl-round-play" aria-label={playLabel} onClick={toggle}>
          <PlayIcon aria-hidden fill="currentColor" size={18} />
        </button>
        <div className="cl-track-credit">
          <span>{w.excerpt} · 1922</span>
          <strong>{w.sleeveName} {w.sleeveSurname}</strong>
          {featured && <a className="cl-excerpt-link" lang="ru" href={boks + "/b/" + featured.id}>{featured.title}<ArrowUpRight size={12} aria-hidden /></a>}
        </div>
        <div className="cl-transport">
          <div className="cl-wave">
            <div className="cl-wave-ink" aria-hidden="true" style={{clipPath: "inset(0 " + (100 - elapsed / excerptSeconds * 100) + "% 0 0)"}} />
            <input type="range" min="0" max={excerptSeconds} step="0.1" value={elapsed} aria-label={w.seek}
              aria-valuetext={clock(elapsed)} onChange={(event) => seek(Number(event.target.value))} />
          </div>
          <span className="cl-time">{clock(elapsed)} / {clock(excerptSeconds)}</span>
        </div>
        <div className="cl-versions" role="group" aria-label={w.version}>
          {(["original", "restored"] as const).map((item) => <button type="button" key={item}
            aria-pressed={item === version} onClick={() => switchVersion(item)}>{w[item]}</button>)}
        </div>
        <audio ref={audio} src={samples.restored} preload="none"
          onPlay={() => { setPlaying(true); setHasListened(true); }} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
          onLoadedMetadata={(event) => {
            if (seekAfterLoad.current == null) return;
            event.currentTarget.currentTime = seekAfterLoad.current;
            seekAfterLoad.current = null;
          }}
          onTimeUpdate={(event) => setElapsed(seekAfterLoad.current ?? Math.min(excerptSeconds, event.currentTarget.currentTime))}
          onError={() => { setFailed(true); setPlaying(false); }} />
        {failed && <p role="alert" className="cl-audio-error">{w.unavailable} {featured && <a href={boks + "/b/" + featured.id}>{w.openPoem} ↗</a>}</p>}
      </div>
    </section>

    <section className="cl-list cl-width" id="recordings" aria-labelledby="cl-list-title">
      <div className="cl-list-head">
        <h2 id="cl-list-title">{w.listTitle}</h2>
        <p>{w.listIntro}</p>
      </div>
      <ol className="cl-tracks">
        {recordings.map((recording, index) => <li key={recording.id}>
          <a className="series-collection__card" href={boks + "/b/" + recording.id}
            aria-label={`${recording.title} · ${language === "ru" ? recording.author : recording.authorEn} · ${clock(recording.seconds)}`}>
            {recording.cover && <img className="series-collection__art cl-thumb" src={recording.cover}
              srcSet={coverSrcSet(recording.cover, "s")} sizes={cardSizes}
              alt="" width="720" height="1280" style={{ objectPosition: recording.coverFocus }}
              loading="lazy" decoding="async" />}
            <span className="series-collection__veil" aria-hidden="true" />
            <span className="series-collection__number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <span className="series-duration cl-length"><Clock3 aria-hidden />{clock(recording.seconds)}</span>
            <div className="series-collection__body cl-piece">
              <h3 className="series-collection__card-title" lang="ru">{recording.title}</h3>
              <span className="series-collection__author">{language === "ru" ? recording.author : recording.authorEn}</span>
            </div>
          </a>
        </li>)}
      </ol>
      {!recordings.length && <a className="cl-text-link" href={boks + "/series"}>{w.fallback}<ArrowRight size={18} aria-hidden /></a>}
    </section>

    <footer className="cl-footer" id="partner">
      <div className="cl-partner cl-width">
        <a className="cl-publisher" href="https://zebrae.ru/">
          <img src="/classics/zebra-e.webp" alt="" width="820" height="518" loading="lazy" decoding="async" />
          <h2><span>{w.partnerHeading}</span><strong lang="en">{w.partnerName}</strong></h2>
        </a>
        <div className="cl-partner-contact">
          <p>{w.partnerCopy}</p>
          <a href={supportMailto + "?subject=" + encodeURIComponent(w.partnerSubject)}>
            {w.partnerCta}<ArrowUpRight size={17} aria-hidden />
          </a>
        </div>
      </div>
      <div className="cl-footer-end cl-width">
        <a href={boks + "/series"} className="cl-footer-logo" aria-label={w.footer}><BoksLogo seasonal={false} series /></a>
      </div>
    </footer>
  </main>;
}
