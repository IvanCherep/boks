"use client";

import type { CSSProperties } from "react";
import { X } from "lucide-react";
import { defineMessages } from "@/lib/i18n/messages";
import { tourMedia } from "@/lib/boks/onboarding/tour-media";
import { useMessages } from "@/components/boks/ui-language";
import { prepareTour } from "./lazy-tour";

/**
 * A guest's way into the introduction (docs/onboarding.md): the winter banner
 * at the top of the home page, or a compact card on the feed's cover. The
 * whole card opens it; the cross puts both away in this browser.
 */
const messages = defineMessages({
  title: "Discover", action: "Take the tour",
  description: "We’ll show you how the platform works.",
  dismiss: "Dismiss the introduction to boks",
}, { ru: {
  title: "Знакомство с", action: "Начать",
  description: "Покажем, как устроена наша платформа",
  dismiss: "Скрыть приглашение познакомиться с boks",
} });

const art = "/voices/invitation-night";

function WinterNight() {
  return (
    <span className="vi-panorama">
      {/* A phone takes the 828 px copy: a painted night needs no more (as in promo-banner.tsx). */}
      <picture>
        <source media="(max-width:740px)" srcSet={`${art}-square-828.webp 828w, ${art}-square.webp 1254w`} sizes="(max-width:480px) 270px, 620px" />
        <img className="vi-window" src={`${art}.webp`} srcSet={`${art}-1448.webp 1448w, ${art}.webp 2172w`} sizes="(min-width:1280px) 1240px, 94vw" alt="" decoding="async" fetchPriority="high" />
      </picture>
      <span className="vi-light" />
      <span className="vi-star" />
      <span className="vi-star vi-star-far" />
      <span className="vi-comet" />
    </span>
  );
}

export function VoiceInvite({ placement, disabled, open, dismiss }: {
  placement: "home" | "feed";
  disabled?: boolean;
  open: () => void;
  dismiss: () => void;
}) {
  const words = useMessages(messages);
  const home = placement === "home";
  const cover = tourMedia("start-600.webp");
  return (
    <div className={`voice-invite${home ? " home-invite" : ""}`} data-placement={placement} style={home ? undefined : { "--vi-cover": `url("${cover}")` } as CSSProperties}>
      <button type="button" className="vi-open" disabled={disabled} onClick={open} onPointerEnter={prepareTour} onPointerDown={prepareTour} onFocus={prepareTour} aria-haspopup="dialog">
        <span className="vi-scene" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {home ? <WinterNight /> : <img className="vi-window" src={cover} alt="" decoding="async" />}
          <span className="vi-flurries" />
        </span>
        <span className="vi-title">{words.title} <span className="vi-wordmark">boks</span></span>
        {home && <span className="vi-description">{words.description}</span>}
        <span className="vi-go">{words.action}</span>
      </button>
      <button type="button" className="vi-dismiss" disabled={disabled} onClick={dismiss} aria-label={words.dismiss}><X aria-hidden="true" /></button>
    </div>
  );
}
