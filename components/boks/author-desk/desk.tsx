"use client";

import { AuthorLetterSwitch } from "../notifications/author-letter-switch";
import { authorShareLabel } from "@/lib/boks/share-link";

import "@/app/author-desk.css";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  blankWork,
  canQueue,
  isStale,
  textMinimum,
  materialKinds,
  newId,
  pinsByPart,
  plan,
  plannedWeeks,
  readingSeconds,
  lengthProblem,
  workMinutes,
  resendCheck,
  revisionDays,
  stageOf,
  stages,
  withHistory,
  type Material,
  type MaterialKind,
  type Stage,
  type Work,
} from "@/lib/boks/author-desk/workflow";
import { maxBokCharacters } from "@/lib/boks/contracts";
import { minutesOrDefault, minutesWord, textLimitSeconds, tooLongNote } from "@/lib/boks/author/length";
import { durationProblem, fileProblem, useDesk, useTakes, type Desk, type DeskStatus } from "./store";
import { Teleprompter } from "./teleprompter";
import { ShareBlock, shareDeadline, shareMarker, useShareLinks } from "./share-links";
import { AgreementCard, useMyAgreement } from "@/components/boks/author-cabinet/agreement-card";
import { OpenPage, StartPath } from "./start-path";
import { chooseTake, uploadTake } from "@/components/boks/author-cabinet/voice-data";
import { loadMyAuthorSpace, markMyMessagesSeen, sendMyMessage, type SpaceMessage } from "@/components/boks/author-spaces/data";
import { voiceFingerprint } from "@/lib/boks/author/voice/rules";
import { MusicCreditField } from "@/components/boks/author-desk/music-credit";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { deskWords, historyCodes, historyLine, type DeskWords } from "./desk-messages";
import { ItalicText } from "@/components/boks/italic-text";
import { stripItalic } from "@/lib/boks/italic";
import { ItalicButton, useItalicField } from "@/components/boks/italic-editing";

/* The Workshop's words live in `desk-messages.ts`, English and Russian side by side. */

type Route = { work: null; studio?: boolean } | { work: string; step: Stage };

function readRoute(): Route {
  const hash = typeof window === "undefined" ? "" : window.location.hash;
  const match = /^#w\/([^/]+)\/(\w+)$/.exec(hash);
  if (match) {
    // Older links named five rooms; the first two now live inside «Текст».
    const step = match[2] === "idea" || match[2] === "materials" ? "text" : match[2];
    if ((stages as readonly string[]).includes(step)) return { work: match[1], step: step as Stage };
  }
  if (hash === "#studio") return { work: null, studio: true };
  return { work: null };
}

/** «на этой неделе», «на следующей неделе», «около 30 ноября»; "this week", "next week", "around November 30". */
function weekLabel(date: Date | undefined, t: DeskWords) {
  if (!date) return "";
  const now = new Date();
  const thisWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const weeks = Math.round((date.getTime() - thisWeek.getTime()) / (7 * 86_400_000));
  if (weeks <= 0) return t.thisWeek;
  if (weeks === 1) return t.nextWeek;
  return t.around(date, date.getFullYear() === now.getFullYear());
}

