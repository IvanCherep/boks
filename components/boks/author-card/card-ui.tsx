"use client";

import type { ReactNode } from "react";
import { cardCoverPath, channelHref, materialSource, type CardMaterial, type CardNetwork } from "@/lib/boks/author-card/model";
import { networkNames } from "@/lib/boks/author-card/link-list";
import type { UiLanguage } from "@/lib/i18n/ui-language";

/**
 * The parts under a визитка, shared by the card page and the editor: a
 * channel's icon and name, a chosen material's row (design:
 * Boks-Author-Desk-2026-12-16). The printed card itself is `print.tsx`.
 */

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
