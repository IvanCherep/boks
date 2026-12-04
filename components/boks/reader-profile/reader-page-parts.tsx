"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Quote, Share2, X } from "lucide-react";
import { ShareLinkPair } from "@/components/boks/share/share-link-pair";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { authorShareUrl, readerShareUrl } from "@/lib/boks/share-link";
import { houseAvatarSrc } from "./catalog";
import { loadReaderQuotes, type ReaderProfilePage, type ReaderProfileQuote } from "./data";
import { quotesLabel, readerPageMessages } from "./page-messages";
import { ReaderAvatar } from "./reader-avatar";

/** Stops the reader underneath from taking a sheet's gestures for its own. */
const keepInside = {
  onKeyDown: (event: React.SyntheticEvent) => event.stopPropagation(),
  onPointerDown: (event: React.SyntheticEvent) => event.stopPropagation(),
  onTouchStart: (event: React.SyntheticEvent) => event.stopPropagation(),
  onWheel: (event: React.SyntheticEvent) => event.stopPropagation(),
};

function useEscape(onClose: () => void) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);
}

/**
 * Quotes on a reader's page: the newest one large, the next two small, and
 * the rest behind one button, a page at a time. However many there are, the
 * page stays the same height.
 */
export function ReaderQuotesSection({
  page,
  name,
  mine,
  onOpenBok,
}: {
  page: ReaderProfilePage;
  name: string;
  mine: boolean;
  onOpenBok?: (storyId: string) => void;
}) {
  const words = useMessages(readerPageMessages);
  const language = useUiLanguage();
  const [all, setAll] = useState(false);
  const quotes = page.quotes ?? [];
  if (!quotes.length && !mine) return null;
  const [first, ...rest] = quotes;

  return (
    <section className="reader-profile__quotes" aria-labelledby="reader-profile-quotes">
      <div className="reader-profile__section-head">
        <h2 id="reader-profile-quotes"><Quote aria-hidden="true" />{words.quotes}</h2>
        {page.quotesCount > 0 && <span>{quotesLabel(language, page.quotesCount)}</span>}
      </div>
      {first ? <>
        <QuoteCard quote={first} featured onOpenBok={onOpenBok} />
        {rest.length > 0 && <div className="reader-quotes__pair">{rest.map((quote) => <QuoteCard key={quote.id} quote={quote} onOpenBok={onOpenBok} />)}</div>}
        {page.quotesCount > quotes.length && (
          <button type="button" className="reader-quotes__all" onClick={() => setAll(true)}>{words.allQuotes(page.quotesCount)}</button>
        )}
      </> : <p className="reader-profile__note reader-quotes__empty">{words.quotesEmptyMine}</p>}
      {all && <QuotesSheet handle={page.handle} title={mine ? words.myQuotesTitle : words.quotesTitle(name)} total={page.quotesCount} onOpenBok={onOpenBok} onClose={() => setAll(false)} />}
    </section>
  );
}

function QuoteCard({ quote, featured = false, onOpenBok }: { quote: ReaderProfileQuote; featured?: boolean; onOpenBok?: (storyId: string) => void }) {
  const words = useMessages(readerPageMessages);
  const inner = <>
    <blockquote translate="no">{quote.passage}</blockquote>
    <span className="reader-quote__source" translate="no"><strong>{quote.title}</strong>{quote.authorName ? ` · ${quote.authorName}` : ""}</span>
  </>;
  const className = `reader-quote${featured ? " reader-quote--featured" : ""}`;
  return onOpenBok
    ? <button type="button" className={className} aria-label={words.openQuoteBok(quote.title)} onClick={() => onOpenBok(quote.storyId)}>{inner}</button>
    : <a className={className} href={`/b/${quote.slug || quote.storyId}`} aria-label={words.openQuoteBok(quote.title)}>{inner}</a>;
}

/** Every quote, newest first, twenty at a time. */
function QuotesSheet({ handle, title, total, onOpenBok, onClose }: { handle: string; title: string; total: number; onOpenBok?: (storyId: string) => void; onClose: () => void }) {
  const words = useMessages(readerPageMessages);
  const [items, setItems] = useState<ReaderProfileQuote[]>([]);
  const [state, setState] = useState<"loading" | "idle" | "failed" | "end">("loading");
  const closeRef = useRef<HTMLButtonElement>(null);
  useEscape(onClose);

  function take(before: string | null) {
    return loadReaderQuotes(handle, before, 20).then((next) => {
      setItems((now) => {
        const seen = new Set(now.map((item) => item.id));
        return [...now, ...next.filter((item) => !seen.has(item.id))];
      });
      setState(next.length < 20 ? "end" : "idle");
    }, () => setState("failed"));
  }

  function more(before: string | null) {
    setState("loading");
    return take(before);
  }

  // The first page on opening (the state starts as loading).
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    void take(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const last = items.at(-1)?.savedAt ?? null;
  return createPortal(
    <div className="profile-sheet-scrim" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }} {...keepInside}>
      <section className="profile-sheet profile-sheet--quotes" role="dialog" aria-modal="true" aria-labelledby="reader-quotes-title">
        <header className="profile-sheet__head">
          <h2 id="reader-quotes-title">{title}<small>{total}</small></h2>
          <button ref={closeRef} type="button" className="profile-sheet__close" onClick={onClose} aria-label={words.close}><X aria-hidden="true" /></button>
        </header>
        <ul className="profile-sheet__quotes">
          {items.map((quote) => <li key={quote.id}><QuoteCard quote={quote} onOpenBok={onOpenBok ? (id) => { onClose(); onOpenBok(id); } : undefined} /></li>)}
        </ul>
        {state === "loading" && <p className="profile-sheet__status" role="status">…</p>}
        {state === "failed" && <button type="button" className="reader-quotes__all" onClick={() => void more(last)}>{words.quotesFailed}</button>}
        {state === "idle" && <button type="button" className="reader-quotes__all" onClick={() => void more(last)}>{words.moreQuotes}</button>}
      </section>
    </div>,
    document.body,
  );
}

