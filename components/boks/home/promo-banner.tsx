"use client";

import { useEffect, useRef, useState } from "react";
import type React from "react";
import { bookPromos } from "@/lib/boks/author-books/promo";
import { copyText } from "@/lib/boks/copy-text";
import { defineMessages } from "@/lib/i18n/messages";
import { useMessages } from "@/components/boks/ui-language";
import { ReaderCopyIcon } from "@/components/boks/reader/reader-icons";

/**
 * The winter gift on the home page: boks × «Зебра Е», the code boks2027
 * (designer's v130 scene, 2026-12-16). The code and its last day are the book
 * page's (`promo.ts`), so the two never disagree, and the banner is gone the
 * moment the campaign ends, without a release.
 */
const words = defineMessages({
  title: "off books",
  valid: "Use the code once at Zebra E by January 31, 2027",
  shop: "Shop at Zebra E",
  shortShop: "Shop books",
  copy: "Copy promo code",
  copied: "Code copied",
  manual: "Select and copy the code",
  amount: "100 ₽",
}, { ru: {
  title: "на книги",
  valid: "Промокод на один заказ в Зебра Е до 31 января 2027",
  shop: "В магазин «Зебры Е»",
  shortShop: "В магазин",
  copy: "Скопировать промокод",
  copied: "Промокод скопирован",
  manual: "Выделите и скопируйте код",
  amount: "−100 ₽",
} });

const promo = bookPromos.find((item) => item.code === "boks2027") ?? null;
const shopUrl = "https://zebrae.net/";
const art = "/home/boks2027/";

/** Whether the gift is still on, checked again each day the page stays open. */
function usePromoOn(endsAt: string | null) {
  const [on, setOn] = useState(() => endsAt !== null && Date.now() < Date.parse(endsAt));
  useEffect(() => {
    if (!endsAt || !on) return;
    const remaining = Date.parse(endsAt) - Date.now();
    const timer = window.setTimeout(() => setOn(Date.now() < Date.parse(endsAt)), Math.max(1000, Math.min(remaining, 86_400_000)));
    return () => window.clearTimeout(timer);
  }, [endsAt, on]);
  return on;
}

/** Flakes in the distance are smaller, fainter and settle more slowly. */
function useSnow(canvas: React.RefObject<HTMLCanvasElement | null>, running: boolean) {
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || !running) return;
    const snow = Array.from({ length: 180 }, () => ({ x: Math.random(), y: Math.random(), depth: Math.random() ** 1.6, phase: Math.random() * 2 * Math.PI }));
    let width = 0, height = 0, previous = 0, time = 0, frame = 0;
    function paint(now: number) {
      frame = requestAnimationFrame(paint);
      if (previous && now - previous < 28) return;
      time += previous ? Math.min(65, now - previous) / 1000 : 0;
      previous = now;
      if (width !== element!.clientWidth || height !== element!.clientHeight) {
        width = element!.clientWidth;
        height = element!.clientHeight;
        const scale = Math.min(window.devicePixelRatio || 1, 2);
        element!.width = Math.round(width * scale);
        element!.height = Math.round(height * scale);
        context!.setTransform(scale, 0, 0, scale, 0, 0);
      }
      context!.clearRect(0, 0, width, height);
      context!.fillStyle = "#fffefa";
      const count = Math.min(snow.length, Math.ceil((width * height) / 1900));
      for (let i = 0; i < count; i++) {
        const { x, y, depth: d, phase } = snow[i];
        const drift = Math.sin(time * 0.84 + phase) * (3 + d * 6);
        const px = ((x * (width + 24) + time * (2 + d * 10)) % (width + 24)) - 12 + drift;
        const py = ((y * (height + 12) + time * (9 + d * 33)) % (height + 12)) - 6;
        const r = 0.48 + d * d * 1.65;
        context!.globalAlpha = (0.33 + 0.17 * Math.sin(phase + time * 1.31) + d * 0.4) * (px < width * 0.5 || py < height * 0.25 ? 0.52 : 1);
        context!.beginPath();
        context!.arc(px, py, r, 0, 2 * Math.PI);
        context!.fill();
      }
    }
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [canvas, running]);
}

