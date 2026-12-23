"use client";

import { useState } from "react";
import { canQueue, type Work } from "@/lib/boks/author-desk/workflow";
import { daysToPay, ruDate, type AuthorAgreement } from "@/lib/boks/author/agreement";
import type { Desk } from "./store";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { defineMessages, plural as pluralOf } from "@/lib/i18n/messages";
import { linkOnlyPiecePath } from "@/lib/boks/link-only";

/*
 * «Как откроется ваша страница»: while the page is still closed, the way from
 * the first texts to the open page, one line a step, the current one marked
 * (the letter to new authors, "Как вы появитесь на платформе"). A paid author
 * has the payment among the steps; our authors do not.
 */

type Step = { key: string; title: string; status: string; short?: string; done: boolean; action?: { label: string; run: () => void } };

const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10;
  const m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};
const textsWord = (n: number) => `${n} ${plural(n, "текст", "текста", "текстов")}`;
const seriesWord = (n: number) => `${n} ${plural(n, "серия", "серии", "серий")}`;
/** «с 1 серией / с 3 сериями». */
const withSeries = (n: number) => `${n} ${plural(n, "серией", "сериями", "сериями")}`;
/** «делает 1 серию / 3 серии / 5 серий». */
const seriesAcc = (n: number) => `${n} ${plural(n, "серию", "серии", "серий")}`;
const enTexts = (n: number) => `${n} ${pluralOf("en", n, { one: "text", other: "texts" })}`;

