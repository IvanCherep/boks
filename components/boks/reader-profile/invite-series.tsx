"use client";

import { useEffect, useMemo, useState } from "react";
import { Heart, Shuffle } from "lucide-react";
import { ShareLinkPair } from "@/components/boks/share/share-link-pair";
import { seriesPieces, type SeriesPiece } from "@/components/boks/series/series-catalogue";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { bokShareUrl } from "@/lib/boks/share-link";
import { loadBokShareSlugs } from "./data";
import { readerQuestMessages } from "./quest-messages";

/**
 * «Пригласить друзей»: a Series to send, shown before it goes (ADR 0018).
 * A Series previews with its own cover and loop, so the friend sees a poem,
 * not an advert. The reader's own liked Series come first (their
 * recommendation, not ours), then the rest of the shelf in a random order;
 * «Другую» walks on. Pieces in the interface language when there are any,
 * and only those the server knows a short address for: published, so the link
 * opens, and pretty (`/b/neznakomka-blok`, not an id).
 * The link is the ordinary `/b/<slug>?s=<code>`: nothing new to keep working.
 */
export function inviteCandidates(pieces: readonly SeriesPiece[], likedIds: readonly string[], language: string, random: () => number = Math.random): SeriesPiece[] {
  const own = pieces.filter((piece) => piece.language === language);
  const pool = own.length ? own : [...pieces];
  const liked = likedIds.map((id) => pool.find((piece) => piece.storyId === id)).filter((piece): piece is SeriesPiece => Boolean(piece));
  const rest = pool.filter((piece) => !likedIds.includes(piece.storyId));
  for (let i = rest.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [...liked, ...rest];
}

export function InviteSeries({ likedIds }: { likedIds: readonly string[] }) {
  const words = useMessages(readerQuestMessages);
  const language = useUiLanguage();
  const candidates = useMemo(() => inviteCandidates(seriesPieces(), likedIds, language), [likedIds, language]);
  const [index, setIndex] = useState(0);
  const [slugs, setSlugs] = useState<Record<string, string> | null>(null);
  // A cover that will not load leaves a dark card with the title, not a broken image.
  const [broken, setBroken] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    let active = true;
    void loadBokShareSlugs(candidates.map((piece) => piece.storyId)).then((found) => { if (active) setSlugs(found); });
    return () => { active = false; };
  }, [candidates]);

  const ready = useMemo(() => (slugs ? candidates.filter((candidate) => slugs[candidate.storyId]) : []), [candidates, slugs]);
  if (!slugs) return <p className="reader-invite__lead" aria-busy="true">{words.inviteLead}</p>;
  const piece = ready[index % Math.max(1, ready.length)];
  if (!piece) return null;
  const origin = typeof window === "undefined" ? "https://tryboks.com" : window.location.origin;
  const url = bokShareUrl({ id: piece.storyId, slug: slugs[piece.storyId] }, origin);
  const liked = likedIds.includes(piece.storyId);

  return (
    <div className="reader-invite">
      <p className="reader-invite__lead">{words.inviteLead}</p>
      <figure className="reader-invite__card">
        {!broken.has(piece.storyId) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={piece.cover} alt="" style={{ objectPosition: piece.coverFocus }} onError={() => setBroken((set) => new Set(set).add(piece.storyId))} />
        )}
        <figcaption>
          {liked && <span className="reader-invite__liked"><Heart aria-hidden="true" />{words.inviteLiked}</span>}
          <strong>{piece.title}</strong>
          <span>{piece.author}</span>
        </figcaption>
      </figure>
      <ShareLinkPair key={piece.storyId} url={url} caption={false} share={{ title: piece.title, text: words.inviteText(piece.title, piece.author) }} />
      {ready.length > 1 && (
        <button type="button" className="reader-invite__another" onClick={() => setIndex((value) => (value + 1) % ready.length)}>
          <Shuffle aria-hidden="true" />{words.inviteAnother}
        </button>
      )}
    </div>
  );
}