function duration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, "0")}`;
}

/** The line a card shows: the first one with words in it, not a chapter number. */
function firstLine(text: string) {
  return stripItalic(text).split("\n").map((line) => line.trim()).find((line) => line.length > 3 && !/^[IVXLC]+\.?$/.test(line)) ?? "";
}

/** The queue as it stands: what is being drawn now, the order, the planned weeks, this year's allowance. */
function useQueue(desk: Desk) {
  const t = useMessages(deskWords);
  const works = desk.state?.works ?? [];
  const queue = desk.state?.queue ?? [];
  const year = new Date().getFullYear();
  const making = works.filter((work) => work.editors.step === "production" && !work.editors.revising);
  const revising = works.filter((work) => work.editors.step === "production" && work.editors.revising);
  const ready = works.filter((work) => work.editors.step === "approval");
  const used = desk.state?.plan.usedThisYear ?? 0;
  const usedByYear: Record<number, number> = { [year]: used };
  // Our authors have no yearly limit (perYear null); paid ones have their tariff's.
  const perYear = desk.state ? desk.state.plan.perYear : plan.perYear;
  const planned = plannedWeeks({ queue, busyThisWeek: making.length, today: new Date(), usedByYear, perYear: perYear ?? Infinity });
  const byId = new Map(works.map((work) => [work.id, work]));
  const author = desk.state?.author;
  const pace: "weekly" | "after-payment" | "batch" = author?.awaitingPayment
    ? "after-payment"
    : author?.billing === "paid" && author.pageStatus === "published"
      ? "weekly"
      : "batch";
  return {
    making,
    revising,
    ready,
    queue: queue.map((id) => byId.get(id)).filter((work): work is Work => !!work),
    planned,
    used,
    perYear,
    year,
    planFor: (ids: string[]) => plannedWeeks({ queue: ids, busyThisWeek: making.length, today: new Date(), usedByYear, perYear: perYear ?? Infinity }),
    /**
     * When a queued text is due, in words. Week by week only for a paid
     * author whose page is open and paid for; before the payment it waits for
     * it; the first Series of a closed page, and our authors' Series, come when
     * the editors make them (no week promised).
     */
    pace,
    whenDue: (date: Date | undefined) => (pace === "weekly" ? weekLabel(date, t) : pace === "after-payment" ? t.afterPayment : t.nextSeries),
  };
}

function useStatus(work: Work, desk: Desk) {
  const t = useMessages(deskWords);
  const { queue, planned, whenDue } = useQueue(desk);
  const step = work.editors.step;
  if (!step && work.outcome?.kind === "declined") return t.statusDeclined;
  if (!step && work.outcome?.kind === "changes") return t.statusChanges;
  if (work.shelved && !step) return t.statusShelved;
  if (step === "published") return t.statusPublished(work.editors.publishedAt ? t.when(work.editors.publishedAt) : "");
  if (step === "approval") return t.statusReady;
  if (step === "production") return work.editors.revising ? t.statusRevising(revisionDays) : t.statusDrawing;
  if (step === "queued") {
    const place = queue.findIndex((item) => item.id === work.id) + 1;
    return t.statusQueued(place, whenDue(planned.get(work.id)));
  }
  if (stageOf(work) === "voice") {
    const chosen = work.takes.find((take) => take.id === work.chosenTake);
    if (chosen && isStale(chosen, work.text)) return t.statusStale;
    return chosen ? t.statusRecorded : t.statusNeedsVoice;
  }
  return work.text.trim() ? t.statusDraft : t.statusNew;
}

export function AuthorDesk() {
  const t = useMessages(deskWords);
  const desk = useDesk();
  const [route, setRoute] = useState<Route>({ work: null });
  const [support, setSupport] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [unread, setUnread] = useState(0);
  // The editors' unread messages, checked with each load of the Workshop.
  const loads = desk.loads;
  useEffect(() => {
    if (!loads || support) return;
    let alive = true;
    loadMyAuthorSpace()
      .then((page) => {
        if (alive) setUnread(page.unread ?? 0);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [loads, support]);
  useEffect(() => {
    const sync = () => {
      // «Напишите редакции» from «Договор и оплаты»: /author/desk#support opens the messages.
      if (window.location.hash === "#support") {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
        setRoute(readRoute());
        setSupport(true);
        return;
      }
      setRoute(readRoute());
      // A link away closes whatever was open over the page.
      setSupport(false);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  // Read after hydration: the server has no localStorage.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (!window.localStorage.getItem(welcomeKey)) setWelcome(true);
      } catch {
        /* no storage: no welcome */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const go = (hash: string) => {
    window.location.hash = hash;
    window.scrollTo({ top: 0 });
  };

  if (desk.status !== "ready" || !desk.state) return <DeskGate status={desk.status} problem={desk.problem} onRetry={() => void desk.refresh()} />;
  const work = route.work ? desk.state.works.find((item) => item.id === route.work) : null;

  return (
    <main className="acab desk">
      <header className="desk-top">
        <a href="#" className="desk-brand" onClick={(event) => (event.preventDefault(), go(""))}>
          boks <span>{t.workshop}</span>
        </a>
        <nav className="desk-top-links">
          <a href="/author#my-page">{t.myPage}</a>
          <a href="/author#card">{t.card}</a>
          <a href="/author#books">{t.books}</a>
          <button type="button" onClick={() => setSupport(true)}>
            {t.writeEditors}{unread ? <b className="desk-badge">{unread}</b> : null}
          </button>
        </nav>
      </header>
      {desk.problem ? (
        <div className="desk-problem" role="alert">
          <span>{desk.problem}</span>
          <button type="button" className="desk-x" aria-label={t.close} onClick={desk.clearProblem}>
            ×
          </button>
        </div>
      ) : null}
      {route.work && !work ? (
        <div className="desk-work">
          <div className="desk-empty">
            <h3>{t.noText}</h3>
            <p>{t.noTextBody}</p>
            <a className="desk-btn desk-btn-ink" href="#" onClick={(event) => (event.preventDefault(), go(""))}>
              {t.toWorkshop}
            </a>
          </div>
        </div>
      ) : work && route.work ? (
        <WorkScreen key={work.id} work={work} step={(route as { step: Stage }).step} go={go} desk={desk} />
      ) : (
        <Home desk={desk} go={go} onHelp={() => setWelcome(true)} />
      )}
      {support ? (
        <SupportSheet
          desk={desk}
          onClose={() => {
            setSupport(false);
            setUnread(0);
          }}
        />
      ) : null}
      {welcome ? (
        <Welcome
          perYear={desk.state.plan.perYear}
          partner={desk.state.author.billing !== "paid"}
          onClose={() => {
            setWelcome(false);
            try {
              window.localStorage.setItem(welcomeKey, "1");
            } catch {
              /* fine */
            }
          }}
        />
      ) : null}
    </main>
  );
}

/** Before the Workshop can open: loading, signed out, not one of the invited authors, or a failure. */
function DeskGate({ status, problem, onRetry }: { status: DeskStatus; problem: string; onRetry: () => void }) {
  const t = useMessages(deskWords);
  return (
    <main className="acab desk">
      <header className="desk-top">
        <a href="/author" className="desk-brand">
          boks <span>{t.workshop}</span>
        </a>
      </header>
      <div className="desk-home">
        {status === "loading" ? (
          <div className="desk-loading" aria-busy="true" aria-label={t.loadingWorkshop}>
            <span />
            <span />
            <span />
          </div>
        ) : (
          <div className="desk-empty">
            {status === "signed-out" ? (
              <>
                <h3>{t.signInTitle}</h3>
                <p>{t.signInBody}</p>
                <a className="desk-btn desk-btn-red" href="/author">
                  {t.signIn}
                </a>
              </>
            ) : status === "not-author" ? (
              <>
                <h3>{t.notAuthorTitle}</h3>
                <p>{t.notAuthorBody}</p>
                <a className="desk-btn desk-btn-ink" href="/author">
                  {t.toCabinet}
                </a>
              </>
            ) : (
              <>
                <h3>{t.failedTitle}</h3>
                <p>{problem || t.checkConnection}</p>
                <button type="button" className="desk-btn desk-btn-red" onClick={onRetry}>
                  {t.tryAgain}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Home                                                               */
/* ------------------------------------------------------------------ */

function Home({ desk, go, onHelp }: { desk: Desk; go: (hash: string) => void; onHelp: () => void }) {
  const t = useMessages(deskWords);
  const language = useUiLanguage();
  const works = desk.state!.works;
  const { ready } = useQueue(desk);
  const [adding, setAdding] = useState(false);
  const [row, setRow] = useState<Work[] | null>(null);
  // «Новый бок» on My page lands here with the sheet open.
  useEffect(() => {
    if (window.location.hash !== "#add") return;
    const timer = window.setTimeout(() => {
      setAdding(true);
      window.history.replaceState(null, "", window.location.pathname);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const hour = new Date().getHours();
  const greeting = t.greeting(hour);
  const active = works.filter((work) => !work.shelved || work.editors.step);
  const shelved = works.filter((work) => work.shelved && !work.editors.step).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  // A refusal asks nothing of the author: it waits a week in «Ждёт вас», then rests with the drafts.
  const [weekAgo] = useState(() => new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString());
  const oldRefusal = (work: Work) => work.outcome?.kind === "declined" && (work.outcome.at ?? "") < weekAgo;
  const answered = active.filter((work) => work.outcome && !work.editors.step && !oldRefusal(work));
  const needVoice = active.filter((work) => stageOf(work) === "voice" && !work.chosenTake && !work.outcome);
  const recorded = active.filter((work) => stageOf(work) === "voice" && work.chosenTake && !work.outcome);
  const drafts = active.filter((work) => (stageOf(work) === "text" && !(work.outcome && !oldRefusal(work))) || oldRefusal(work)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const shelve = (work: Work) => desk.update(work.id, (current) => ({ ...current, shelved: true }));
  const authorName = (desk.state!.author.name ?? "").trim().split(/\s+/)[0] || "";
  const teamReady = desk.state!.ready;
  const published = works.filter((work) => work.editors.step === "published").sort((a, b) => (b.editors.publishedAt ?? "").localeCompare(a.editors.publishedAt ?? ""));
  const shares = useShareLinks(published.length > 0);
  const replies = works.filter((work) => work.editors.notes.at(-1)?.from === "editors" && work.editors.step !== "published" && work.editors.step !== "approval" && !work.outcome);
  // Published Series with no link to the author's post yet (a contract's sharing condition, 30 days; a date only under a contract).
  const unshared = (shares.series ?? []).filter((item) => !item.links.length && item.publishedAt);
  const firstDue = unshared.map((item) => shareDeadline(item.publishedAt)).filter((date): date is Date => Boolean(date)).sort((a, b) => a.getTime() - b.getTime())[0];
  const unsharedDue = firstDue ? t.dayMonth(firstDue) : null;
  const hasWaiting = ready.length || needVoice.length || recorded.length || replies.length || answered.length || teamReady.length || unshared.length;
  // The online contract while it waits for its payment («Договор и оплата»).
  const contract = useMyAgreement();
  const contractWaiting = contract.agreement?.payState === "awaiting" || contract.agreement?.payState === "reported";
  const [payOpen, setPayOpen] = useState(false);
  const [sendingAll, setSendingAll] = useState(false);

  const startDraft = async () => {
    try {
      const created = await desk.add(blankWork(""));
      go(`w/${created.id}/text`);
    } catch {
      /* said in the strip */
    }
  };

  return (
    <div className="desk-home">
      {adding ? (
        <AddTextSheet
          maxMinutes={desk.state?.author.maxMinutes}
          onClose={() => setAdding(false)}
          onCreate={async (work, later) => {
            try {
              const created = await desk.add(later ? { ...work, shelved: true } : work);
              // Saved on the server: the sheet's kept copy is no longer needed.
              try {
                window.localStorage.removeItem(addDraftKey);
              } catch {
                /* nothing kept */
              }
              setAdding(false);
              if (!later) go(`w/${created.id}/voice`);
            } catch {
              // The sheet stays open with the text; the strip above says what went wrong.
            }
          }}
        />
      ) : null}
      {row ? <RecordRow works={row} desk={desk} onClose={() => setRow(null)} /> : null}

      <section className="desk-hero">
        <h1>
          {greeting}
          {authorName ? `, ${authorName}` : ""}
        </h1>
        {desk.state?.author.handle ? (
          <p className="desk-address">
            {authorShareLabel(desk.state.author.handle)} · <a href="/author?address=1#my-page">{t.changeAddress}</a>
          </p>
        ) : null}
        <div className="desk-hero-actions">
          <button type="button" className="desk-btn desk-btn-red" onClick={() => setAdding(true)}>
            {t.addText}
          </button>
          <button type="button" className="desk-quiet" onClick={() => void startDraft()}>
            {t.orDraft}
          </button>
        </div>
      </section>

      <StartPath
        desk={desk}
        agreement={contract.agreement}
        onPay={() => {
          // The payment details open under the steps; the steps themselves say the rest.
          setPayOpen(true);
          window.setTimeout(() => document.getElementById("desk-contract")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
        }}
      />


      {/* While the page is closed, «Как откроется ваша страница» carries the payment: the card shows when «Оплатить» is pressed there. */}
      {contractWaiting && (desk.state?.author.pageStatus === "published" || payOpen) ? (
        <div id="desk-contract" className="desk-contract">
          <AgreementCard agreement={contract.agreement} onChange={contract.setAgreement} compact explained={desk.state?.author.pageStatus !== "published"} pageOpen={desk.state?.author.pageStatus === "published"} startOpen={payOpen} />
        </div>
      ) : null}

      {hasWaiting ? (
        <section className="desk-section">
          <h2 className="desk-h2">{t.waiting}</h2>
          <div className="desk-waiting">
            {ready.map((work) => (
              <article key={work.id} className="desk-ready">
                <div className="desk-ready-cover" aria-hidden>
                  <span>{work.title}</span>
                </div>
                <div className="desk-ready-body">
                  <p className="desk-ready-kicker">{t.seriesReady}</p>
                  <h3>{work.title}</h3>
                  <p>{desk.state?.author.pageStatus === "published" ? t.readyPageOpen : t.readyPageClosed}</p>
                  <a className="desk-btn desk-btn-red" href={`#w/${work.id}/editors`}>
                    {t.watch}
                  </a>
                </div>
              </article>
            ))}

            {unshared.length ? (
              <a href={`#w/${unshared[0].bokId}/editors`} className="desk-nudge is-share">
                <span>
                  {unshared.length > 1 ? (
                    <>{t.shareMany}</>
                  ) : (
                    <>
                      {t.shareOne.before}
                      <b>{t.quote(unshared[0].title)}</b>
                      {t.shareOne.after}
                    </>
                  )}
                  {shares.duty && unsharedDue ? t.shareBy(unsharedDue) : ""}
                </span>
                <span className="desk-nudge-go">{t.share}</span>
              </a>
            ) : null}

            {answered.map((work) => (
              <a key={work.id} href={`#w/${work.id}/editors`} className={`desk-answer ${work.outcome!.kind === "declined" ? "is-declined" : ""}`}>
                <span className="desk-answer-kicker">
                  {work.outcome!.kind === "changes" ? t.statusChanges : t.cantPublish} · {t.categories[work.outcome!.category]}
                </span>
                <b>{work.title}</b>
                <span className="desk-answer-reason">{t.quote(work.outcome!.reason)}</span>
                <span className="desk-nudge-go">{work.outcome!.kind === "changes" ? t.revise : t.more}</span>
              </a>
            ))}

            {teamReady.map((item) => (
              <a key={item.workId} href="/author#my-page" className="desk-nudge">
                <span>
                  {t.teamReady.before}
                  <b>{t.quote(item.title)}</b>
                  {t.teamReady.after}
                </span>
                <span className="desk-nudge-go">{t.view}</span>
              </a>
            ))}

            {needVoice.length ? (
              <article className="desk-card-voice">
                <div className="desk-card-voice-head">
                  <div>
                    <h3>{t.readAloudCount(needVoice.length)}</h3>
                    <p>{t.readAloudLead}</p>
                  </div>
                  {needVoice.length > 1 ? (
                    <button type="button" className="desk-btn desk-btn-red" onClick={() => setRow(needVoice)}>
                      {t.readAll}
                    </button>
                  ) : null}
                </div>
                <ul className="desk-voice-list">
                  {needVoice.map((work) => (
                    <li key={work.id}>
                      <a href={`#w/${work.id}/voice`}>
                        <span className="desk-voice-title">{work.title || t.untitled}</span>
                        <span className="desk-voice-meta">
                          {work.importedFrom ? t.importedFrom(work.importedFrom) : ""}
                          {t.minutesShort(Math.max(1, Math.round(readingSeconds(work.text, work.form) / 60)))}
                        </span>
                        <span className="desk-voice-go">{t.read}</span>
                      </a>
                      <button type="button" className="desk-later" onClick={() => shelve(work)} title={t.laterTitle}>
                        {t.later}
                      </button>
                    </li>
                  ))}
                </ul>
              </article>
            ) : null}

            {recorded.length ? (
              <article className="desk-card-voice">
                <div className="desk-card-voice-head">
                  <div>
                    <h3>{t.recordedCount(recorded.length)}</h3>
                    <p>{t.recordedLead}</p>
                  </div>
                  {recorded.some((work) => canQueue(work).ok) ? (
                    <button
                      type="button"
                      className="desk-btn desk-btn-red"
                      disabled={sendingAll}
                      onClick={async () => {
                        const ready = recorded.filter((work) => canQueue(work).ok);
                        setSendingAll(true);
                        try {
                          for (const work of ready) await desk.enqueue(work.id);
                        } finally {
                          setSendingAll(false);
                        }
                      }}
                    >
                      {sendingAll ? t.sendingAll : recorded.filter((work) => canQueue(work).ok).length > 1 ? t.sendAll(recorded.filter((work) => canQueue(work).ok).length) : t.giveToEditors}
                    </button>
                  ) : null}
                </div>
                <ul className="desk-voice-list">
                  {recorded.map((work) => (
                    <li key={work.id}>
                      <a href={`#w/${work.id}/voice`}>
                        <span className="desk-voice-title">{work.title || t.untitled}</span>
                        <span className="desk-voice-meta">{canQueue(work).ok ? t.recordedMeta : lengthProblem(work) ? t.longerThan(minutesWord(workMinutes(work), language)) : t.mismatch}</span>
                        <span className="desk-voice-go">{t.listen}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </article>
            ) : null}
            {replies.map((work) => (
              <a key={work.id} href={`#w/${work.id}/editors`} className="desk-nudge">
                <span>
                  {t.replied.before}
                  <b>{t.quote(work.title)}</b>
                  {t.replied.after}
                </span>
                <span className="desk-nudge-go">{t.read}</span>
              </a>
            ))}
          </div>
        </section>
      ) : null}

      <QueueBlock desk={desk} onHelp={onHelp} />

      {drafts.length ? (
        <section className="desk-section">
          <h2 className="desk-h2">{t.drafts}</h2>
          <div className="desk-shelf">
            {drafts.map((work) => (
              <a key={work.id} href={`#w/${work.id}/text`} className="desk-book">
                <span className="desk-book-title">{work.title || t.untitled}</span>
                <span className="desk-book-line">{firstLine(work.text) || work.idea.notes.at(-1)?.text || t.empty}</span>
                <span className="desk-book-meta">
                  {work.outcome?.kind === "declined" ? t.notTaken : ""}
                  {t.when(work.updatedAt)}
                </span>
              </a>
            ))}
          </div>
        </section>
      ) : null}

      {shelved.length ? (
        <section className="desk-section">
          <div className="desk-h2-row">
            <h2 className="desk-h2">{t.shelved}</h2>
            <span className="desk-h2-note">{t.shelvedNote}</span>
          </div>
          <div className="desk-shelf">
            {shelved.map((work) => (
              <a key={work.id} href={`#w/${work.id}/${stageOf(work)}`} className="desk-book is-shelved">
                <span className="desk-book-title">{work.title || t.untitled}</span>
                <span className="desk-book-line">{firstLine(work.text) || work.idea.notes.at(-1)?.text || t.empty}</span>
                <span className="desk-book-meta">{work.takes.length ? t.hasRecording : ""}{t.when(work.updatedAt)}</span>
              </a>
            ))}
          </div>
        </section>
      ) : null}

      {published.length ? (
        <section className="desk-section">
          <h2 className="desk-h2">{t.published}</h2>
          <div className="desk-shelf">
            {published.map((work) => (
              <a key={work.id} href={`#w/${work.id}/editors`} className="desk-book is-out">
                <span className="desk-book-cover" aria-hidden />
                <span className="desk-book-title">{work.title}</span>
                <span className="desk-book-meta">{work.editors.publishedAt ? t.when(work.editors.publishedAt) : ""}</span>
                {shareMarker(shares.series?.find((item) => item.bokId === work.id), shares.duty, language) ? (
                  <span className="desk-book-meta desk-share-mark">{shareMarker(shares.series?.find((item) => item.bokId === work.id), shares.duty, language)}</span>
                ) : null}
              </a>
            ))}
          </div>
        </section>
      ) : null}

      <AuthorLetterSwitch />

      <footer className="desk-footer">
        <button type="button" onClick={onHelp}>
          {t.howItWorks}
        </button>
        {contract.agreement ? (
          <a href="/author/billing">{contract.agreement.priceRub > 0 && contract.agreement.payState !== "waived" ? t.contractPayments : t.contractDocuments}</a>
        ) : null}
      </footer>
    </div>
  );
}