const words = defineMessages(
  {
    label: "How your page opens",
    texts: "Texts",
    textsShort: enTexts,
    textsSome: (n: number) => `${enTexts(n)} in the cabinet. You can add more.`,
    textsNone: "Add the texts you want to start with.",
    voice: "Voice",
    voiceShort: (done: number, all: number) => `recorded ${done} of ${all}`,
    read: "Read",
    voiceNone: "Each text goes out in your reading: with the teleprompter or a finished recording.",
    voiceAll: "All texts are recorded.",
    voiceStart: (all: number) =>
      `Read ${all > 1 ? "the texts" : "the text"} with the teleprompter or upload a finished recording: ${all > 1 ? "each one goes out" : "it goes out"} in your reading.`,
    voiceSome: (done: number, all: number) => `Recorded ${done} of ${all}. Read the rest with the teleprompter or upload a recording.`,
    send: "Give to the editors",
    sendShortGiven: (n: number) => `given ${n}`,
    sendShortPaid: "up to 5 texts to start",
    sendAll: (n: number) => `Give all recorded (${n})`,
    sendGiven: (n: number, rest: number) => `Given: ${enTexts(n)}.${rest ? ` ${rest} more recorded but not given.` : ""}`,
    sendPaid: "To start, give up to 5 texts: the editors make the first Series from them.",
    sendFree: "Give the texts you want to start with: the editors make Series from them.",
    pay: "Payment",
    payShortReported: "checking the transfer",
    payShortBy: (date: string) => `by ${date}`,
    payShortDone: "received",
    payReported: "You reported the payment. We are checking the transfer, usually one or two business days.",
    payAwaiting: (date: string, days: number | null) =>
      `Due ${date}${days !== null ? ` (${days} ${pluralOf("en", days, { one: "day", other: "days" })} left)` : ""}. The editors start the Series after payment.`,
    payDone: "Payment received.",
    payAction: "Pay",
    series: "Series",
    seriesInWork: (n: number) => `in work ${n}`,
    seriesReadyShort: (n: number) => `ready ${n}`,
    afterPayment: "after payment",
    seriesUnpaid: "The editors start after payment.",
    seriesProgress: (inWork: number, ready: number) =>
      `${inWork ? `The editors are making ${inWork} Series` : "All Series are done"}${ready ? `, ${ready} ready` : ""}. You see each one first and can ask for fixes if needed.`,
    seriesNone: "The editors make Series from the texts you give and send them for you to watch.",
    open: "The page opens",
    openMany: (n: number) => `${n} Series ready. Watch them and open the page: the ones you choose go out.`,
    openOne: "1 Series ready: open the page and it goes out with it.",
    openWait: "With one button, together with the ready Series: you choose which ones go out. Until then only you and the editors see the page.",
    openConfirm: (n: number) =>
      `Open the page to readers? ${n > 1 ? `${n} Series go out with it and appear in the feed.` : "The Series goes out with it and appears in the feed."}`,
    openPage: "Open the page",
    openWith: (n: number) => `Open the page with ${n} Series`,
    chooseLead: "Which Series go out with the page? The rest stay with you: publish them later or ask for fixes.",
    untitled: "Untitled",
    watch: "Watch",
    tickOne: "Choose at least one",
    cancel: "Cancel",
  },
  {
    ru: {
      label: "Как откроется ваша страница",
      texts: "Тексты",
      textsShort: textsWord,
      textsSome: (n: number) => `В кабинете ${textsWord(n)}. Можно добавить ещё.`,
      textsNone: "Добавьте тексты, с которых хотите начать.",
      voice: "Голос",
      voiceShort: (done: number, all: number) => `записано ${done} из ${all}`,
      read: "Прочитать",
      voiceNone: "Каждый текст выходит в вашем чтении: с суфлёром или готовой записью.",
      voiceAll: "Все тексты записаны.",
      voiceStart: (all: number) =>
        `Прочитайте ${all > 1 ? "тексты" : "текст"} с суфлёром или загрузите готовую запись: ${all > 1 ? "каждый выходит" : "он выйдет"} в вашем чтении.`,
      voiceSome: (done: number, all: number) => `Записано ${done} из ${all}. Остальные прочитайте с суфлёром или загрузите запись.`,
      send: "Отдать редакции",
      sendShortGiven: (n: number) => `отдано ${n}`,
      sendShortPaid: "до 5 текстов для начала",
      sendAll: (n: number) => `Отдать все записанные (${n})`,
      sendGiven: (n: number, rest: number) =>
        `Отдано ${textsWord(n)}.${rest ? ` Ещё ${rest} ${plural(rest, "записан, но не отдан", "записаны, но не отданы", "записаны, но не отданы")}.` : ""}`,
      sendPaid: "Для начала отдайте до 5 текстов: из них редакция сделает первые серии.",
      sendFree: "Отдайте тексты, с которых хотите начать: редакция сделает из них серии.",
      pay: "Оплата",
      payShortReported: "проверяем поступление",
      payShortBy: (date: string) => `до ${date}`,
      payShortDone: "получена",
      payReported: "Вы сообщили об оплате. Проверяем поступление, обычно один-два рабочих дня.",
      payAwaiting: (date: string, days: number | null) => `До ${date}${days !== null ? ` (осталось ${days} дн.)` : ""}. Редакция начнёт серии после оплаты.`,
      payDone: "Оплата получена.",
      payAction: "Оплатить",
      series: "Серии",
      seriesInWork: (n: number) => `в работе ${n}`,
      seriesReadyShort: (n: number) => `готово ${n}`,
      afterPayment: "после оплаты",
      seriesUnpaid: "Редакция начнёт после оплаты.",
      seriesProgress: (inWork: number, ready: number) =>
        `${inWork ? `Редакция делает ${seriesAcc(inWork)}` : "Все серии сделаны"}${ready ? `, готово ${ready}` : ""}. Каждую вы увидите первыми и при необходимости попросите исправить.`,
      seriesNone: "Редакция сделает серии из отданных текстов и пришлёт вам посмотреть.",
      open: "Страница открывается",
      openMany: (n: number) => `Готово ${seriesWord(n)}. Посмотрите их и откройте страницу: выйдут те, что вы отметите.`,
      openOne: "Готова 1 серия: откройте страницу, и она выйдет вместе с ней.",
      openWait: "Одной кнопкой, вместе с готовыми сериями: вы сами отметите, какие выйдут. До этого страницу видите только вы и редакция.",
      openConfirm: (n: number) => `Открыть страницу читателям? ${n > 1 ? `${seriesWord(n)} выйдут` : "Серия выйдет"} вместе с ней и появятся в ленте.`,
      openPage: "Открыть страницу",
      openWith: (n: number) => `Открыть страницу с ${withSeries(n)}`,
      chooseLead: "Какие серии выйдут вместе со страницей? Остальные останутся у вас: опубликуете позже или попросите исправить.",
      untitled: "Без названия",
      watch: "Посмотреть",
      tickOne: "Отметьте хотя бы одну",
      cancel: "Отмена",
    },
  }
);

