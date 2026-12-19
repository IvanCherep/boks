"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Gift } from "lucide-react";
import { ReaderChevronIcon, ReaderCommentsIcon, ReaderHeartIcon, ReaderNextIcon, ReaderPlaneIcon, ReaderUserIcon } from "@/components/boks/reader/reader-icons";
import { feedPath } from "@/lib/boks/reader-address";
import type { MyReaderProfile, ReaderQuest, ReaderQuestGoal } from "@/components/boks/client-types";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { readableBoksError } from "@/lib/boks/errors";
import { houseAvatarSrc, isReaderBackground, readerBackgroundSrc, readerItemName, rewardThumbSrc } from "./catalog";
import { claimReaderQuest, wearReaderAvatar, wearReaderBackground } from "./data";
import { InviteSeries } from "./invite-series";
import { peopleLabel, readerQuestMessages } from "./quest-messages";

const goalIcons = { follows: ReaderUserIcon, likes: ReaderHeartIcon, comments: ReaderCommentsIcon, visits: ReaderUserIcon } as const;
/** Where a goal is reached: the authors to follow, the feed to like and comment in. */
const goalPaths = { follows: "/authors", likes: feedPath, comments: feedPath, visits: feedPath } as const;
const isLadderStep = (quest: ReaderQuest) => quest.id === "guide" || quest.id.startsWith("guide-");

/**
 * Gifts for quests, in the reader's own cabinet (ADR 0018), as the design kit
 * v130 draws the page (`#you/gifts`): «Книжный гурман» with five marks per goal,
 * then the gifts for people who come by the reader's link (5, 30, 100). Every
 * reward here can be earned today; nothing else from the catalogue is shown.
 * Collecting opens the same reveal for an avatar and for a background.
 */
