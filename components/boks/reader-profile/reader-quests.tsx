"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Gift, Heart, MessageCircle, Send, UserPlus, Users } from "lucide-react";
import type { MyReaderProfile, ReaderQuest, ReaderQuestGoal } from "@/components/boks/client-types";
import { ShareLinkPair } from "@/components/boks/share/share-link-pair";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { readableBoksError } from "@/lib/boks/errors";
import { bokShareUrl, homeShareUrl } from "@/lib/boks/share-link";
import { houseAvatarSrc, readerItemName } from "./catalog";
import { claimReaderQuest, wearReaderAvatar } from "./data";
import { readerQuestMessages } from "./quest-messages";

const goalIcons = { follows: UserPlus, likes: Heart, comments: MessageCircle, visits: Users } as const;

/**
 * Gifts for quests, in the reader's own cabinet (ADR 0018): the avatar first,
 * big and in full colour, so the reader sees what they are playing for; then
 * what is left to do as five pips per goal; then one action. Nothing to read
 * twice, nothing to guess.
 */
export function ReaderQuests({
  profile,
  shareBok,
  onProfile,
  onEditProfile,
}: {
  profile: MyReaderProfile;
  /** A bok the reader liked, to share from here; without one, boks itself. */
  shareBok: { id: string; title: string } | null;
  onProfile: (profile: MyReaderProfile) => void;
  /** An incomplete profile cannot wear anything yet: the form first. */
  onEditProfile: () => void;
}) {
  const words = useMessages(readerQuestMessages);
  const language = useUiLanguage();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<ReaderQuest | null>(null);
  const [sharing, setSharing] = useState(false);
  const quests = profile.quests ?? [];
  if (!quests.length) return null;
  const waiting = quests.filter((quest) => quest.done && !quest.claimed).length;
  const earned = quests.filter((quest) => quest.claimed).length;

  async function claim(quest: ReaderQuest) {
    setBusy(quest.id);
    setFailure(null);
    try {
      const next = await claimReaderQuest(quest.id);
      onProfile(next);
      setRevealed({ ...quest, claimed: true });
    } catch (error) {
      setFailure(readableBoksError(error, words.claimFailed));
    } finally {
      setBusy(null);
    }
  }

  async function wear(avatar: string) {
    if (!profile.complete) {
      setRevealed(null);
      onEditProfile();
      return;
    }
    setBusy(avatar);
    setFailure(null);
    try {
      onProfile(await wearReaderAvatar(profile, avatar));
      setRevealed(null);
    } catch (error) {
      setFailure(readableBoksError(error, words.wearFailed));
    } finally {
      setBusy(null);
    }
  }

  const shareUrl = typeof window === "undefined" ? "" : shareBok ? bokShareUrl({ id: shareBok.id }, window.location.origin) : homeShareUrl(window.location.origin);

  return (
    <section className="reader-quests" aria-labelledby="reader-quests-title">
      <div className="reader-quests__head">
        <h2 id="reader-quests-title"><Gift aria-hidden="true" />{words.title}</h2>
        <span>{waiting ? words.waiting(waiting) : words.earned(earned, quests.length)}</span>
      </div>

      {quests.map((quest) => {
        const wearing = profile.avatar === quest.reward;
        const left = quest.goals.reduce((sum, goal) => sum + Math.max(0, goal.target - goal.count), 0);
        const state = quest.claimed ? "claimed" : quest.done ? "ready" : "open";
        return (
          <article key={quest.id} className={`reader-quest reader-quest--${state}`} aria-labelledby={`reader-quest-${quest.id}`}>
            <div className="reader-quest__prize" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={houseAvatarSrc(quest.reward)} alt="" width={96} height={96} />
              {state === "claimed" && <i className="reader-quest__got"><Check /></i>}
            </div>
            <div className="reader-quest__body">
              <h3 id={`reader-quest-${quest.id}`}>{readerItemName(quest.reward, language)}</h3>
              <p className="reader-quest__task">{words.task[quest.id]}</p>
              <ul className="reader-quest__goals">
                {quest.goals.map((goal) => <Goal key={goal.key} goal={goal} label={words.goal[goal.key]} />)}
              </ul>
              {state === "open" && <p className="reader-quest__left">{words.left(left)}</p>}
              {state === "ready" && (
                <button type="button" className="reader-quest__claim" disabled={busy === quest.id} onClick={() => void claim(quest)}>
                  <Gift aria-hidden="true" />{busy === quest.id ? words.claiming : words.claim}
                </button>
              )}
              {state === "claimed" && (wearing
                ? <p className="reader-quest__wearing"><Check aria-hidden="true" />{words.wearing}</p>
                : <button type="button" className="reader-quest__wear" disabled={busy === quest.reward} onClick={() => void wear(quest.reward)}>{words.wear}</button>)}
              {quest.id === "guide" && state === "open" && (
                <div className="reader-quest__share">
                  {!sharing
                    ? <button type="button" className="reader-quest__share-open" onClick={() => setSharing(true)}><Send aria-hidden="true" />{shareBok ? words.shareBok(shareBok.title) : words.shareBoks}</button>
                    : <ShareLinkPair url={shareUrl} caption={false} share={{ title: shareBok?.title ?? "boks" }} />}
                  <p>{words.shareAnywhere}</p>
                </div>
              )}
            </div>
          </article>
        );
      })}
      {failure && <p className="reader-quests__failure" role="alert">{failure}</p>}

      {revealed && typeof document !== "undefined" && createPortal(
        <Reveal
          quest={revealed}
          name={readerItemName(revealed.reward, language)}
          busy={busy === revealed.reward}
          onWear={() => void wear(revealed.reward)}
          onClose={() => setRevealed(null)}
        />,
        document.body,
      )}
    </section>
  );
}