const voiced = (work: Work) => {
  const check = canQueue(work);
  return check.ok || !check.missing.some((m) => m === "voice" || m === "stale");
};

export function StartPath({ desk, agreement, onPay }: { desk: Desk; agreement: AuthorAgreement | null; onPay: () => void }) {
  const t = useMessages(words);
  const language = useUiLanguage();
  const state = desk.state;
  if (!state || state.author.pageStatus === "published") return null;
  const paid = state.author.billing === "paid";
  const works = state.works.filter((work) => !work.shelved || work.editors.step);
  const withEditors = works.filter((work) => work.editors.step && work.editors.step !== "published");
  // A piece the editors declined is not waiting to be given: it never holds the way back.
  const atHome = works.filter((work) => !work.editors.step && work.text.trim() && work.outcome?.kind !== "declined");
  const recorded = atHome.filter(voiced);
  const sendable = atHome.filter((work) => canQueue(work).ok);
  const inWork = works.filter((work) => work.editors.step === "production");
  const ready = works.filter((work) => work.editors.step === "approval");
  const all = withEditors.length + atHome.length;
  const payState = agreement?.payState ?? null;
  const unpaid = paid && (payState === "awaiting" || payState === "reported");

  const steps: Step[] = [
    {
      key: "texts",
      title: t.texts,
      done: all > 0,
      short: all > 0 ? t.textsShort(all) : undefined,
      status: all > 0 ? t.textsSome(all) : t.textsNone,
    },
    {
      key: "voice",
      title: t.voice,
      done: all > 0 && atHome.length === recorded.length,
      short: all > 0 ? t.voiceShort(recorded.length + withEditors.length, all) : undefined,
      action: atHome.find((work) => !voiced(work))
        ? { label: t.read, run: () => window.location.assign(`#w/${atHome.find((work) => !voiced(work))!.id}/voice`) }
        : undefined,
      status: !all
        ? t.voiceNone
        : atHome.length === recorded.length
          ? t.voiceAll
          : recorded.length + withEditors.length === 0
            ? t.voiceStart(all)
            : t.voiceSome(recorded.length + withEditors.length, all),
    },
    {
      key: "send",
      title: t.send,
      done: withEditors.length > 0 && sendable.length === 0,
      short: withEditors.length ? t.sendShortGiven(withEditors.length) : paid ? t.sendShortPaid : undefined,
      action: sendable.length
        ? {
            label: sendable.length > 1 ? t.sendAll(sendable.length) : t.send,
            run: () => void (async () => { for (const work of sendable) await desk.enqueue(work.id); })(),
          }
        : undefined,
      status: withEditors.length ? t.sendGiven(withEditors.length, sendable.length) : paid ? t.sendPaid : t.sendFree,
    },
  ];
  if (paid) {
    steps.push({
      key: "pay",
      title: t.pay,
      done: !unpaid,
      short: payState === "reported" ? t.payShortReported : payState === "awaiting" ? t.payShortBy(ruDate(agreement?.payDue, language)) : t.payShortDone,
      status:
        payState === "reported"
          ? t.payReported
          : payState === "awaiting"
            ? t.payAwaiting(ruDate(agreement?.payDue, language), daysToPay(agreement?.payDue ?? null))
            : t.payDone,
      action: payState === "awaiting" ? { label: t.payAction, run: onPay } : undefined,
    });
  }
  steps.push({
    key: "series",
    title: t.series,
    done: ready.length > 0 && inWork.length === 0,
    short: inWork.length || ready.length ? [inWork.length ? t.seriesInWork(inWork.length) : "", ready.length ? t.seriesReadyShort(ready.length) : ""].filter(Boolean).join(", ") : unpaid ? t.afterPayment : undefined,
    status: unpaid ? t.seriesUnpaid : inWork.length || ready.length ? t.seriesProgress(inWork.length, ready.length) : t.seriesNone,
  });
  steps.push({
    key: "open",
    title: t.open,
    done: false,
    status: ready.length && !inWork.length ? (ready.length > 1 ? t.openMany(ready.length) : t.openOne) : t.openWait,
  });

  const current = steps.findIndex((step) => !step.done);
  return (
    <section className="desk-section desk-start" aria-label={t.label}>
      <h2 className="desk-h2">{t.label}</h2>
      <ol className="desk-start-steps">
        {steps.map((step, index) => (
          <li key={step.key} className={step.done ? "is-done" : index === current ? "is-now" : ""}>
            <span className="desk-start-mark" aria-hidden>{step.done ? "✓" : index + 1}</span>
            <div>
              <b>
                {step.title}
                {index !== current && step.short ? <em> · {step.short}</em> : null}
              </b>
              {index === current ? <span>{step.status}</span> : null}
              {step.key === "open" && ready.length && !inWork.length ? <OpenPage desk={desk} ready={ready} /> : null}
              {step.action && (index === current || step.key === "pay" || step.key === "send") ? (
                <button type="button" className={`desk-btn ${index === current || step.key === "open" ? "desk-btn-red" : "desk-btn-ink"}`} onClick={step.action.run}>
                  {step.action.label}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * «Открыть страницу с N сериями» with a choice: every ready Series is ticked,
 * the author unticks any they do not want out yet. Those stay ready in the
 * Workshop: published later one by one, or sent back with «Попросить исправить».
 */
export function OpenPage({ desk, ready }: { desk: Desk; ready: Work[] }) {
  const t = useMessages(words);
  const [choosing, setChoosing] = useState(false);
  const [off, setOff] = useState<Set<string>>(() => new Set());
  const chosen = ready.filter((work) => !off.has(work.id));
  const open = (works: Work[]) => {
    const n = works.length;
    if (!n) return;
    if (window.confirm(t.openConfirm(n))) void desk.approveAll(works.map((work) => work.id));
  };
  if (ready.length < 2) {
    return (
      <button type="button" className="desk-btn desk-btn-red" onClick={() => open(ready)}>
        {t.openPage}
      </button>
    );
  }
  if (!choosing) {
    return (
      <button type="button" className="desk-btn desk-btn-red" onClick={() => setChoosing(true)}>
        {t.openWith(ready.length)}
      </button>
    );
  }
  return (
    <div className="desk-open-choose">
      <p>{t.chooseLead}</p>
      <ul>
        {ready.map((work) => {
          const piece = desk.state?.series[work.id]?.seriesPiece ?? null;
          return (
            <li key={work.id}>
              <label>
                <input
                  type="checkbox"
                  checked={!off.has(work.id)}
                  onChange={(event) =>
                    setOff((current) => {
                      const next = new Set(current);
                      if (event.target.checked) next.delete(work.id);
                      else next.add(work.id);
                      return next;
                    })
                  }
                />
                <span>{work.title || t.untitled}</span>
              </label>
              {piece ? (
                <a href={linkOnlyPiecePath(piece)} target="_blank" rel="noreferrer">
                  {t.watch}
                </a>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="desk-open-choose-actions">
        <button type="button" className="desk-btn desk-btn-red" disabled={!chosen.length} onClick={() => open(chosen)}>
          {chosen.length ? t.openWith(chosen.length) : t.tickOne}
        </button>
        <button type="button" className="desk-quiet" onClick={() => setChoosing(false)}>
          {t.cancel}
        </button>
      </div>
    </div>
  );
}
