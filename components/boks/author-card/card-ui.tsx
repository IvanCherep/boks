"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { cardCoverPath, cardNameLayout, channelHref, materialSource, type CardMaterial, type CardNetwork } from "@/lib/boks/author-card/model";
import { networkNames } from "@/lib/boks/author-card/link-list";
import type { UiLanguage } from "@/lib/i18n/ui-language";

/**
 * The parts of the визитка shared by the card page and the editor's preview:
 * the printed card, a channel's icon and name, a chosen material's row, and
 * the card's tilt under the pointer (design: Boks-Author-Desk-2026-12-16).
 */

/** The card itself: the name printed large with a red full stop, the role, the address and the boks disc. */
export function PrintedCard({ name, role, address, cardRef }: { name: string; role: string; address: string; cardRef?: RefObject<HTMLDivElement | null> }) {
  const { lines, size } = cardNameLayout(name);
  return (
    <div className="bxc-card" ref={cardRef}>
      <div className="bxc-card__paper" aria-hidden="true" />
      <div className="bxc-card__sheen" aria-hidden="true" />
      <div className="bxc-card__identity">
        <h1 className="bxc-card__name" style={{ ["--name-size" as string]: `${size}cqi` }}>
          {lines.map((line, index) => (
            <span key={index}>
              {line}
              {index === lines.length - 1 ? (
                <>
                  {"⁠"}
                  <span className="bxc-card__period" aria-hidden="true">
                    .
                  </span>
                </>
              ) : null}
            </span>
          ))}
        </h1>
        <p className="bxc-card__role">{role}</p>
      </div>
      <div className="bxc-card__footer">
        <p className="bxc-card__address">{address}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="bxc-card__disc" src="/card/boks-intaglio.svg" alt="" width={224} height={224} draggable={false} />
      </div>
    </div>
  );
}

/** The SVG filter that presses the name into the paper (the designer's `#letterpress`); once per page. */
export function LetterpressFilter() {
  return (
    <svg className="bxc-filters" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <filter id="bxc-letterpress" x="-3%" y="-8%" width="106%" height="118%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation=".27" result="soft" />
          <feOffset in="soft" dx=".5" dy=".9" result="lower" />
          <feOffset in="soft" dx="-.35" dy="-.65" result="upper" />
          <feComposite in="SourceAlpha" in2="lower" operator="out" result="inside" />
          <feComposite in="lower" in2="SourceAlpha" operator="out" result="lip" />
          <feFlood floodColor="#ffffff" floodOpacity=".98" />
          <feComposite in2="lip" operator="in" result="light" />
          <feFlood floodColor="#11131a" floodOpacity=".82" />
          <feComposite in2="inside" operator="in" result="bite" />
          <feComposite in="SourceAlpha" in2="upper" operator="out" result="lowerEdge" />
          <feFlood floodColor="#b0acb4" floodOpacity=".36" />
          <feComposite in2="lowerEdge" operator="in" result="glint" />
          <feMerge>
            <feMergeNode in="light" />
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="bite" />
            <feMergeNode in="glint" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  );
}

const logos: Partial<Record<CardNetwork, string>> = {
  telegram: "/card/social/telegram.svg",
  vk: "/card/social/vk.svg",
  max: "/card/social/max.png",
};

export function ChannelIcon({ network }: { network: CardNetwork }) {
  const logo = logos[network];
  return (
    <span className="bxc-channel-icon" aria-hidden="true">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" draggable={false} />
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="12" cy="12" r="9" />
          <ellipse cx="12" cy="12" rx="4" ry="9" />
          <path d="M3 12h18" />
        </svg>
      )}
    </span>
  );
}

/** A channel's name on the card: the author's own, else the network's, else the site's host. */
export function channelName(channel: { network: CardNetwork; url: string; label: string | null }, language: UiLanguage, site: string) {
  if (channel.label) return channel.label;
  if (channel.network !== "web") return networkNames[channel.network][language === "ru" ? "ru" : "en"];
  try {
    return new URL(channel.url).hostname.replace(/^www\./, "") || site;
  } catch {
    return site;
  }
}

export function ChannelLink({ channel, language, site, children }: { channel: { network: CardNetwork; url: string; label: string | null }; language: UiLanguage; site: string; children?: ReactNode }) {
  const href = channelHref(channel);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer me">
      <ChannelIcon network={channel.network} />
      <span className="bxc-channel-label">{channelName(channel, language, site)}</span>
      {children}
    </a>
  );
}

