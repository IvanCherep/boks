"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Gift, Heart, Lock, MessageCircle, Send, UserPlus, Users } from "lucide-react";
import type { MyReaderProfile, ReaderQuest, ReaderQuestGoal } from "@/components/boks/client-types";
import { ShareLinkPair } from "@/components/boks/share/share-link-pair";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { readableBoksError } from "@/lib/boks/errors";
import { bokShareUrl, homeShareUrl } from "@/lib/boks/share-link";
import { houseAvatarSrc, isReaderBackground, readerBackgroundSrc, readerItemName } from "./catalog";
import { claimReaderQuest, wearReaderAvatar, wearReaderBackground } from "./data";
import { peopleLabel, readerQuestMessages } from "./quest-messages";

const goalIcons = { follows: UserPlus, likes: Heart, comments: MessageCircle, visits: Users } as const;
const isLadderStep = (quest: ReaderQuest) => quest.id === "guide" || quest.id.startsWith("guide-");

/**
 * Gifts for quests, in the reader's own cabinet (ADR 0018). Two cards: the
 * «Книжный гурман» with five pips per goal, and the ladder of people brought
 * by the reader's link (5 → the star, 30 → a background, 100 → another),
 * every reward shown in full colour on the way so the next one pulls.
 * Collecting opens the same reveal for an avatar and for a background.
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

  return (
    <section className="reader-quests" aria-labelledby="reader-quests-title">
      <div className="reader-quests__head">
        <h2 id="reader-quests-title"><Gift aria-hidden="true" />{words.title}</h2>
        <span>{waiting ? words.waiting(waiting) : words.earned(earned, quests.length)}</span>
      </div>

      {single.map((quest) => (
        <QuestCard key={quest.id} quest={quest} busy={busy} wearing={wearing(quest.reward)} onClaim={claim} onWear={wear} />
      ))}
      {ladder.length > 0 && <LadderCard steps={ladder} shareBok={shareBok} busy={busy} wearing={wearing} onClaim={claim} onWear={wear} />}
      {failure && <p className="reader-quests__failure" role="alert">{failure}</p>}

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
  const left = quest.goals.reduce((sum, goal) => sum + Math.max(0, goal.target - goal.count), 0);
  const state = quest.claimed ? "claimed" : quest.done ? "ready" : "open";
  return (
    <article className={`reader-quest reader-quest--${state}`} aria-labelledby={`reader-quest-${quest.id}`}>
      <div className="reader-quest__prize" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={houseAvatarSrc(quest.reward)} alt="" width={96} height={96} />
        {state === "claimed" && <i className="reader-quest__got"><Check /></i>}
      </div>
      <div className="reader-quest__body">
        <h3 id={`reader-quest-${quest.id}`}>{readerItemName(quest.reward, language)}</h3>
        <p className="reader-quest__task">{words.task.bookworm}</p>
        <ul className="reader-quest__goals">
          {quest.goals.map((goal) => <Goal key={goal.key} goal={goal} label={words.goal[goal.key]} />)}
        </ul>
        {state === "open" && <p className="reader-quest__left">{words.left(left)}</p>}
        {state === "ready" && <ClaimButton quest={quest} busy={busy} onClaim={onClaim} />}
        {state === "claimed" && <WearLine reward={quest.reward} wearing={wearing} busy={busy} onWear={onWear} />}
      </div>
    </article>
  );
}

/**
 * People by your link, as one road with three stops. The bar fills by stops
 * (each third of the road is one stretch: 0→5, 5→30, 30→100), so the first
 * stretch moves visibly with the very first visitor.
 */