/**
 * Sharing a reader's page. The link always carries the sharer's referral, so
 * a cabinet shared is a step toward the «Звёздочка». An author sharing their
 * own cabinet chooses which of their two addresses to send.
 */
export function ReaderShareSheet({ page, name, mine, starOpen, onClose }: {
  page: ReaderProfilePage;
  name: string;
  mine: boolean;
  /** The sharer's «Звёздочка» is not collected yet: say that this link counts. */
  starOpen: boolean;
  onClose: () => void;
}) {
  const words = useMessages(readerPageMessages);
  const [target, setTarget] = useState<"reader" | "author">("reader");
  const closeRef = useRef<HTMLButtonElement>(null);
  useEscape(onClose);
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), []);
  const origin = window.location.origin;
  const url = target === "author" ? authorShareUrl(page.handle, origin) : readerShareUrl(page.handle, origin);
  const shown = url.replace(/^https?:\/\//, "").replace(/\?.*$/, "");
  return createPortal(
    <div className="profile-sheet-scrim" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }} {...keepInside}>
      <section className="profile-sheet profile-sheet--share" role="dialog" aria-modal="true" aria-labelledby="reader-share-title">
        <header className="profile-sheet__head">
          <h2 id="reader-share-title">{mine ? words.shareMineTitle : words.shareTitle}</h2>
          <button ref={closeRef} type="button" className="profile-sheet__close" onClick={onClose} aria-label={words.close}><X aria-hidden="true" /></button>
        </header>
        <div className="reader-share__card" aria-hidden="true">
          <ReaderAvatar size="small" look={{ handle: page.handle, displayName: page.displayName, avatar: page.avatar, photoVersion: page.photoVersion }} />
          <span><strong translate="no">{name}</strong>{page.place && <small translate="no">{page.place}</small>}</span>
        </div>
        {mine && page.isAuthor && (
          <div className="reader-share__switch" role="radiogroup" aria-label={words.share}>
            {(["reader", "author"] as const).map((value) => (
              <button key={value} type="button" role="radio" aria-checked={target === value} className={target === value ? "is-on" : ""} onClick={() => setTarget(value)}>
                {value === "reader" ? words.shareReader : words.shareAuthor}
              </button>
            ))}
          </div>
        )}
        <p className="reader-share__url" translate="no">{shown}</p>
        <ShareLinkPair url={url} caption={false} share={{ title: name }} />
        {mine && !starOpen && <p className="reader-share__lead">{words.shareMineLeadPlain}</p>}
        {starOpen && <p className="reader-share__lead">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={houseAvatarSrc("gift-21", "small")} alt="" width={22} height={22} />
          {mine ? words.shareMineLead : words.shareLead}
        </p>}
        {mine && page.isAuthor && <p className="reader-share__note">{words.shareAuthorNote}</p>}
      </section>
    </div>,
    document.body,
  );
}

export function ReaderShareButton({ onClick }: { onClick: () => void }) {
  const words = useMessages(readerPageMessages);
  return <button type="button" className="reader-profile__edit reader-profile__share" onClick={onClick}><Share2 aria-hidden="true" />{words.share}</button>;
}

/** On someone else's page, for a visitor without a cabinet of their own: what one is, and the way in. */
export function ReaderJoinCard({ signedIn, onJoin }: { signedIn: boolean; onJoin: () => void }) {
  const words = useMessages(readerPageMessages);
  return (
    <section className="reader-profile__card reader-join">
      <span className="reader-join__faces" aria-hidden="true">
        {["reader-woman", "gift-23", "gift-21"].map((id) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={id} src={houseAvatarSrc(id, "small")} alt="" width={44} height={44} />
        ))}
      </span>
      <h2>{words.joinTitle}</h2>
      <p>{words.joinLead}</p>
      <button type="button" className="reader-profile__cta" onClick={onJoin}>{signedIn ? words.joinIncomplete : words.joinGuest}</button>
    </section>
  );
}