/* The queue ---------------------------------------------------------- */

function QueueBlock({ desk, onHelp }: { desk: Desk; onHelp: () => void }) {
  const t = useMessages(deskWords);
  const { making, revising, queue, planned, used, perYear, pace, whenDue } = useQueue(desk);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const left = perYear === null ? null : Math.max(0, perYear - used);
  if (!making.length && !revising.length && !queue.length) return null;

  return (
    <section className="desk-section" id="queue">
      <div className="desk-h2-row">
        <h2 className="desk-h2">{t.queue}</h2>
        <span className="desk-h2-note">
          {pace === "weekly" ? t.paceWeekly : pace === "after-payment" ? t.paceAfterPayment : t.paceBatch}{" "}
          <button type="button" onClick={onHelp}>
            {t.more}
          </button>
        </span>
      </div>
      <ol className="desk-queue">
        {making.map((work) => (
          <li key={work.id} className="desk-q is-now">
            <span className="desk-q-n" aria-hidden>
              <i className="desk-pulse" />
            </span>
            <a href={`#w/${work.id}/editors`} className="desk-q-title" title={work.title}>
              {work.title || t.untitled}
            </a>
            <span className="desk-q-when">{t.atWork}</span>
            <span className="desk-q-moves" />
          </li>
        ))}
        {revising.map((work) => (
          <li key={work.id} className="desk-q is-now">
            <span className="desk-q-n" aria-hidden>
              ✎
            </span>
            <a href={`#w/${work.id}/editors`} className="desk-q-title" title={work.title}>
              {work.title || t.untitled}
            </a>
            <span className="desk-q-when">{t.fixing}</span>
            <span className="desk-q-moves" />
          </li>
        ))}
        {queue.map((work, index) => (
          <li
            key={work.id}
            className={`desk-q ${dragging === work.id ? "is-dragging" : ""} ${over === index && dragging !== work.id ? "is-over" : ""}`}
            draggable
            onDragStart={() => setDragging(work.id)}
            onDragEnd={() => {
              setDragging(null);
              setOver(null);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setOver(index);
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (dragging) desk.move(dragging, index);
              setDragging(null);
              setOver(null);
            }}
          >
            <span className="desk-q-n">{index + 1}</span>
            <a href={`#w/${work.id}/editors`} className="desk-q-title" title={work.title}>
              {work.title || t.untitled}
            </a>
            {pace === "weekly" ? <span className="desk-q-when">{whenDue(planned.get(work.id))}</span> : null}
            <span className="desk-q-moves">
              <button type="button" aria-label={t.earlier} title={t.earlier} disabled={index === 0} onClick={() => desk.shift(work.id, -1)}>
                ↑
              </button>
              <button type="button" aria-label={t.later} title={t.later} disabled={index === queue.length - 1} onClick={() => desk.shift(work.id, 1)}>
                ↓
              </button>
            </span>
          </li>
        ))}
      </ol>
      <p className="desk-queue-foot">
        {left !== null ? <>{t.yearLeft(left)}{" "}</> : null}
        <Hint text={t.datesHint} />
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* One text                                                           */
/* ------------------------------------------------------------------ */

type Update = (change: (work: Work) => Work) => void;

function WorkScreen({ work, step, go, desk }: { work: Work; step: Stage; go: (hash: string) => void; desk: Desk }) {
  const t = useMessages(deskWords);
  const reached = stages.indexOf(stageOf(work));
  const update: Update = (change) => desk.update(work.id, change);
  const status = useStatus(work, desk);
  const out = work.editors.step === "published";
  return (
    <div className="desk-work">
      <a href="#" className="desk-back" onClick={(event) => (event.preventDefault(), go(""))}>
        {t.backToWorkshop}
      </a>
      <TitleField
        value={work.title}
        // With the editors or published, the title is fixed like the text: saving it would take the bok back to drafts.
        readOnly={Boolean(work.editors.step && work.editors.step !== "queued")}
        onChange={(title) => update((current) => ({ ...current, title }))}
      />
      <div className="desk-status-row">
        <p className="desk-status">{status}</p>
        {work.editors.step ? null : work.shelved ? (
          <button type="button" className="desk-btn desk-btn-ink" onClick={() => update((current) => withHistory({ ...current, shelved: false }, "author", historyCodes.returned))}>
            {t.backToWork}
          </button>
        ) : (
          <button
            type="button"
            className="desk-quiet"
            title={t.shelveTitle}
            onClick={() => {
              update((current) => withHistory({ ...current, shelved: true }, "author", historyCodes.shelved));
              go("");
            }}
          >
            {t.shelve}
          </button>
        )}
        {!work.editors.step && !work.outcome ? (
          <button
            type="button"
            className="desk-quiet"
            onClick={() => {
              if (!window.confirm(t.deleteDraft(work.title || t.untitled))) return;
              go("");
              void desk.removeDraft(work.id);
            }}
          >
            {t.delete}
          </button>
        ) : null}
      </div>

      <nav className="desk-steps" aria-label={t.stepsLabel}>
        {stages.map((name, index) => (
          <a
            key={name}
            href={`#w/${work.id}/${name}`}
            className={`${name === step ? "is-on" : ""} ${index < reached || out ? "is-done" : ""}`}
            aria-current={name === step ? "step" : undefined}
          >
            <span className="desk-step-n">{index < reached || out ? "✓" : index + 1}</span>
            {t.steps[name]}
          </a>
        ))}
      </nav>

      {step === "text" ? <TextStep work={work} update={update} go={go} /> : null}
      {step === "voice" ? <VoiceStep work={work} update={update} desk={desk} go={go} /> : null}
      {step === "editors" ? <SeriesStep work={work} desk={desk} go={go} /> : null}
    </div>
  );
}

/* 1. Text ------------------------------------------------------------ */

function TextStep({ work, update, go }: { work: Work; update: Update; go: (hash: string) => void }) {
  const t = useMessages(deskWords);
  const { attach: italicAttach, onPaste: italicPaste, onKeyDown: italicKeyDown, toggle: italicToggle } = useItalicField((next) => update((current) => ({ ...current, text: next })));
  const language = useUiLanguage();
  const [notesOpen, setNotesOpen] = useState(false);
  const locked = work.editors.step && work.editors.step !== "queued";
  const seconds = readingSeconds(work.text, work.form);
  const words = work.text.trim() ? work.text.trim().split(/\s+/).length : 0;
  const pins = pinsByPart(work.materials);
  const planItems = work.idea.concept?.plan ?? [];
  const hasNotes = Boolean(work.idea.concept || work.idea.notes.length || work.materials.length);

  return (
    <div className={`desk-write ${hasNotes ? "has-notes" : ""}`}>
      <section className="desk-paper">
        <div className="desk-paper-top">
          <div className="desk-switch" role="group" aria-label={t.formLabel}>
            {(["poem", "prose"] as const).map((form) => (
              <button key={form} type="button" disabled={!!locked} className={work.form === form ? "is-on" : ""} onClick={() => update((current) => ({ ...current, form }))}>
                {form === "poem" ? t.poem : t.prose}
              </button>
            ))}
          </div>
          <button type="button" className="desk-quiet" onClick={() => setNotesOpen(true)}>
            {hasNotes ? t.notes : t.addNotes}
          </button>
        </div>
        {locked ? <p className="desk-calm">{t.lockedText}</p> : null}
        {locked ? null : <ItalicButton onToggle={italicToggle} />}
        <textarea
          ref={italicAttach}
          onPaste={italicPaste}
          onKeyDown={italicKeyDown}
          className={`desk-editor is-${work.form}`}
          value={work.text}
          readOnly={!!locked}
          placeholder={work.form === "poem" ? t.poemPlaceholder : t.prosePlaceholder}
          aria-label={t.text}
          onChange={(event) => update((current) => ({ ...current, text: event.target.value }))}
          spellCheck
        />
        <MusicCreditField bokId={work.id} />
        <div className="desk-paper-foot">
          <span>
            {t.wordsAloud(words, Math.max(1, Math.round(seconds / 60)))}
            {seconds > textLimitSeconds(workMinutes(work)) ? <b className="desk-warn">{t.keepPassage(minutesWord(workMinutes(work), language))}</b> : null}
          </span>
          <button type="button" className="desk-btn desk-btn-red" disabled={work.text.trim().length < textMinimum || seconds > textLimitSeconds(workMinutes(work))} onClick={() => go(`w/${work.id}/voice`)}>
            {t.nextReadAloud}
          </button>
        </div>
        
      </section>

      {hasNotes ? (
        <aside className="desk-margin">
          {work.idea.concept?.about ? <p className="desk-margin-about">{work.idea.concept.about}</p> : null}
          {planItems.length ? <PlanList work={work} update={update} compact /> : null}
          {[...pins].map(([part, items]) => (
            <div key={part} className="desk-pin">
              <b>{part}</b>
              {items.map((item) => (
                <p key={item.id}>{item.text}</p>
              ))}
            </div>
          ))}
          <button type="button" className="desk-quiet" onClick={() => setNotesOpen(true)}>
            {t.allNotes}
          </button>
        </aside>
      ) : null}

      {notesOpen ? <NotesSheet work={work} update={update} onClose={() => setNotesOpen(false)} /> : null}
    </div>
  );
}

function PlanList({ work, update, compact }: { work: Work; update: Update; compact?: boolean }) {
  const t = useMessages(deskWords);
  const [draft, setDraft] = useState("");
  const items = work.idea.concept?.plan ?? [];
  const setPlan = (next: typeof items) =>
    update((current) => ({ ...current, idea: { ...current.idea, concept: { about: "", approach: "", form: "", ...current.idea.concept, plan: next } } }));
  return (
    <div className="desk-plan">
      <span className="desk-label">{t.planTitle}</span>
      <ul>
        {items.map((point) => (
          <li key={point.id} className={point.done ? "is-done" : ""}>
            <button
              type="button"
              className="desk-check"
              aria-pressed={point.done}
              aria-label={point.done ? t.markUnwritten : t.markWritten}
              onClick={() => setPlan(items.map((item) => (item.id === point.id ? { ...item, done: !item.done } : item)))}
            >
              {point.done ? "✓" : ""}
            </button>
            <span>{point.text}</span>
            {compact ? null : (
              <button type="button" className="desk-x" aria-label={t.remove} onClick={() => setPlan(items.filter((item) => item.id !== point.id))}>
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
      {compact ? null : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!draft.trim()) return;
            setPlan([...items, { id: newId("p"), text: draft.trim(), done: false }]);
            setDraft("");
          }}
        >
          <input value={draft} placeholder={t.planPlaceholder} onChange={(event) => setDraft(event.target.value)} />
        </form>
      )}
    </div>
  );
}

/** Everything around the text in one side panel: what it is about, what it must hold, thoughts, materials. */
function NotesSheet({ work, update, onClose }: { work: Work; update: Update; onClose: () => void }) {
  const t = useMessages(deskWords);
  useEscape(onClose);
  const [thought, setThought] = useState("");
  const [kind, setKind] = useState<MaterialKind>("fact");
  const [text, setText] = useState("");
  const [source, setSource] = useState("");
  const [pinTo, setPinTo] = useState("");
  const parts = useMemo(() => {
    const names = new Set<string>();
    for (const point of work.idea.concept?.plan ?? []) names.add(point.text);
    for (const item of work.materials) if (item.pinTo) names.add(item.pinTo);
    return [...names];
  }, [work]);
  const about = work.idea.concept?.about ?? "";
  const setAbout = (value: string) =>
    update((current) => ({ ...current, idea: { ...current.idea, concept: { approach: "", form: "", plan: [], ...current.idea.concept, about: value } } }));
  const addMaterial = () => {
    if (!text.trim()) return;
    update((current) => ({
      ...current,
      materials: [...current.materials, { id: newId("m"), kind, text: text.trim(), source: source.trim() || undefined, pinTo: pinTo.trim() || undefined }],
    }));
    setText("");
    setSource("");
  };
  const change = (id: string, patch: Partial<Material>) =>
    update((current) => ({ ...current, materials: current.materials.map((item) => (item.id === id ? { ...item, ...patch } : item)) }));

  return (
    <div className="desk-sheet-back" onClick={onClose}>
      <aside className="desk-sheet desk-notes" role="dialog" aria-label={t.notes} onClick={(event) => event.stopPropagation()}>
        <div className="desk-sheet-head">
          <h3>{t.notes}</h3>
          <button type="button" className="desk-x" onClick={onClose} aria-label={t.close}>
            ×
          </button>
        </div>
        <p className="desk-calm">{t.notesPrivate}</p>

        <label className="desk-field">
          <span className="desk-label">{t.about}</span>
          <textarea rows={2} value={about} placeholder={t.aboutPlaceholder} onChange={(event) => setAbout(event.target.value)} />
        </label>

        <PlanList work={work} update={update} />

        <div className="desk-field">
          <span className="desk-label">{t.thoughts}</span>
          <form
            className="desk-inline"
            onSubmit={(event) => {
              event.preventDefault();
              if (!thought.trim()) return;
              update((current) => ({ ...current, idea: { ...current.idea, notes: [...current.idea.notes, { text: thought.trim(), at: new Date().toISOString() }] } }));
              setThought("");
            }}
          >
            <input value={thought} placeholder={t.thoughtPlaceholder} aria-label={t.thought} onChange={(event) => setThought(event.target.value)} />
            <button type="submit" className="desk-btn desk-btn-ink" disabled={!thought.trim()}>
              {t.addThought}
            </button>
          </form>
          <ul className="desk-thoughts">
            {[...work.idea.notes].reverse().map((entry, index) => (
              <li key={entry.at + index}>
                <p>{entry.text}</p>
                <small>{t.when(entry.at)}</small>
              </li>
            ))}
          </ul>
        </div>

        <div className="desk-field">
          <span className="desk-label">{t.materials}</span>
          <div className="desk-chips" role="group" aria-label={t.whatItIs}>
            {materialKinds.map((item) => (
              <button key={item} type="button" className={kind === item ? "is-on" : ""} onClick={() => setKind(item)}>
                {t.kinds[item]}
              </button>
            ))}
          </div>
          <textarea rows={2} value={text} placeholder={t.kindHints[kind]} aria-label={t.material} onChange={(event) => setText(event.target.value)} />
          <div className="desk-inline">
            <input value={source} placeholder={t.sourcePlaceholder} aria-label={t.source} onChange={(event) => setSource(event.target.value)} />
            <input list="desk-parts" value={pinTo} placeholder={t.whichPart} aria-label={t.whichPart} onChange={(event) => setPinTo(event.target.value)} />
            <datalist id="desk-parts">
              {parts.map((part) => (
                <option key={part} value={part} />
              ))}
            </datalist>
          </div>
          <button type="button" className="desk-btn desk-btn-ink" disabled={!text.trim()} onClick={addMaterial}>
            {t.saveMaterial}
          </button>
          <ul className="desk-materials">
            {work.materials.map((item) => (
              <li key={item.id}>
                <span className="desk-kind">{t.kinds[item.kind]}</span>
                <p>{item.text}</p>
                {item.source ? <small>{item.source}</small> : null}
                <div className="desk-material-foot">
                  <select value={item.pinTo ?? ""} onChange={(event) => change(item.id, { pinTo: event.target.value || undefined })} aria-label={t.whichPart}>
                    <option value="">{t.notLinked}</option>
                    {parts.map((part) => (
                      <option key={part} value={part}>
                        {t.toPart(part)}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="desk-x" aria-label={t.delete} onClick={() => update((current) => ({ ...current, materials: current.materials.filter((m) => m.id !== item.id) }))}>
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

/* 2. Voice ----------------------------------------------------------- */

function VoiceStep({ work, update, desk, go }: { work: Work; update: Update; desk: Desk; go: (hash: string) => void }) {
  const t = useMessages(deskWords);
  const { attach: italicAttach, onPaste: italicPaste, onKeyDown: italicKeyDown, toggle: italicToggle } = useItalicField((next) => update((current) => ({ ...current, text: next })));
  const language = useUiLanguage();
  const [recording, setRecording] = useState(false);
  const [editing, setEditing] = useState(false);
  const [fileNote, setFileNote] = useState("");
  const voice = useTakes(desk, work);
  const seconds = readingSeconds(work.text, work.form);
  const locked = work.editors.step && work.editors.step !== "queued";
  const sent = work.editors.step === "queued";
  const { queue, planFor, pace } = useQueue(desk);
  const landing = planFor([...queue.map((item) => item.id).filter((id) => id !== work.id), work.id]).get(work.id);
  const chosen = work.takes.find((take) => take.id === work.chosenTake);
  const chosenStale = chosen ? isStale(chosen, work.text) : false;
  const busy = Boolean(desk.busy[work.id]);
  const takes = voice.takes?.takes ?? [];

  const attach = (file: File) => {
    const problem = fileProblem(file, language);
    if (problem) {
      setFileNote(problem);
      return;
    }
    setFileNote("");
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (ms: number) => {
      URL.revokeObjectURL(url);
      const late = durationProblem(ms, workMinutes(work), language);
      if (late) return setFileNote(late);
      void voice.add(file, Math.round(ms / 1000), "upload", file.name);
    };
    audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) ? audio.duration * 1000 : 0);
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      setFileNote(t.unreadableFile);
    };
    audio.src = url;
  };

  if (work.text.trim().length < textMinimum) {
    return (
      <div className="desk-empty">
        <h3>{t.textFirst}</h3>
        <p>{t.textFirstBody}</p>
        <a className="desk-btn desk-btn-ink" href={`#w/${work.id}/text`}>
          {t.toText}
        </a>
      </div>
    );
  }

  return (
    <div className="desk-voice">
      <section className={`desk-voice-main${takes.length && !locked ? " has-takes" : ""}`}>
        {locked ? (
          <p className="desk-calm">{t.voiceLocked}</p>
        ) : (
          <>
            <h2 className="desk-h2">{takes.length ? t.yourRecordings : t.readItAloud}</h2>
            <p className="desk-lead">{sent ? t.sentLead : t.voiceLead}</p>
            <div className="desk-ways">
              <button type="button" className="desk-way is-main" disabled={!!voice.uploading} onClick={() => setRecording(true)}>
                <span className="desk-way-icon" aria-hidden>
                  <i />
                </span>
                <b>{takes.length ? t.recordAgain : t.recordWithPrompter}</b>
                <small>{t.prompterNote(Math.max(1, Math.round(seconds / 60)))}</small>
              </button>
              <label className={`desk-way ${voice.uploading ? "is-off" : ""}`}>
                <span className="desk-way-icon" aria-hidden>
                  ↑
                </span>
                <b>{t.uploadRecording}</b>
                <small>{t.uploadNote(minutesWord(workMinutes(work), language))}</small>
                <input
                  type="file"
                  accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm"
                  hidden
                  disabled={!!voice.uploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) attach(file);
                    // The same file chosen again still counts as a new recording.
                    event.target.value = "";
                  }}
                />
              </label>
            </div>
            {fileNote ? (
              <p className="desk-file-note" role="alert">
                {fileNote}
              </p>
            ) : null}
          </>
        )}

        {voice.uploading ? (
          <p className="desk-uploading" role="status">
            <i className="desk-pulse" /> {t.uploading}
          </p>
        ) : null}
        {voice.loading ? <p className="desk-calm">{t.loadingTakes}</p> : null}

        {takes.length ? (
          <ul className="desk-takes">
            {takes.map((take, index) => {
              const on = voice.takes?.chosen === take.file;
              const stale = work.takes.find((item) => item.id === take.file);
              return (
                <li key={take.file} className={`desk-take ${on ? "is-on" : ""}`}>
                  <Player url={voice.urls[take.file]} seconds={Math.round(take.durationMs / 1000)} />
                  <div className="desk-take-info">
                    <b>{t.take(index + 1)}</b>
                    <small title={take.name ?? undefined}>
                      {take.source === "upload" ? take.name || t.uploaded : t.prompter} · {t.when(take.createdAt)}
                    </small>
                    {stale && isStale(stale, work.text) ? <small className="desk-stale">{t.recordedBeforeEdit}</small> : null}
                  </div>
                  {on ? (
                    <span className="desk-take-chosen">{t.goesIntoSeries}</span>
                  ) : locked ? (
                    <span />
                  ) : (
                    <button type="button" className="desk-quiet" onClick={() => void voice.choose(take.file)}>
                      {t.choose}
                    </button>
                  )}
                  {locked ? null : (
                    <button
                      type="button"
                      className="desk-x"
                      aria-label={t.deleteTake(index + 1)}
                      onClick={() => window.confirm(t.deleteTakeConfirm(index + 1)) && void voice.remove(take.file)}
                    >
                      ×
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}

        {chosenStale && !locked ? (
          <div className="desk-next is-warn">
            <div>
              <b>{t.textChanged}</b>
              <p>{t.textChangedBody}</p>
            </div>
          </div>
        ) : work.outcome?.kind === "changes" && !resendCheck(work).ok ? (
          <div className="desk-next is-warn">
            <div>
              <b>{t.changesAsked}</b>
              <p>{work.outcome.category === "text" ? t.changesText : t.changesOther}</p>
            </div>
          </div>
        ) : work.outcome && !resendCheck(work).ok ? null : work.chosenTake && !work.editors.step ? (
          <div className="desk-next">
            <div>
              <b>{work.outcome ? t.sendAgainQuestion : t.giveQuestion}</b>
              <p>{t.willBe(queue.length + 1, pace, weekLabel(landing, t))}</p>
            </div>
            <button
              type="button"
              className="desk-btn desk-btn-red"
              disabled={busy || !!voice.uploading}
              onClick={async () => {
                await desk.enqueue(work.id);
                go(`w/${work.id}/editors`);
              }}
            >
              {busy ? t.sending : t.sendToEditors}
            </button>
          </div>
        ) : null}
      </section>

      <aside className="desk-voice-text">
        <div className="desk-voice-text-head">
          <span className="desk-label">{t.text}</span>
          {locked ? null : (
            <button type="button" className="desk-quiet" onClick={() => setEditing(!editing)}>
              {editing ? t.done : t.editText}
            </button>
          )}
        </div>
        {editing ? (
          <>
            <ItalicButton onToggle={italicToggle} />
            <textarea ref={italicAttach} onPaste={italicPaste} onKeyDown={italicKeyDown} className={`desk-voice-edit is-${work.form}`} value={work.text} autoFocus aria-label={t.text} onChange={(event) => update((current) => ({ ...current, text: event.target.value }))} />
          </>
        ) : (
          <div className={`desk-voice-preview is-${work.form}`}><ItalicText text={work.text} /></div>
        )}
      </aside>

      {recording ? (
        <Teleprompter
          text={work.text}
          title={work.title}
          estimatedSeconds={seconds}
          onCancel={() => setRecording(false)}
          onDone={(blob, takeSeconds) => {
            setRecording(false);
            const late = durationProblem(takeSeconds * 1000, workMinutes(work), language);
            if (late) return setFileNote(late);
            void voice.add(blob, takeSeconds, "teleprompter");
          }}
        />
      ) : null}
    </div>
  );
}

function Player({ url, seconds }: { url?: string; seconds: number }) {
  const t = useMessages(deskWords);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const total = seconds || 1;
  return (
    <div className="desk-player">
      <button
        type="button"
        className="desk-play"
        aria-label={playing ? t.pause : t.play}
        disabled={!url}
        title={url ? undefined : t.demoTake}
        onClick={() => {
          const element = audio.current;
          if (!element) return;
          if (element.paused) void element.play();
          else element.pause();
        }}
      >
        {playing ? "❚❚" : "▶"}
      </button>
      <span
        className="desk-track"
        onClick={(event) => {
          const element = audio.current;
          if (!element) return;
          const box = event.currentTarget.getBoundingClientRect();
          element.currentTime = ((event.clientX - box.left) / box.width) * (element.duration || total);
        }}
      >
        <i style={{ width: `${Math.min(100, (time / total) * 100)}%` }} />
      </span>
      <span className="desk-time">{duration(playing || time ? time : seconds)}</span>
      {url ? (
        <audio
          ref={audio}
          src={url}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setTime(0);
          }}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        />
      ) : null}
    </div>
  );
}

/* 3. Series ---------------------------------------------------------- */

function SeriesStep({ work, desk, go }: { work: Work; desk: Desk; go: (hash: string) => void }) {
  const t = useMessages(deskWords);
  const language = useUiLanguage();
  const busy = Boolean(desk.busy[work.id]);
  const seriesPiece = desk.state?.series[work.id]?.seriesPiece ?? null;
  const pageOpen = desk.state?.author.pageStatus === "published";
  // Before the page opens: the first Series ready to go out with it, and those still with the editors.
  const firstReady = pageOpen ? [] : (desk.state?.works ?? []).filter((item) => item.editors.step === "approval");
  const firstInWork = pageOpen ? [] : (desk.state?.works ?? []).filter((item) => item.editors.step === "production");
  const [message, setMessage] = useState("");
  const [fixing, setFixing] = useState(false);
  const check = canQueue(work);
  const step = work.editors.step;
  const shares = useShareLinks(step === "published");
  const { queue, planned, pace } = useQueue(desk);
  const position = queue.findIndex((item) => item.id === work.id);
  const toQueue = () => {
    go("");
    window.setTimeout(() => document.getElementById("queue")?.scrollIntoView({ behavior: "smooth" }), 60);
  };
  const askFix = () => {
    setFixing(true);
    window.setTimeout(() => document.getElementById("desk-write")?.focus(), 30);
  };

  let main: ReactNode;
  const outcome = !step ? work.outcome : undefined;
  const resend = resendCheck(work);
  if (outcome?.kind === "changes") {
    main = (
      <div className="desk-state is-answer">
        <span className="desk-state-big">✎</span>
        <div>
          <p className="desk-answer-kicker">{t.changesAsked} · {t.categories[outcome.category]}</p>
          <blockquote className="desk-reason">{outcome.reason}</blockquote>
          <p>{outcome.category === "voice" ? t.fixVoice : outcome.category === "text" ? t.fixText : t.fixOther}</p>
          <div className="desk-state-actions">
            {outcome.category === "text" ? (
              <a className="desk-btn desk-btn-ink" href={`#w/${work.id}/text`}>
                {t.editText}
              </a>
            ) : (
              <a className="desk-btn desk-btn-ink" href={`#w/${work.id}/voice`}>
                {t.recordAnew}
              </a>
            )}
            <button type="button" className="desk-btn desk-btn-red" disabled={!resend.ok || busy} onClick={() => void desk.enqueue(work.id)}>
              {busy ? t.sending : t.sendAgain}
            </button>
          </div>
          {!resend.ok ? (
            <p className="desk-calm">{resend.reason === "new-take" ? t.needNewTake : resend.reason === "edit-text" ? t.needEditText : t.needRerecord}</p>
          ) : null}
        </div>
      </div>
    );
  } else if (outcome?.kind === "declined") {
    main = (
      <div className="desk-state is-answer is-declined">
        <span className="desk-state-big">·</span>
        <div>
          <p className="desk-answer-kicker">{t.declinedKicker} · {t.categories[outcome.category]}</p>
          <blockquote className="desk-reason">{outcome.reason}</blockquote>
          <p>{t.declinedBody}</p>
        </div>
      </div>
    );
  } else if (!step) {
    const missing = check.ok ? [] : check.missing;
    main = (
      <div className="desk-empty is-left">
        <h3>{t.editorsDraw}</h3>
        <p>{t.editorsDrawBody}</p>
        {missing.includes("long") ? <p className="desk-warn">{tooLongNote(workMinutes(work), lengthProblem(work) ?? "text", language)}</p> : null}
        {missing.includes("long") ? (
          <a className="desk-btn desk-btn-ink" href={`#w/${work.id}/${lengthProblem(work) === "recording" ? "voice" : "text"}`}>
            {lengthProblem(work) === "recording" ? t.toRecording : t.toText}
          </a>
        ) : missing.includes("voice") || missing.includes("stale") ? (
          <a className="desk-btn desk-btn-red" href={`#w/${work.id}/voice`}>
            {t.readAloud}
          </a>
        ) : missing.includes("text") ? (
          <a className="desk-btn desk-btn-ink" href={`#w/${work.id}/text`}>
            {t.toText}
          </a>
        ) : (
          <button type="button" className="desk-btn desk-btn-red" disabled={busy} onClick={() => void desk.enqueue(work.id)}>
            {busy ? t.sending : t.sendToEditors}
          </button>
        )}
      </div>
    );
  } else if (step === "queued") {
    main = (
      <div className="desk-state">
        <span className="desk-state-big">{position + 1}</span>
        <div>
          <h3>{t.inQueue(position + 1)}</h3>
          <p>
            {pace === "weekly" ? t.startsWeek(weekLabel(planned.get(work.id), t)) : pace === "after-payment" ? t.startsAfterPayment : ""}
            {t.queuedBody}
          </p>
          <div className="desk-state-actions">
            <button type="button" className="desk-btn desk-btn-ink" onClick={toQueue}>
              {t.changeOrder}
            </button>
            <button
              type="button"
              className="desk-quiet"
              disabled={busy}
              onClick={() => window.confirm(t.withdrawConfirm) && void desk.dequeue(work.id)}
            >
              {busy ? t.withdrawing : t.withdraw}
            </button>
          </div>
        </div>
      </div>
    );
  } else if (step === "production") {
    main = (
      <div className="desk-state">
        <span className="desk-state-big">
          <i className="desk-pulse" />
        </span>
        <div>
          <h3>{work.editors.revising ? t.editorsFixing : t.withEditors}</h3>
          <p>{work.editors.revising ? t.revisingBody(revisionDays) : t.productionBody}</p>
        </div>
      </div>
    );
  } else if (step === "approval") {
    main = (
      <div className="desk-state is-ready">
        <div className="desk-ready-cover is-small" aria-hidden>
          <span>{work.title}</span>
        </div>
        <div>
          <h3>{t.readyTitle}</h3>
          <p>{t.readyBody}</p>
          <div className="desk-state-actions">
            {seriesPiece ? (
              <a className="desk-btn desk-btn-ink" href={`/l/${seriesPiece}`} target="_blank" rel="noreferrer">
                {t.watchSeries}
              </a>
            ) : null}
            {pageOpen ? (
              <button
                type="button"
                className="desk-btn desk-btn-red"
                disabled={busy}
                onClick={() => window.confirm(t.publishConfirm) && void desk.approve(work.id)}
              >
                {busy ? t.publishing : t.publish}
              </button>
            ) : !firstInWork.length ? (
              <OpenPage desk={desk} ready={firstReady} />
            ) : null}
            <button type="button" id="desk-ask-fix" className="desk-quiet" onClick={askFix}>
              {t.askFix}
            </button>
          </div>
          <MusicCreditField bokId={work.id} compact />
          {!pageOpen ? (
            <p className="desk-calm">
              {firstInWork.length
                ? t.closedSome(firstReady.length, firstReady.length + firstInWork.length)
                : firstReady.length > 1
                  ? t.closedMany
                  : t.closedOne}
            </p>
          ) : null}
        </div>
      </div>
    );
  } else {
    main = (
      <div className="desk-state">
        <span className="desk-state-big">✓</span>
        <div>
          <h3>{t.published}</h3>
          <p>
            {work.editors.publishedAt ? t.publishedOn(t.when(work.editors.publishedAt)) : ""}
            {t.publishedBody}
            <a href="/series">{t.openShelf}</a>
          </p>
          <ShareBlock bokId={work.id} shares={shares} />
          <MusicCreditField bokId={work.id} compact />
        </div>
      </div>
    );
  }

  const asking = fixing && step === "approval";
  return (
    <div className="desk-series">
      <section className="desk-series-main">
        {main}
        <History work={work} />
      </section>
      <aside className="desk-thread" aria-label={t.thread}>
        <h3 className="desk-thread-title">{t.thread}</h3>
        <div className="desk-thread-list">
          {work.editors.notes.length === 0 ? <p className="desk-calm">{t.threadEmpty}</p> : null}
          {work.editors.notes.map((item, index) => (
            <div key={index} className={`desk-msg ${item.from === "author" ? "is-me" : ""}`}>
              <small>
                {item.from === "author" ? t.you : t.editors} · {t.when(item.at)}
              </small>
              <p>{item.text}</p>
            </div>
          ))}
        </div>
        <form
          className={`desk-compose ${asking ? "is-fix" : ""}`}
          onSubmit={(event) => {
            event.preventDefault();
            if (!message.trim()) return;
            if (asking) {
              void desk.requestFix(work.id, message.trim());
              setFixing(false);
            } else void desk.say(work.id, "author", message.trim());
            setMessage("");
          }}
        >
          {asking ? <p className="desk-compose-hint">{t.fixHint}</p> : null}
          <textarea id="desk-write" rows={3} value={message} placeholder={asking ? t.whatToFix : t.writeEditors} aria-label={asking ? t.whatToFix : t.writeEditors} onChange={(event) => setMessage(event.target.value)} />
          <div className="desk-compose-row">
            {asking ? (
              <button type="button" className="desk-quiet" onClick={() => setFixing(false)}>
                {t.cancel}
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="desk-btn desk-btn-ink" disabled={!message.trim()}>
              {asking ? t.askFix : t.send}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

function History({ work }: { work: Work }) {
  const t = useMessages(deskWords);
  const entries = work.history ?? [];
  if (!entries.length) return null;
  return (
    <details className="desk-history">
      <summary>{t.history}</summary>
      <ol>
        {[...entries].reverse().map((entry, index) => (
          <li key={index}>
            <span>{entry.who === "author" ? t.you : t.editors}</span> {historyLine(entry.what, t)}
            <small>{t.when(entry.at)}</small>
          </li>
        ))}
      </ol>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* Shared                                                             */
/* ------------------------------------------------------------------ */

const welcomeKey = "boks-desk-welcome-v2";

async function storeTake(desk: Desk, work: Work, blob: Blob, seconds: number, t: DeskWords) {
  // Reading in a row has no Голос step open: the recording goes straight up.
  try {
    await desk.flush(work.id);
    const fingerprint = await voiceFingerprint(desk.state?.works.find((item) => item.id === work.id)?.text ?? work.text);
    const before = new Set(work.takes.map((take) => take.id));
    let takes = await uploadTake(work.id, blob, { durationMs: seconds * 1000, source: "teleprompter", name: null, fingerprint });
    const added = [...takes.takes].filter((take) => !before.has(take.file)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (added && takes.chosen !== added.file) takes = await chooseTake(work.id, added.file);
    await desk.voiceChanged(work.id, takes);
  } catch (error) {
    desk.fail(error, t.takeFailed(work.title || t.untitled));
    throw error;
  }
}

/** The title: one line to type, wrapping when it is long; Enter leaves it, no line breaks. */
function TitleField({ value, onChange, readOnly }: { value: string; onChange: (value: string) => void; readOnly?: boolean }) {
  const t = useMessages(deskWords);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const field = ref.current;
    if (!field) return;
    const fit = () => {
      field.style.height = "auto";
      field.style.height = `${field.scrollHeight}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [value]);
  return (
    <textarea
      ref={ref}
      className="desk-title"
      rows={1}
      readOnly={readOnly}
      value={value}
      placeholder={t.title}
      maxLength={120}
      aria-label={t.title}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      onChange={(event) => onChange(event.target.value.replace(/\s*\n+\s*/g, " "))}
    />
  );
}

/** Escape closes whatever sheet is open. */
function useEscape(onClose: () => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
}

/** A small «?» that explains one thing, on hover, focus or tap. */
function Hint({ text }: { text: string }) {
  return (
    <span className="desk-hint">
      <button type="button" aria-label={text} onClick={(event) => event.currentTarget.focus()}>
        ?
      </button>
      <span role="tooltip" className="desk-hint-pop">
        {text}
      </span>
    </span>
  );
}

function Welcome({ onClose, perYear, partner = false }: { onClose: () => void; perYear: number | null; partner?: boolean }) {
  const t = useMessages(deskWords);
  useEscape(onClose);
  return (
    <div className="desk-sheet-back is-center" onClick={onClose}>
      <div className="desk-welcome" role="dialog" aria-label={t.welcomeLabel} onClick={(event) => event.stopPropagation()}>
        <h2>{t.welcomeTitle}</h2>
        <p className="desk-lead">{t.welcomeLead}</p>
        <ol>
          <li>
            <b>{t.steps.text}</b>
            <span>{t.welcomeText}</span>
          </li>
          <li>
            <b>{t.steps.voice}</b>
            <span>{t.welcomeVoice}</span>
          </li>
          <li>
            <b>{t.steps.editors}</b>
            <span>{t.welcomeSeries(partner, perYear)}</span>
          </li>
        </ol>
        <button type="button" className="desk-btn desk-btn-red desk-wide" onClick={onClose}>
          {t.gotIt}
        </button>
      </div>
    </div>
  );
}

const addDraftKey = "boks-desk-add-text-v1";

/** Most authors arrive with finished texts: paste one and go straight to the voice. */
function AddTextSheet({ onClose, onCreate, maxMinutes }: { onClose: () => void; onCreate: (work: Work, later?: boolean) => Promise<void>; maxMinutes?: number }) {
  const t = useMessages(deskWords);
  const language = useUiLanguage();
  const minutes = minutesOrDefault(maxMinutes);
  useEscape(onClose);
  // What is typed or pasted here survives a tap outside, Esc or a reload, until it is saved.
  const [kept] = useState<{ title?: string; form?: Work["form"]; text?: string }>(() => {
    try {
      return JSON.parse(window.localStorage.getItem(addDraftKey) ?? "{}") ?? {};
    } catch {
      return {};
    }
  });
  const [title, setTitle] = useState(kept.title ?? "");
  const [form, setForm] = useState<Work["form"]>(kept.form === "prose" ? "prose" : "poem");
  const [text, setText] = useState(kept.text ?? "");
  const { attach: italicAttach, onPaste: italicPaste, onKeyDown: italicKeyDown, toggle: italicToggle } = useItalicField(setText);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    try {
      if (title.trim() || text.trim()) window.localStorage.setItem(addDraftKey, JSON.stringify({ title, form, text }));
      else window.localStorage.removeItem(addDraftKey);
    } catch {
      /* storage may be unavailable: the sheet still works */
    }
  }, [title, form, text]);
  const seconds = readingSeconds(text, form);
  const create = async (later: boolean) => {
    if (saving) return;
    const work = blankWork(title.trim());
    work.form = form;
    work.text = text.trim();
    work.maxMinutes = minutes;
    setSaving(true);
    try {
      await onCreate(work, later);
    } finally {
      setSaving(false);
    }
  };
  const reason = !text.trim()
    ? ""
    : text.trim().length > maxBokCharacters
      ? t.tooManyCharacters(maxBokCharacters)
      : seconds > textLimitSeconds(minutes) ? tooLongNote(minutes, "text", language) : "";
  return (
    <div className="desk-sheet-back" onClick={onClose}>
      <div className="desk-sheet" role="dialog" aria-label={t.addText} onClick={(event) => event.stopPropagation()}>
        <div className="desk-sheet-head">
          <h3>{t.addText}</h3>
          <button type="button" className="desk-x" onClick={onClose} aria-label={t.close}>
            ×
          </button>
        </div>
        <input className="desk-sheet-title" value={title} placeholder={t.title} maxLength={120} aria-label={t.title} onChange={(event) => setTitle(event.target.value)} />
        <div className="desk-switch" role="group" aria-label={t.formLabel}>
          {(["poem", "prose"] as const).map((item) => (
            <button key={item} type="button" className={form === item ? "is-on" : ""} onClick={() => setForm(item)}>
              {item === "poem" ? t.poem : t.prose}
            </button>
          ))}
        </div>
        <ItalicButton onToggle={italicToggle} />
        <textarea ref={italicAttach} onPaste={italicPaste} onKeyDown={italicKeyDown} className="desk-paste" rows={12} value={text} aria-label={t.text} placeholder={t.pastePlaceholder} onChange={(event) => setText(event.target.value)} />
        <p className="desk-calm">{reason || (text.trim() ? t.aboutMinutes(Math.max(1, Math.round(seconds / 60))) : t.upTo(minutesWord(minutes, language)))}</p>
        <button
          type="button"
          className="desk-btn desk-btn-red"
          disabled={!!reason || !text.trim() || saving}
          onClick={() => void create(false)}
        >
          {saving ? t.saving : t.nextReadAloud}
        </button>
        <button
          type="button"
          className="desk-quiet desk-center"
          disabled={!text.trim() || saving || text.trim().length > maxBokCharacters}
          onClick={() => void create(true)}
        >
          {t.saveForLater}
        </button>
        <p className="desk-calm">{t.addFoot}</p>
      </div>
    </div>
  );
}

/**
 * Reading one text after another without leaving the teleprompter: the
 * microphone is checked once; between texts, go on, read again or stop.
 */
function RecordRow({ works, desk, onClose }: { works: Work[]; desk: Desk; onClose: () => void }) {
  const t = useMessages(deskWords);
  const [list] = useState(works);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"recording" | "between" | "done">("recording");
  const [recorded, setRecorded] = useState<Record<string, number>>({});
  const work = list[index];
  const next = list[index + 1];
  const done = list.filter((item) => recorded[item.id] !== undefined);

  if (phase === "recording" && work) {
    return (
      <Teleprompter
        key={`${work.id}-${recorded[work.id] ?? "new"}`}
        text={work.text}
        title={t.rowTitle(work.title, index + 1, list.length)}
        estimatedSeconds={readingSeconds(work.text, work.form)}
        lead={index === 0 ? undefined : t.rowNext(work.title)}
        onCancel={() => setPhase("between")}
        onDone={(blob, seconds) => {
          void storeTake(desk, work, blob, seconds, t).catch(() =>
            setRecorded((current) => {
              const next = { ...current };
              delete next[work.id];
              return next;
            })
          );
          setRecorded((current) => ({ ...current, [work.id]: seconds }));
          setPhase("between");
        }}
      />
    );
  }

  return createPortal(
    <div className="desk-prompter desk-row" role="dialog" aria-label={t.row}>
      <header className="desk-prompter-top">
        <span className="desk-prompter-title">{t.row}</span>
        <span className="desk-prompter-count-line">{t.ofTotal(done.length, list.length)}</span>
        <button type="button" className="desk-prompter-close" onClick={onClose}>
          {t.close}
        </button>
      </header>
      <div className="desk-prompter-check">
        {phase === "between" && work ? (
          <>
            <p className="desk-prompter-lead">{recorded[work.id] !== undefined ? t.rowRecorded(work.title, duration(recorded[work.id])) : t.rowSkipped(work.title)}</p>
            <div className="desk-row-actions">
              {next ? (
                <button
                  type="button"
                  className="desk-btn desk-btn-red"
                  onClick={() => {
                    setIndex(index + 1);
                    setPhase("recording");
                  }}
                >
                  {t.rowGoOn(next.title)}
                </button>
              ) : (
                <button type="button" className="desk-btn desk-btn-red" onClick={() => setPhase("done")}>
                  {t.lastOne}
                </button>
              )}
              <button type="button" className="desk-row-secondary" onClick={() => setPhase("recording")}>
                {t.recordAgain}
              </button>
              <button type="button" className="desk-row-secondary" onClick={() => setPhase("done")}>
                {t.finish}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="desk-prompter-lead">{done.length ? t.rowDone(done.length) : t.rowNothing}</p>
            {done.length ? <p className="desk-prompter-hint">{t.rowGive}</p> : null}
            <div className="desk-row-actions">
              {done.length ? (
                <button
                  type="button"
                  className="desk-btn desk-btn-red"
                  onClick={() => {
                    done.forEach((item) => desk.enqueue(item.id));
                    onClose();
                  }}
                >
                  {t.sendToEditors}
                </button>
              ) : null}
              <button type="button" className="desk-row-secondary" onClick={onClose}>
                {done.length ? t.notYet : t.close}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

function SupportSheet({ desk, onClose }: { desk: Desk; onClose: () => void }) {
  useEscape(onClose);
  const t = useMessages(deskWords);
  const [kind, setKind] = useState<keyof DeskWords["supportKinds"]>("question");
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<SpaceMessage[] | null>(null);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    let alive = true;
    loadMyAuthorSpace()
      .then((page) => {
        if (!alive) return;
        setMessages(page.messages ?? []);
        if (page.unread) void markMyMessagesSeen().catch(() => undefined);
      })
      .catch(() => {
        if (alive) setMessages([]);
      });
    return () => {
      alive = false;
    };
  }, []);
  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const page = await sendMyMessage(`${t.supportKinds[kind]}: ${body}`);
      setMessages(page.messages ?? []);
      setText("");
    } catch (error) {
      desk.fail(error, t.messageFailed);
    } finally {
      setSending(false);
    }
  };
  const shown = [...(messages ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-40);
  return (
    <div className="desk-sheet-back" onClick={onClose}>
      <div className="desk-sheet" role="dialog" aria-label={t.writeEditors} onClick={(event) => event.stopPropagation()}>
        <div className="desk-sheet-head">
          <h3>{t.writeEditors}</h3>
          <button type="button" className="desk-x" onClick={onClose} aria-label={t.close}>
            ×
          </button>
        </div>
        <p className="desk-calm">{t.supportLead}</p>
        {messages === null ? <p className="desk-calm">{t.loadingThread}</p> : null}
        {messages?.length === 0 ? <p className="desk-calm">{t.noMessages}</p> : null}
        <div className="desk-thread-list">
          {shown.map((item) => (
            <div key={item.id} className={`desk-msg ${item.fromAuthor ? "is-me" : ""}`}>
              <small>
                {item.fromAuthor ? t.you : t.editors} · {t.when(item.createdAt)}
                {item.workTitle ? ` · ${t.quote(item.workTitle)}` : ""}
              </small>
              <p>{item.body}</p>
            </div>
          ))}
        </div>
        <div className="desk-chips">
          {(Object.keys(t.supportKinds) as (keyof DeskWords["supportKinds"])[]).map((item) => (
            <button key={item} type="button" className={kind === item ? "is-on" : ""} onClick={() => setKind(item)}>
              {t.supportKinds[item]}
            </button>
          ))}
        </div>
        <form
          className="desk-compose"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <textarea rows={3} value={text} maxLength={4000} aria-label={t.message} onChange={(event) => setText(event.target.value)} placeholder={t.messagePlaceholder} />
          <div className="desk-compose-row">
            <span className="desk-calm">{text.length > 3500 ? t.ofTotal(text.length, 4000) : ""}</span>
            <button type="submit" className="desk-btn desk-btn-ink" disabled={!text.trim() || sending}>
              {sending ? t.sending : t.send}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