export function ReaderQuests({
  profile,
  likedIds,
  onProfile,
  onEditProfile,
  onOpenCollection,
}: {
  profile: MyReaderProfile;
  /** Boks the reader liked, newest first: their own Series lead the invitation. */
  likedIds: readonly string[];
  onProfile: (profile: MyReaderProfile) => void;
  /** An incomplete profile cannot wear anything yet: the form first. */
  onEditProfile: () => void;
  /** Where the page has «Моя коллекция» next to it. */
  onOpenCollection?: () => void;
}) {
  const words = useMessages(readerQuestMessages);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<ReaderQuest | null>(null);
  const language = useUiLanguage();
  const quests = profile.quests ?? [];
  if (!quests.length) return null;
  const waiting = quests.filter((quest) => quest.done && !quest.claimed).length;
  const earned = quests.filter((quest) => quest.claimed).length;
  const single = quests.filter((quest) => !isLadderStep(quest));
  const ladder = quests.filter(isLadderStep);

  async function claim(quest: ReaderQuest) {
    setBusy(quest.id);
    setFailure(null);
    try {
      onProfile(await claimReaderQuest(quest.id));
      setRevealed({ ...quest, claimed: true });
    } catch (error) {
      setFailure(readableBoksError(error, words.claimFailed));
    } finally {
      setBusy(null);
    }
  }

  async function wear(reward: string) {
    if (!profile.complete) {
      setRevealed(null);
      onEditProfile();
      return;
    }
    setBusy(reward);
    setFailure(null);
    try {
      onProfile(isReaderBackground(reward) ? await wearReaderBackground(profile, reward) : await wearReaderAvatar(profile, reward));
      setRevealed(null);
    } catch (error) {
      setFailure(readableBoksError(error, words.wearFailed));
    } finally {
      setBusy(null);
    }
  }

  const wearing = (reward: string) => (isReaderBackground(reward) ? profile.background : profile.avatar) === reward;
  const status = waiting ? words.waiting(waiting) : words.earned(earned, quests.length);

  return (
    <section className="reader-quests" aria-labelledby="reader-quests-title">
      <header className="reader-subpage__head">
        <h1 id="reader-quests-title">{words.title}</h1>
        {onOpenCollection
          ? <button type="button" className="reader-link" onClick={onOpenCollection}><Gift aria-hidden="true" />{status}<ReaderNextIcon size={18} /></button>
          : <span className="reader-link"><Gift aria-hidden="true" />{status}</span>}
      </header>
      {failure && <p className="reader-quests__failure" role="alert">{failure}</p>}

      {single.map((quest) => (
        <QuestCard key={quest.id} quest={quest} busy={busy} wearing={wearing(quest.reward)} onClaim={claim} onWear={wear} />
      ))}
      {ladder.length > 0 && <FriendsCard steps={ladder} likedIds={likedIds} busy={busy} wearing={wearing} onClaim={claim} onWear={wear} />}

      {revealed && typeof document !== "undefined" && createPortal(
        <Reveal
          reward={revealed.reward}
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

type Actions = {
  busy: string | null;
  onClaim: (quest: ReaderQuest) => void;
  onWear: (reward: string) => void;
};

function QuestCard({ quest, wearing, busy, onClaim, onWear }: { quest: ReaderQuest; wearing: boolean } & Actions) {
  const words = useMessages(readerQuestMessages);
  const language = useUiLanguage();
  const left = quest.goals.map((goal) => ({ key: goal.key, left: Math.max(0, goal.target - goal.count) })).filter((goal) => goal.left > 0);
  const started = quest.goals.some((goal) => goal.count > 0);
  const state = quest.claimed ? "claimed" : quest.done ? "ready" : "open";
  return (
    <article className={`reader-quest reader-quest--${state}`} aria-labelledby={`reader-quest-${quest.id}`}>
      <header>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="reader-quest__art" src={houseAvatarSrc(quest.reward)} alt="" width={120} height={120} />
        <div>
          <small>{words.avatar}</small>
          <h2 id={`reader-quest-${quest.id}`}>{readerItemName(quest.reward, language)}</h2>
          {state === "open" && <p>{started ? words.left(left) : words.task.bookworm}</p>}
          {state === "ready" && <ClaimButton quest={quest} busy={busy} onClaim={onClaim} />}
          {state === "claimed" && <WearLine reward={quest.reward} wearing={wearing} busy={busy} onWear={onWear} />}
        </div>
      </header>
      <ul className="reader-quest__goals">
        {quest.goals.map((goal) => <Goal key={goal.key} goal={goal} label={words.goal[goal.key]} />)}
      </ul>
    </article>
  );
}

/** People by your link: three gifts, the way to invite, and how many have come. */
function FriendsCard({ steps, likedIds, wearing, busy, onClaim, onWear }: {
  steps: ReaderQuest[];
  likedIds: readonly string[];
  wearing: (reward: string) => boolean;
} & Actions) {
  const words = useMessages(readerQuestMessages);
  const language = useUiLanguage();
  const [sharing, setSharing] = useState(false);
  const count = Math.max(...steps.map((step) => step.goals[0]?.count ?? 0));
  const next = steps.find((step) => !step.done);
  const allDone = steps.every((step) => step.claimed);
  return (
    <article className="reader-friends" aria-labelledby="reader-friends-title">
      <header>
        <h2 id="reader-friends-title">{words.ladderTitle}</h2>
        <p>{words.ladderTask}</p>
        <p className="reader-friends__now">{words.cameSoFar(count)}{next ? ` · ${words.toNext(next.goals[0].target - count, readerItemName(next.reward, language))}` : ""}</p>
      </header>
      {!allDone && <button type="button" className="reader-button reader-friends__send" aria-expanded={sharing} onClick={() => setSharing((value) => !value)}><ReaderPlaneIcon size={18} />{words.inviteOpen}</button>}
      {!allDone && sharing && <div className="reader-friends__invite"><InviteSeries likedIds={likedIds} /><p>{words.shareAnywhere}</p></div>}
      <ol>
        {steps.map((step) => {
          const background = isReaderBackground(step.reward);
          const state = step.claimed ? "claimed" : step.done ? "ready" : "open";
          return (
            <li key={step.id} data-state={state}>
              <span className={`reader-friends__art${background ? "" : " is-avatar"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={background ? readerBackgroundSrc(step.reward).thumb : houseAvatarSrc(step.reward)} alt="" decoding="async" />
                {step.claimed && <i aria-hidden="true"><Check /></i>}
              </span>
              <div>
                <p><strong>{peopleLabel(language, step.goals[0]?.target ?? 0)}</strong> · {background ? words.background : words.avatar}</p>
                <h3>{readerItemName(step.reward, language)}</h3>
                <span className="sr-only">{state === "claimed" ? words.stepClaimed : state === "ready" ? words.stepReady : words.stepOpen}</span>
                {state === "ready" && <ClaimButton quest={step} busy={busy} onClaim={onClaim} />}
                {state === "claimed" && <WearLine reward={step.reward} wearing={wearing(step.reward)} busy={busy} onWear={onWear} />}
              </div>
            </li>
          );
        })}
      </ol>
    </article>
  );
}

/** The quests in two lines, for the owner's profile: how far along, and the way in. */
export function ReaderQuestsSummary({ quests, onOpen }: { quests: readonly ReaderQuest[]; onOpen: () => void }) {
  const words = useMessages(readerQuestMessages);
  const language = useUiLanguage();
  const waiting = quests.filter((quest) => quest.done && !quest.claimed).length;
  const earned = quests.filter((quest) => quest.claimed).length;
  const single = quests.find((quest) => !isLadderStep(quest));
  const ladder = quests.filter(isLadderStep);
  return (
    <section className="reader-quests-summary" aria-labelledby="reader-quests-summary">
      <h2 id="reader-quests-summary"><button type="button" className="reader-profile__more" onClick={onOpen}><span>{words.short}</span><small>{waiting ? words.waiting(waiting) : words.earned(earned, quests.length)}<ReaderNextIcon size={20} /></small></button></h2>
      {single && <button type="button" className="reader-quests-summary__row" onClick={onOpen}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={rewardThumbSrc(single.reward)} alt="" width={64} height={64} />
        <span>
          <strong>{readerItemName(single.reward, language)}</strong>
          {single.claimed
            ? <small className="is-done"><Check aria-hidden="true" />{words.stepClaimed}</small>
            : <span className="reader-quests-summary__counts">{single.goals.map((goal) => {
              const Icon = goalIcons[goal.key];
              return <span key={goal.key} className={goal.count >= goal.target ? "is-done" : ""} title={words.goal[goal.key]}><Icon size={17} /><span className="sr-only">{words.goal[goal.key]}: </span>{goal.count}/{goal.target}</span>;
            })}</span>}
        </span>
      </button>}
      {ladder.length > 0 && <button type="button" className="reader-quests-summary__row" onClick={onOpen}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={rewardThumbSrc(ladder[0].reward)} alt="" width={64} height={64} />
        <span><strong>{words.ladderTitle}</strong><small>{words.friendsLead}</small></span>
      </button>}
    </section>
  );
}

function ClaimButton({ quest, busy, onClaim }: { quest: ReaderQuest; busy: string | null; onClaim: (quest: ReaderQuest) => void }) {
  const words = useMessages(readerQuestMessages);
  const background = isReaderBackground(quest.reward);
  return (
    <button type="button" className="reader-button" disabled={busy === quest.id} onClick={() => onClaim(quest)}>
      <Gift aria-hidden="true" />{busy === quest.id ? words.claiming : background ? words.claimBackground : words.claim}
    </button>
  );
}

function WearLine({ reward, wearing, busy, onWear }: { reward: string; wearing: boolean; busy: string | null; onWear: (reward: string) => void }) {
  const words = useMessages(readerQuestMessages);
  const background = isReaderBackground(reward);
  return wearing
    ? <p className="reader-quest__wearing"><Check aria-hidden="true" />{background ? words.backgroundOn : words.wearing}</p>
    : <button type="button" className="reader-button reader-button--soft" disabled={busy === reward} onClick={() => onWear(reward)}>{background ? words.putBackground : words.wear}</button>;
}

/** One goal: its name, a mark for each step, the count; the line leads to where it is done. */
function Goal({ goal, label }: { goal: ReaderQuestGoal; label: string }) {
  const Icon = goalIcons[goal.key];
  const done = goal.count >= goal.target;
  return (
    <li>
      <a href={goalPaths[goal.key]} className={done ? "is-done" : undefined}>
        <span>{label}</span>
        <span className="reader-quest__marks" aria-hidden="true">
          {Array.from({ length: goal.target }, (_, index) => <i key={index} className={index < goal.count ? "is-on" : undefined}><Icon size={20} /></i>)}
        </span>
        <strong>{goal.count}/{goal.target}</strong>
        {done ? <Check aria-hidden="true" /> : <ReaderChevronIcon size={18} />}
      </a>
    </li>
  );
}

/** The moment it is yours: the reward rises in a burst of gold, and can be put on at once. */
function Reveal({ reward, name, busy, onWear, onClose }: { reward: string; name: string; busy: boolean; onWear: () => void; onClose: () => void }) {
  const words = useMessages(readerQuestMessages);
  const background = isReaderBackground(reward);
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
      <div className={`reader-reveal__card${background ? " is-background" : ""}`}>
        <div className="reader-reveal__stage" aria-hidden="true">
          <span className="reader-reveal__rays" />
          {Array.from({ length: 12 }, (_, index) => <span key={index} className="reader-reveal__spark" style={{ ["--i" as string]: index }} />)}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {background ? <img className="reader-reveal__scene" src={readerBackgroundSrc(reward).tall} alt="" /> : <img src={houseAvatarSrc(reward)} alt="" width={168} height={168} />}
        </div>
        <p className="reader-reveal__eyebrow">{background ? words.revealBackground : words.revealEyebrow}</p>
        <h2 id="reader-reveal-title">{words.revealTitle(name)}</h2>
        <button type="button" className="reader-button reader-reveal__wear" autoFocus disabled={busy} onClick={onWear}>{background ? words.putBackgroundNow : words.wearNow}</button>
        <button type="button" className="reader-reveal__later" onClick={onClose}>{words.later}</button>
      </div>
    </div>
  );
}
