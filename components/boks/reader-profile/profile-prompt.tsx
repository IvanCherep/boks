"use client";

import { useEffect, useRef, useState } from "react";
import type { BoksUserContext, MyReaderProfile } from "@/components/boks/client-types";
import { useMessages } from "@/components/boks/ui-language";
import { houseAvatarSrc, readerAvatars } from "./catalog";
import { readerProfileMessages } from "./messages";
import { ReaderProfileEditor } from "./profile-editor";

/**
 * How the reader meets their profile, outside comments and the You page.
 *
 * - A new account (`readerProfile.required`) gets the form at once, before
 *   reading on: it is the last step of signing up.
 * - An older account without a name gets one quiet card, once, at a calm
 *   moment: nothing else open, and either not mid-text (the cover, the
 *   ending) or just moved on to another bok - on a wide screen the text is
 *   always beside the cover, so the move is the only pause there is. "Later" is final for this
 *   device; the You page and the comments keep inviting without interrupting.
 */
const invitedKey = (userId: string) => `boks-reader-profile-invited:${userId}`;

function alreadyInvited(userId: string) {
  try {
    return window.localStorage.getItem(invitedKey(userId)) === "1";
  } catch {
    return false;
  }
}

function rememberInvited(userId: string) {
  try {
    window.localStorage.setItem(invitedKey(userId), "1");
  } catch {
    // Without storage the card may come back next visit; that is all.
  }
}

export function ReaderProfilePrompt({
  user,
  calm,
  idle = false,
  storyKey = null,
  onSaved,
  onSignOut,
  onOpenChange,
}: {
  user: BoksUserContext | null;
  /** Nothing else on screen and nobody mid-bok: the moment a card may appear. */
  calm: boolean;
  /** Nothing else on screen, whatever the reading phase. */
  idle?: boolean;
  /** The bok on screen; a change to another one is a pause too. */
  storyKey?: string | null;
  onSaved: (profile: MyReaderProfile) => void;
  onSignOut: () => void;
  /** So the reader can hold its gestures while the prompt is up. */
  onOpenChange?: (open: boolean) => void;
}) {
  const words = useMessages(readerProfileMessages);
  const account = user && !user.isAnonymous && !user.bannedAt ? user : null;
  const profile = account?.readerProfile ?? null;
  const required = Boolean(profile?.required);
  const invitable = Boolean(account?.userId && profile && !profile.complete && !profile.required);
  const [card, setCard] = useState(false);
  const [editing, setEditing] = useState(false);
  const firstStory = useRef<string | null>(null);
  const [movedOn, setMovedOn] = useState(false);
  useEffect(() => {
    if (!storyKey) return;
    if (firstStory.current === null) firstStory.current = storyKey;
    else if (storyKey !== firstStory.current) setMovedOn(true);
  }, [storyKey]);
  const moment = calm || (idle && movedOn);

  useEffect(() => {
    if (!invitable || !moment || card || editing || !account?.userId) return;
    if (alreadyInvited(account.userId)) return;
    // A moment's pause, so the card does not land on the same frame as a swipe.
    const timer = window.setTimeout(() => setCard(true), 1200);
    return () => window.clearTimeout(timer);
  }, [invitable, moment, card, editing, account?.userId]);

  // Completed elsewhere (comments, the You page): nothing left to ask.
  const showCard = card && invitable;
  const showEditor = required || (editing && invitable);
  const open = showCard || showEditor;
  useEffect(() => { onOpenChange?.(open); }, [open, onOpenChange]);

  function later() {
    if (account?.userId) rememberInvited(account.userId);
    setCard(false);
    setEditing(false);
  }

  if (!account) return null;

  if (showEditor) {
    return (
      <ReaderProfileEditor
        handle={account.handle}
        profile={profile}
        mode={required ? "welcome" : "invite"}
        onSaved={(saved) => { if (account.userId) rememberInvited(account.userId); setEditing(false); setCard(false); onSaved(saved); }}
        onClose={required ? undefined : later}
        onSignOut={required ? onSignOut : undefined}
      />
    );
  }

  if (!showCard) return null;
  return (
    <div className="reader-profile-invite-scrim" onClick={(event) => { if (event.target === event.currentTarget) later(); }}
      onKeyDown={(event) => { event.stopPropagation(); if (event.key === "Escape") later(); }}>
      <aside className="reader-profile-invite" role="dialog" aria-modal="true" aria-labelledby="reader-profile-invite-title">
        <div className="reader-profile-invite__faces" aria-hidden="true">
          {readerAvatars.slice(0, 4).map((avatar) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={avatar.id} src={houseAvatarSrc(avatar.id, "small")} alt="" width={52} height={52} />
          ))}
        </div>
        <span className="reader-profile-invite__badge">{words.newBadge}</span>
        <h2 id="reader-profile-invite-title">{words.profileCardTitle}</h2>
        <p>{words.inviteLead}</p>
        <div className="reader-profile-invite__actions">
          <button type="button" className="reader-profile-invite__go" autoFocus onClick={() => { setCard(false); setEditing(true); }}>{words.commentGateButton}</button>
          <button type="button" className="reader-profile-invite__later" onClick={later}>{words.later}</button>
        </div>
      </aside>
    </div>
  );
}