/** A chosen material on the card: cover, title, "label · source", the open arrow. */
export function PickRow({ material }: { material: CardMaterial }) {
  const cover = cardCoverPath(material);
  const source = [material.label, materialSource(material)].filter(Boolean).join(" · ");
  return (
    <a className="bxc-pick" href={material.url} target="_blank" rel="noopener noreferrer">
      <span className="bxc-pick__art" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover ? <img src={cover} alt="" loading="lazy" decoding="async" draggable={false} /> : <span className="bxc-paper-mark" />}
      </span>
      <span className="bxc-pick__copy">
        <span className="bxc-pick__title">{material.title}</span>
        {source ? <span className="bxc-pick__source">{source}</span> : null}
      </span>
      <span className="bxc-open-arrow" aria-hidden="true" />
    </a>
  );
}

/**
 * The card leans towards the pointer and lifts a little, the light moving
 * with it; a finger tilts it while it rests on the card. Nothing moves for
 * someone who asked for less motion.
 */
export function useCardTilt(stageRef: RefObject<HTMLElement | null>, cardRef: RefObject<HTMLElement | null>) {
  const state = useRef({ x: 0, y: 0, tx: 0, ty: 0, lift: 0, active: false, frame: 0, touch: null as number | null });
  useEffect(() => {
    const stage = stageRef.current;
    const card = cardRef.current;
    if (!stage || !card) return;
    const s = state.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const step = (value: number, target: number) => (Math.abs(target - value) < 0.025 ? target : value + (target - value) * 0.24);
    const update = () => {
      s.frame = 0;
      const liftTarget = s.active ? 1.65 : 0;
      s.x = step(s.x, s.tx);
      s.y = step(s.y, s.ty);
      s.lift = step(s.lift, liftTarget);
      card.style.setProperty("--tilt-x", `${s.x}deg`);
      card.style.setProperty("--tilt-y", `${s.y}deg`);
      card.style.setProperty("--lift", `${s.lift}px`);
      card.style.setProperty("--shadow-x", `${-s.y * 1.6}px`);
      card.style.setProperty("--shadow-y", `${12 + s.lift * 1.7 + s.x * 0.4}px`);
      card.style.setProperty("--light-x", `${s.y * 1.4}%`);
      card.style.setProperty("--light-y", `${s.x * 1.4}%`);
      if (s.x !== s.tx || s.y !== s.ty || s.lift !== liftTarget) schedule();
    };
    const schedule = () => {
      if (!s.frame) s.frame = requestAnimationFrame(update);
    };
    const reset = () => {
      s.active = false;
      s.tx = 0;
      s.ty = 0;
      schedule();
    };
    const move = (event: PointerEvent) => {
      const bounds = stage.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      s.tx = (0.5 - y) * 13;
      s.ty = (x - 0.5) * 15;
      s.active = true;
      schedule();
    };
    const finishTouch = (event: PointerEvent) => {
      if (event.pointerId !== s.touch) return;
      s.touch = null;
      reset();
    };
    const down = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || !event.isPrimary || reduced.matches) return;
      s.touch = event.pointerId;
      stage.setPointerCapture(event.pointerId);
      move(event);
    };
    const over = (event: PointerEvent) => {
      if (reduced.matches) return;
      if (event.pointerType === "touch" && event.pointerId !== s.touch) return;
      if (event.pointerType !== "touch" && s.touch !== null) return;
      move(event);
    };
    const leave = (event: PointerEvent) => {
      if (event.pointerType !== "touch" && s.touch === null) reset();
    };
    const cancel = (event: PointerEvent) => (event.pointerType === "touch" ? finishTouch(event) : reset());
    stage.addEventListener("pointerdown", down);
    stage.addEventListener("pointermove", over);
    stage.addEventListener("pointerleave", leave);
    stage.addEventListener("pointerup", finishTouch);
    stage.addEventListener("pointercancel", cancel);
    stage.addEventListener("lostpointercapture", finishTouch);
    reduced.addEventListener("change", reset);
    window.addEventListener("blur", reset);
    return () => {
      if (s.frame) cancelAnimationFrame(s.frame);
      s.frame = 0;
      stage.removeEventListener("pointerdown", down);
      stage.removeEventListener("pointermove", over);
      stage.removeEventListener("pointerleave", leave);
      stage.removeEventListener("pointerup", finishTouch);
      stage.removeEventListener("pointercancel", cancel);
      stage.removeEventListener("lostpointercapture", finishTouch);
      reduced.removeEventListener("change", reset);
      window.removeEventListener("blur", reset);
    };
  }, [stageRef, cardRef]);
}