export function PromoBanner() {
  const text = useMessages(words);
  const on = usePromoOn(promo?.endsAt ?? null);
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const manualField = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"copy" | "copied" | "manual">("copy");
  const [running, setRunning] = useState(false);

  // Snow and lights move only while the banner is on screen, the tab is
  // visible and the reader has not asked for less motion.
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let visible = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setRunning(visible && !reduced.matches && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(element);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => { observer.disconnect(); reduced.removeEventListener("change", sync); document.removeEventListener("visibilitychange", sync); };
  }, [on]);
  useSnow(canvas, running);
  useEffect(() => {
    if (state !== "copied") return;
    const timer = window.setTimeout(() => setState("copy"), 2500);
    return () => window.clearTimeout(timer);
  }, [state]);
  useEffect(() => {
    if (state !== "manual") return;
    manualField.current?.focus({ preventScroll: true });
    manualField.current?.select();
  }, [state]);

  if (!promo || !on) return null;
  async function copy() {
    setState((await copyText(promo!.code)) ? "copied" : "manual");
  }
  return (
    <aside className="bx-winter" ref={root} data-running={running || undefined} aria-labelledby="bx-winter-title">
      <div className="bx-winter__scene">
        <div className="bx-winter__valley" aria-hidden="true">
          {/* A phone takes the 1200 px copy: drawn 572 px wide there, and a painted night needs no more. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" width={2112} height={704} src={`${art}village.webp`} srcSet={`${art}village-1200.webp 1200w, ${art}village.webp 2112w`} sizes="(min-width: 1024px) 812px, 400px" loading="lazy" decoding="async" />
          <i style={{ "--x": "62.6%", "--y": "88%" } as React.CSSProperties} /><i style={{ "--x": "78.2%", "--y": "88%" } as React.CSSProperties} /><i style={{ "--x": "89.4%", "--y": "87%" } as React.CSSProperties} />
        </div>
        <div className="bx-winter__team" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" width={1160} height={387} src={`${art}troika.webp`} srcSet={`${art}troika-800.webp 800w, ${art}troika.webp 1160w`} sizes="(min-width: 1024px) 561px, 261px" loading="lazy" decoding="async" />
          <i style={{ "--x": "17.9%", "--y": "18%" } as React.CSSProperties} /><i style={{ "--x": "46.9%", "--y": "26%" } as React.CSSProperties} />
          <i style={{ "--x": "74%", "--y": "72%" } as React.CSSProperties} /><i style={{ "--x": "95.8%", "--y": "7.5%" } as React.CSSProperties} />
        </div>
        <canvas className="bx-winter__snow" ref={canvas} aria-hidden="true" />
        <div className="bx-winter__corner" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" width={360} height={480} src={`${art}corner.webp`} loading="lazy" decoding="async" />
          <i style={{ "--x": "59.5%", "--y": "5.4%" } as React.CSSProperties} /><i style={{ "--x": "42.7%", "--y": "17.1%" } as React.CSSProperties} />
          <i style={{ "--x": "8.1%", "--y": "20.2%" } as React.CSSProperties} /><i style={{ "--x": "14%", "--y": "60%" } as React.CSSProperties} />
        </div>
        <div className="bx-winter__info">
          <div className="bx-winter__brands">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${art}boks.png`} width={302} height={138} alt="boks" />
            <span aria-hidden="true">×</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${art}zebra.png`} width={277} height={174} alt="Зебра Е" />
          </div>
          <h2 id="bx-winter-title"><span>{text.amount}</span> {text.title}</h2>
          <p>{text.valid}</p>
          <div className="bx-winter__actions">
            <div className="bx-winter__deal">
              <button type="button" className="bx-winter__copy" data-copied={state === "copied" || undefined} aria-label={`${text.copy} ${promo.code}`} title={state === "copied" ? text.copied : text.copy} onClick={copy}>
                {promo.code}
                {state === "copied"
                  ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                  : <ReaderCopyIcon />}
              </button>
              <input ref={manualField} className="bx-winter__manual" type="text" readOnly hidden={state !== "manual"} value={promo.code} aria-label={text.manual} onClick={(event) => event.currentTarget.select()} onBlur={() => setState("copy")} />
              <span className="sr-only" role="status" aria-live="polite">{state === "copied" ? text.copied : ""}</span>
            </div>
            <a className="bx-winter__store" aria-label={text.shop} href={shopUrl} rel="noopener" target="_blank">
              <span className="bx-winter__long">{text.shop}</span><span className="bx-winter__short">{text.shortShop}</span>
            </a>
          </div>
        </div>
      </div>
    </aside>
  );
}