function LadderCard({ steps, shareBok, wearing, busy, onClaim, onWear }: {
  steps: ReaderQuest[];
  shareBok: { id: string; title: string } | null;
  wearing: (reward: string) => boolean;
} & Actions) {
  const words = useMessages(readerQuestMessages);
  const language = useUiLanguage();
  const [sharing, setSharing] = useState(false);
  const targets = steps.map((step) => step.goals[0]?.target ?? 0);
  const count = Math.max(...steps.map((step) => step.goals[0]?.count ?? 0));
  const next = steps.find((step) => !step.done);
  const ready = steps.filter((step) => step.done && !step.claimed);
  const allDone = steps.every((step) => step.claimed);
  // Where the bar ends: each stop is an equal share of the road.
  const share = 1 / targets.length;
  let filled = 0;
  targets.forEach((target, index) => {
    const from = index === 0 ? 0 : targets[index - 1];
    filled += share * Math.min(1, Math.max(0, (count - from) / (target - from)));
  });
  const shareUrl = typeof window === "undefined" ? "" : shareBok ? bokShareUrl({ id: shareBok.id }, window.location.origin) : homeShareUrl(window.location.origin);
  const state = ready.length ? "ready" : allDone ? "claimed" : "open";

  return (
    <article className={`reader-quest reader-ladder reader-quest--${state === "claimed" ? "done-ladder" : state}`} aria-labelledby="reader-ladder-title">
      <div className="reader-ladder__head">
        <h3 id="reader-ladder-title">{words.ladderTitle}</h3>
        <p className="reader-quest__task">{words.ladderTask}</p>
      </div>

      <div className="reader-ladder__road">
        <div className="reader-ladder__track" aria-hidden="true"><span style={{ width: `${Math.round(filled * 1000) / 10}%` }} /></div>
        <ol className="reader-ladder__stops">
          {steps.map((step, index) => {
            const target = targets[index];
            const background = isReaderBackground(step.reward);
            const stepState = step.claimed ? "claimed" : step.done ? "ready" : "open";
            const name = readerItemName(step.reward, language);
            return (
              <li key={step.id} className={`reader-ladder__stop reader-ladder__stop--${stepState}${background ? " is-background" : ""}`}>
                <span className="reader-ladder__prize" aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={background ? readerBackgroundSrc(step.reward).thumb : houseAvatarSrc(step.reward, "small")} alt="" />
                  {stepState === "claimed" ? <i className="reader-ladder__mark is-got"><Check /></i> : stepState === "open" ? <i className="reader-ladder__mark"><Lock /></i> : null}
                </span>
                <strong>{peopleLabel(language, target)}</strong>
                <small translate="no">{name}</small>
                <span className="sr-only">{stepState === "claimed" ? words.stepClaimed : stepState === "ready" ? words.stepReady : words.stepOpen}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <p className="reader-ladder__now">
        <Users aria-hidden="true" />
        <span>{words.cameSoFar(count)}{next && !ready.length ? <> · <em>{words.toNext(next.goals[0].target - count, readerItemName(next.reward, language))}</em></> : null}</span>
      </p>

      {ready.map((step) => <ClaimButton key={step.id} quest={step} busy={busy} onClaim={onClaim} />)}

      {steps.filter((step) => step.claimed).length > 0 && (
        <div className="reader-ladder__owned">
          {steps.filter((step) => step.claimed).map((step) => (
            <WearLine key={step.id} reward={step.reward} wearing={wearing(step.reward)} busy={busy} onWear={onWear} named />
          ))}
        </div>
      )}

      {!allDone && (
        <div className="reader-quest__share">
          {!sharing
            ? <button type="button" className="reader-quest__share-open" onClick={() => setSharing(true)}><Send aria-hidden="true" />{shareBok ? words.shareBok(shareBok.title) : words.shareBoks}</button>
            : <ShareLinkPair url={shareUrl} caption={false} share={{ title: shareBok?.title ?? "boks" }} />}
          <p>{words.shareAnywhere}</p>
        </div>
      )}
    </article>
  );
}

function ClaimButton({ quest, busy, onClaim }: { quest: ReaderQuest; busy: string | null; onClaim: (quest: ReaderQuest) => void }) {
  const words = useMessages(readerQuestMessages);
  const background = isReaderBackground(quest.reward);
  return (
    <button type="button" className="reader-quest__claim" disabled={busy === quest.id} onClick={() => onClaim(quest)}>
      <Gift aria-hidden="true" />{busy === quest.id ? words.claiming : background ? words.claimBackground : words.claim}
    </button>
  );
}

function WearLine({ reward, wearing, busy, onWear, named = false }: { reward: string; wearing: boolean; busy: string | null; onWear: (reward: string) => void; named?: boolean }) {
  const words = useMessages(readerQuestMessages);
  const language = useUiLanguage();
  const background = isReaderBackground(reward);
  const name = named ? `«${readerItemName(reward, language)}»: ` : "";
  return wearing
    ? <p className="reader-quest__wearing"><Check aria-hidden="true" />{name}{background ? words.backgroundOn : named ? words.wearingNamed : words.wearing}</p>
    : <button type="button" className="reader-quest__wear" disabled={busy === reward} onClick={() => onWear(reward)}>{named ? `${background ? words.putBackground : words.wear} «${readerItemName(reward, language)}»` : background ? words.putBackground : words.wear}</button>;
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
        <button type="button" className="reader-quest__claim reader-reveal__wear" autoFocus disabled={busy} onClick={onWear}>{background ? words.putBackgroundNow : words.wearNow}</button>
        <button type="button" className="reader-reveal__later" onClick={onClose}>{words.later}</button>
      </div>
    </div>
  );
}