function Goal({ goal, label }: { goal: ReaderQuestGoal; label: string }) {
  const Icon = goalIcons[goal.key];
  const done = goal.count >= goal.target;
  return (
    <li className={done ? "is-done" : ""}>
      <Icon aria-hidden="true" />
      <span className="reader-quest__goal-label">{label}</span>
      <span className="reader-quest__pips" aria-hidden="true">
        {Array.from({ length: goal.target }, (_, index) => <i key={index} className={index < goal.count ? "is-on" : ""} />)}
      </span>
      <span className="reader-quest__count">{goal.count}/{goal.target}</span>
    </li>
  );
}

/** The moment it is yours: the avatar rises in a burst of gold, and can be put on at once. */
function Reveal({ quest, name, busy, onWear, onClose }: { quest: ReaderQuest; name: string; busy: boolean; onWear: () => void; onClose: () => void }) {
  const words = useMessages(readerQuestMessages);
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
  return (
    <div className="reader-reveal" role="dialog" aria-modal="true" aria-labelledby="reader-reveal-title"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onPointerDown={(event) => event.stopPropagation()} onTouchStart={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
      <div className="reader-reveal__card">
        <div className="reader-reveal__stage" aria-hidden="true">
          <span className="reader-reveal__rays" />
          {Array.from({ length: 12 }, (_, index) => <span key={index} className="reader-reveal__spark" style={{ ["--i" as string]: index }} />)}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={houseAvatarSrc(quest.reward)} alt="" width={168} height={168} />
        </div>
        <p className="reader-reveal__eyebrow">{words.revealEyebrow}</p>
        <h2 id="reader-reveal-title">{words.revealTitle(name)}</h2>
        <button type="button" className="reader-quest__claim reader-reveal__wear" autoFocus disabled={busy} onClick={onWear}>{words.wearNow}</button>
        <button type="button" className="reader-reveal__later" onClick={onClose}>{words.later}</button>
      </div>
    </div>
  );
}
