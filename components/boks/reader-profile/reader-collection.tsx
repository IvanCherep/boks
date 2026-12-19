"use client";

import { useState } from "react";
import type { MyReaderProfile } from "@/components/boks/client-types";
import { ReaderNextIcon } from "@/components/boks/reader/reader-icons";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { readableBoksError } from "@/lib/boks/errors";
import { Check, Gift, PenLine } from "lucide-react";
import { initialsAvatar, readerBackgroundSrc } from "./catalog";
import { wearReaderAvatar, wearReaderBackground } from "./data";
import { readerProfileMessages } from "./messages";
import { readerQuestMessages } from "./quest-messages";
import { ReaderAvatar } from "./reader-avatar";
import { avatarChoices, backgroundChoices } from "./wardrobe";

/**
 * «Моя коллекция» (design kit v130, `#you/collection`): the avatars and
 * backgrounds this reader holds, and only those. One press puts an item on.
 * What can still be earned is the quests' business, one link below.
 */
export function ReaderCollection({ handle, profile, onProfile, onEdit, onQuests }: {
  handle: string;
  profile: MyReaderProfile;
  onProfile: (profile: MyReaderProfile) => void;
  onEdit: () => void;
  onQuests?: () => void;
}) {
  const words = useMessages(readerProfileMessages);
  const questWords = useMessages(readerQuestMessages);
  const language = useUiLanguage();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState("");
  const avatars = avatarChoices(profile, words, language);
  const backgrounds = backgroundChoices(profile, words, language);
  const worn = profile.avatar ?? initialsAvatar;

  async function put(key: string, change: () => Promise<MyReaderProfile>) {
    // The form first: a profile without a name cannot be saved.
    if (!profile.complete) { onEdit(); return; }
    setBusy(key);
    setFailure("");
    try {
      onProfile(await change());
    } catch (error) {
      setFailure(readableBoksError(error, questWords.wearFailed));
    } finally {
      setBusy(null);
    }
  }

  const option = (key: string, label: string, on: boolean, change: () => Promise<MyReaderProfile>, art: React.ReactNode) => (
    <li key={key}>
      <button type="button" aria-pressed={on} aria-label={on ? `${label}: ${words.collectionNow}` : words.collectionWear(label)} disabled={busy !== null && busy !== key} aria-busy={busy === key || undefined}
        onClick={() => { if (!on && !busy) void put(key, change); }}>
        <span className="reader-collection__art">{art}{on && <i aria-hidden="true"><Check /></i>}</span>
        <span>{label}</span>
      </button>
    </li>
  );

  return (
    <section className="reader-collection" aria-labelledby="reader-collection-title">
      <header className="reader-subpage__head">
        <h1 id="reader-collection-title">{words.collection}</h1>
        <button type="button" className="reader-collection__edit" onClick={onEdit}><PenLine aria-hidden="true" />{words.edit}</button>
      </header>
      {failure && <p className="reader-quests__failure" role="alert">{failure}</p>}
      <div className="reader-collection__groups">
        <section className="reader-collection__group">
          <h2>{words.collectionAvatars}</h2>
          <ul>
            {avatars.map(({ id, label }) => option(`avatar-${id}`, label, worn === id, () => wearReaderAvatar(profile, id),
              <ReaderAvatar size="large" look={{ handle, displayName: profile.displayName, avatar: id, photoVersion: profile.authorPhotoVersion }} />))}
          </ul>
        </section>
        {backgrounds.length > 0 && <section className="reader-collection__group reader-collection__group--backgrounds">
          <h2>{words.collectionBackgrounds}</h2>
          <ul>
            {backgrounds.map(({ id, label }) => option(`background-${id ?? "none"}`, label, (profile.background ?? null) === id, () => wearReaderBackground(profile, id),
              // eslint-disable-next-line @next/next/no-img-element
              id ? <img src={readerBackgroundSrc(id).thumb} alt="" loading="lazy" decoding="async" /> : null))}
          </ul>
        </section>}
      </div>
      {onQuests && <button type="button" className="reader-link" onClick={onQuests}><Gift aria-hidden="true" />{words.collectionGifts}<ReaderNextIcon size={18} /></button>}
    </section>
  );
}
