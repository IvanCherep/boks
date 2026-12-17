"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { authorNameIn } from "@/lib/i18n/latin-name";
import { cardAddress, cardMaterialsPath, channelHref, type AuthorCard } from "@/lib/boks/author-card/model";
import { authorPath } from "@/lib/boks/reader-address";
import { cardShareUrl } from "@/lib/boks/share-link";
import { ChannelLink, LetterpressFilter, PickRow, PrintedCard, useCardTilt } from "./card-ui";
import { cardWords } from "./words";

/**
 * An author's визитка, `/@<handle>/card` (design: Boks-Author-Desk-2026-12-16,
 * `card/view.html`): the name printed on a card on a dark stage, where to
 * find the author, the materials they chose, and the way to the rest.
 */

/** On the card at most this many channels show; more go behind «Ещё N». */
const shownChannels = 6;

export function AuthorCardPage({ card }: { card: AuthorCard | null }) {
  const w = useMessages(cardWords);
  const language = useUiLanguage();
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const channelsDialog = useRef<HTMLDialogElement>(null);
  const copyDialog = useRef<HTMLDialogElement>(null);
  const addressField = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  // The page before this one was the author's own page (their «Ресурсы»): back returns to it as it was.
  const [cameFromAuthor, setCameFromAuthor] = useState(false);
  useCardTilt(stageRef, cardRef);

  useEffect(() => {
    if (!card) return;
    const timer = window.setTimeout(() => {
      setShareUrl(cardShareUrl(card.handle, window.location.origin));
      try {
        const from = document.referrer ? new URL(document.referrer) : null;
        const path = from ? decodeURIComponent(from.pathname).toLowerCase().replace(/\/+$/, "") : "";
        const handle = card.handle.toLowerCase();
        setCameFromAuthor(window.history.length > 1 && from?.origin === window.location.origin
          && (path === `/@${handle}` || path === `/a/${handle}`));
      } catch {
        setCameFromAuthor(false);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [card]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!card) {
    return (
      <div className="bxc bxc--stage">
        <div className="bxc-atmosphere" aria-hidden="true" />
        <main className="bxc-missing">
          <p>{w.notFound}</p>
          <a href="/">{w.notFoundLink}</a>
        </main>
      </div>
    );
  }

  const name = card.name ? authorNameIn(language, card.name) : `@${card.handle}`;
  const channels = card.channels.filter((channel) => channelHref(channel));
  const overflow = channels.length > shownChannels;
  const visible = overflow ? channels.slice(0, shownChannels - 1) : channels;
  const authorHref = authorPath(card.handle);

  const copy = async () => {
    const address = shareUrl || cardShareUrl(card.handle, window.location.origin);
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
    } catch {
      copyDialog.current?.showModal();
      window.setTimeout(() => addressField.current?.select(), 0);
    }
  };

  // Back always leads to the author's page: by history when that is where the reader came from,
  // otherwise by its address (from the materials page, a shared link, the cabinet...).
  const back = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!cameFromAuthor || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    window.history.back();
  };

  return (
    <div className="bxc bxc--stage" data-channels={Math.min(channels.length, shownChannels)}>
      <div className="bxc-atmosphere" aria-hidden="true" />
      <LetterpressFilter />
      <div className="bxc-page">
        <header className="bxc-bar">
          <a className="bxc-back" href={authorHref} onClick={back} aria-label={w.back}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 12H4m7-7-7 7 7 7" />
            </svg>
          </a>
          <a className="bxc-wordmark" href="/" aria-label={w.home} draggable={false} />
        </header>
        <main className="bxc-sharing" aria-label={w.card}>
          <div className="bxc-layout">
            <div className="bxc-stage" ref={stageRef}>
              <PrintedCard name={name} role={w.role} address={cardAddress(card.handle)} cardRef={cardRef} />
            </div>
            <div className="bxc-footer">
              {channels.length > 0 && (
                <nav className="bxc-channels" aria-label={w.social}>
                  {visible.map((channel, index) => (
                    <ChannelLink key={`${channel.url}-${index}`} channel={channel} language={language} site={w.site} />
                  ))}
                  {overflow && (
                    <button type="button" className="bxc-channels__more" onClick={() => channelsDialog.current?.showModal()} aria-haspopup="dialog">
                      <span className="bxc-channel-icon" aria-hidden="true">
                        •••
                      </span>
                      <span className="bxc-channel-label">{w.moreChannels(channels.length - visible.length)}</span>
                    </button>
                  )}
                </nav>
              )}
              {card.picks.length > 0 && (
                <nav className="bxc-picks" aria-label={w.picks}>
                  {card.picks.map((material) => (
                    <PickRow key={material.id} material={material} />
                  ))}
                </nav>
              )}
              <div className="bxc-actions">
                {card.materials > 0 && (
                  <a className="bxc-action bxc-action--primary" href={cardMaterialsPath(card.handle)}>
                    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                      <rect x="3.5" y="5.5" width="10" height="11" rx="1.6" />
                      <path d="M6.5 3h8.4A1.6 1.6 0 0 1 16.5 4.6V14" />
                    </svg>
                    {w.collection}
                  </a>
                )}
                <a className={`bxc-action bxc-action--read${card.materials > 0 ? "" : " bxc-action--alone"}`} href={authorHref}>
                  <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
                    <path d="M10 5.5C8.4 4.3 6.3 3.8 3.5 4v11c2.8-.2 4.9.3 6.5 1.5m0-11c1.6-1.2 3.7-1.7 6.5-1.5v11c-2.8-.2-4.9.3-6.5 1.5m0-11v11" />
                  </svg>
                  {w.read}
                </a>
                <button type="button" className="bxc-action bxc-action--copy" onClick={() => void copy()}>
                  <span className="bxc-copy-symbol" aria-hidden="true" />
                  {copied ? w.copied : w.copy}
                </button>
                <span className="bxc-sr" role="status">
                  {copied ? w.copied : ""}
                </span>
              </div>
            </div>
          </div>
        </main>
      </div>

      <dialog className="bxc-dialog" ref={channelsDialog} aria-label={w.social} onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}>
        <div className="bxc-dialog__head">
          <h2>{w.social}</h2>
          <button type="button" className="bxc-dialog__close" onClick={() => channelsDialog.current?.close()}>
            {w.close}
          </button>
        </div>
        <div className="bxc-dialog__list">
          {channels.map((channel, index) => (
            <ChannelLink key={`${channel.url}-${index}`} channel={channel} language={language} site={w.site}>
              {channel.label ? <small>{channel.url.replace(/^https?:\/\/(www\.)?/, "")}</small> : null}
            </ChannelLink>
          ))}
        </div>
      </dialog>

      <dialog className="bxc-dialog" ref={copyDialog} aria-label={w.copyManual} onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}>
        <div className="bxc-dialog__head">
          <h2>{w.copyManual}</h2>
          <button type="button" className="bxc-dialog__close" onClick={() => copyDialog.current?.close()}>
            {w.close}
          </button>
        </div>
        <div className="bxc-dialog__copy">
          <input ref={addressField} type="text" readOnly value={shareUrl} aria-label={w.copyManual} onFocus={(event) => event.currentTarget.select()} />
        </div>
      </dialog>
    </div>
  );
}
