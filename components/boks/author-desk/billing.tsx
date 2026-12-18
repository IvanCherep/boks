"use client";

import "@/app/author-desk.css";
import { editorialPath } from "@/lib/boks/author/cabinet-route";
import "@/app/author-agreement.css";
import "@/app/author-billing.css";
import { useCallback, useEffect, useState } from "react";

import { loadMyBilling } from "@/components/boks/author-spaces/data";
import { AgreementCard, awaitingPayment } from "@/components/boks/author-cabinet/agreement-card";
import { readableBoksError } from "@/lib/boks/errors";
import {
  agreementDocKind,
  legalHref,
  legalKinds,
  legalVersionLabel,
  paymentKindLabel,
  planLabel,
  rub,
  ruDate,
  type AuthorAgreement,
  type AuthorPayment,
  type BillingAgreement,
  type LegalKind,
  type MyBilling,
} from "@/lib/boks/author/agreement";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { defineMessages } from "@/lib/i18n/messages";

/*
 * «Договор и оплаты» (`docs/author-agreements.md`, "Contract and payments"):
 * one quiet page with the contract, its year, every payment with its receipt
 * and the documents the author accepted. The Workshop speaks of money only
 * while a payment is asked for; the rest of the time it lives here, one link
 * away at the foot of the Workshop and of My page.
 */

function ruSeriesWord(n: number) {
  const m10 = n % 10;
  const m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? "серия" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "серии" : "серий";
}

const words = defineMessages(
  {
    docs: {
      author_offer: "Offer agreement",
      author_pd_processing: "Consent to the processing of personal data",
      author_pd_distribution: "Consent to the distribution of personal data",
    } as Record<LegalKind, string>,
    states: {
      awaiting: "Awaiting payment",
      reported: "Checking the transfer",
      paid: "Paid",
      waived: "No payment",
      cancelled: "Cancelled",
    } as Record<AuthorPayment["state"], string>,
    loadFailed: "Could not load. Check your connection and try again.",
    workshop: "Workshop",
    toWorkshopBack: "← To the Workshop",
    loading: "Loading",
    signInTitle: "Sign in to see your contract",
    signIn: "Sign in",
    openFailed: "Could not open",
    tryAgain: "Try again",
    noDocs: "No documents yet",
    noDocsBody: "If a contract or documents appear, they will be here.",
    toWorkshop: "To the Workshop",
    contract: "Contract",
    terms: "Accepted documents",
    weeklyNote: "No more than one Series a week, in your queue's order. The number per year is written in your contract and does not change until it ends.",
    receiptNote: (email: string) => `The receipt from «Мой налог» (the Russian tax service) comes to ${email} once we receive the payment, and appears here.`,
    viewReceipt: "View receipt",
    payments: "Payments",
    documents: "Documents",

    pastContracts: (n: number) => `Past contracts (${n})`,


    terminated: (date: string) => `Terminated on ${date}`,
    helpBefore: "A question about the contract or payment? ",
    helpLink: "Write to the editors",
    validUntil: (date: string) => `Valid until ${date}`,
    paidChip: "Paid",
    checking: "Checking the payment",
    payBy: (date: string) => `Payment due ${date}`,
    awaiting: "Awaiting payment",
    active: "Active",
    plan: "Plan",
    quotedPlan: (plan: string) => `“${plan}”`,
    contractNo: (number: string, date: string) => `No. ${number} dated ${date}`,
    price: "Price",
    perYear: (amount: string) => `${amount} a year`,
    period: "Period",
    noTerm: "no end date",
    startsOnPayment: "the year starts with the payment",
    series: "Series",
    seriesOfYear: (used: number, per: number) => `${used} of ${per} this year`,
    seriesNoLimit: (used: number) => `${used} Series, no yearly limit`,
    noLimit: "no yearly limit",

    reportedOn: (date: string) => `reported ${date}`,
    dueBy: (date: string) => `by ${date}`,
    paymentLine: (plan: string, number: string) => `“${plan}” · contract No. ${number}`,
    receiptLater: "the receipt will come by email",
  },
  {
    ru: {
      docs: {
        author_offer: "Договор-оферта",
        author_pd_processing: "Согласие на обработку персональных данных",
        author_pd_distribution: "Согласие на распространение персональных данных",
      },
      states: {
        awaiting: "Ждёт оплаты",
        reported: "Проверяем поступление",
        paid: "Оплачено",
        waived: "Без оплаты",
        cancelled: "Отменено",
      },
      loadFailed: "Не получилось загрузить. Проверьте интернет и попробуйте ещё раз.",
      workshop: "Мастерская",
      toWorkshopBack: "← В мастерскую",
      loading: "Загружаем",
      signInTitle: "Войдите, чтобы увидеть договор",
      signIn: "Войти",
      openFailed: "Не получилось открыть",
      tryAgain: "Попробовать ещё раз",
      noDocs: "Документов пока нет",
      noDocsBody: "Если появятся договор или документы, они будут здесь.",
      toWorkshop: "В мастерскую",
      contract: "Договор",
      terms: "Принятые документы",
      weeklyNote: "Не чаще одной серии в неделю, в порядке вашей очереди. Число в год записано в вашем договоре и не меняется до его конца.",
      receiptNote: (email: string) => `Чек из «Мой налог» приходит на почту ${email}, когда мы получаем оплату, и появляется здесь.`,
      viewReceipt: "Открыть чек",
      payments: "Оплаты",
      documents: "Документы",

      pastContracts: (n: number) => `Предыдущие договоры (${n})`,


      terminated: (date: string) => `Расторгнут ${date}`,
      helpBefore: "Вопрос по договору или оплате? ",
      helpLink: "Напишите редакции",
      validUntil: (date: string) => `Действует до ${date}`,
      paidChip: "Оплачен",
      checking: "Проверяем оплату",
      payBy: (date: string) => `Оплата до ${date}`,
      awaiting: "Ждёт оплаты",
      active: "Действует",
      plan: "Тариф",
      quotedPlan: (plan: string) => `«${plan}»`,
      contractNo: (number: string, date: string) => `№ ${number} от ${date}`,
      price: "Стоимость",
      perYear: (amount: string) => `${amount} за год`,
      period: "Период",
      noTerm: "без срока",
      startsOnPayment: "год начнётся с оплаты",
      series: "Серии",
      seriesOfYear: (used: number, per: number) => `${used} из ${per} за год`,
      seriesNoLimit: (used: number) => `${used} ${ruSeriesWord(used)}, без годового лимита`,
      noLimit: "без годового лимита",

      reportedOn: (date: string) => `сообщили ${date}`,
      dueBy: (date: string) => `до ${date}`,
      paymentLine: (plan: string, number: string) => `«${plan}» · договор № ${number}`,
      receiptLater: "чек придёт на почту",
    },
  }
);

export function AuthorBilling() {
  const t = useMessages(words);
  const language = useUiLanguage();
  const [data, setData] = useState<MyBilling | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "signed-out" | "failed">("loading");
  const [problem, setProblem] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await loadMyBilling());
      setStatus("ready");
    } catch (error) {
      const message = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? "");
      // A guest is refused by the database itself (42501, «permission denied»): that is «sign in», not the network.
      const code = (error as { code?: string })?.code;
      if (code === "42501" || /Sign in first|JWT|not authenticated|permission denied/i.test(message)) setStatus("signed-out");
      else {
        setProblem(readableBoksError(error, words[language].loadFailed, language));
        setStatus("failed");
      }
    }
  }, [language]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const current = data?.agreements.find((agreement) => agreement.payState !== "cancelled") ?? null;
  const past = data?.agreements.filter((agreement) => agreement !== current) ?? [];
  const partner = data?.billing === "partner";
  const payments = data?.agreements.flatMap((agreement) => agreement.payments.map((payment) => ({ payment, agreement }))) ?? [];

  return (
    <main className="acab desk bil">

      <div className="bil-body">
        <header className="bil-heading">
          <h1 className="bil-title">{t.documents}<span className="au-period">.</span></h1>
        </header>
        {status === "loading" ? (
          <div className="desk-loading" aria-busy="true" aria-label={t.loading}>
            <span />
            <span />
            <span />
          </div>
        ) : status === "signed-out" ? (
          <div className="desk-empty">
            <h3>{t.signInTitle}</h3>
            <a className="desk-btn desk-btn-red" href="/author">{t.signIn}</a>
          </div>
        ) : status === "failed" ? (
          <div className="desk-empty">
            <h3>{t.openFailed}</h3>
            <p>{problem}</p>
            <button type="button" className="desk-btn desk-btn-red" onClick={() => void load()}>{t.tryAgain}</button>
          </div>
        ) : !current ? (
          <div className="desk-empty">
            <h3>{t.noDocs}</h3>
            <p>{t.noDocsBody}</p>
            <a className="desk-btn desk-btn-ink" href="/author/desk">{t.toWorkshop}</a>
          </div>
        ) : (
          <>
            {/* The SBP payment, as on the live page since 2026-11-24: QR, «I have paid», then the check. */}
            {awaitingPayment(current) ? (
              <div className="bil-pay">
                <AgreementCard agreement={current} onChange={() => void load()} compact pageOpen />
              </div>
            ) : null}

            <Contract agreement={current} partner={partner} />

            {payments.length > 0 && (
              <section className="bil-section" aria-label={t.payments}>
                <h2>{t.payments}</h2>
                <ul className="bil-payments">
                  {payments.map(({ payment, agreement }) => (
                    <Payment key={payment.id} payment={payment} agreement={agreement} />
                  ))}
                </ul>
                <p className="bil-note">{t.receiptNote(current.email)}</p>
              </section>
            )}

            <section className="bil-section" aria-label={t.terms}>
              <h2>{t.terms}</h2>
              <LegalDocuments agreement={current} />
            </section>

            {past.length > 0 && (
              <details className="bil-section bil-past">
                <summary>{t.pastContracts(past.length)}</summary>
                {past.map((agreement) => (
                  <section key={agreement.id} className="bil-prior">
                    <h3>{t.quotedPlan(planLabel(agreement.plan, language))}</h3>
                    <p>{t.contractNo(agreement.number, ruDate(agreement.acceptedAt, language))}</p>
                    {agreement.cancelledAt && <p>{t.terminated(ruDate(agreement.cancelledAt, language))}</p>}
                    <LegalDocuments agreement={agreement} />
                  </section>
                ))}
              </details>
            )}

            <p className="bil-help">
              {t.helpBefore}
              <a href={editorialPath()}>{t.helpLink}</a>
            </p>
          </>
        )}
      </div>
    </main>
  );
}

function LegalDocuments({ agreement }: { agreement: BillingAgreement }) {
  const t = useMessages(words);
  const language = useUiLanguage();
  return (
    <ul className="bil-docs">
      {legalKinds.map((kind) => (
        <li key={kind}>
          <a href={legalHref(agreementDocKind(kind, agreement.plan), agreement.documents[kind])} target="_blank" rel="noreferrer noopener">
            <span>{t.docs[kind]}</span>
            {agreement.documents[kind] && <small>{legalVersionLabel(agreement.documents[kind], language)}</small>}
            <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M5 19 18 6M6 6h12v12"/></svg>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Contract({ agreement, partner }: { agreement: BillingAgreement; partner: boolean }) {
  const t = useMessages(words);
  const language = useUiLanguage();
  const date = (value: string | null | undefined) => ruDate(value, language);
  const free = partner || agreement.priceRub === 0;
  const per = agreement.seriesPerYear;
  const used = agreement.seriesUsed;
  const status =
    agreement.payState === "paid"
      ? { tone: "ok", text: agreement.periodEnd ? t.validUntil(date(agreement.periodEnd)) : t.paidChip }
      : agreement.payState === "reported"
        ? { tone: "wait", text: t.checking }
        : agreement.payState === "awaiting"
          ? { tone: "wait", text: agreement.payDue ? t.payBy(date(agreement.payDue)) : t.awaiting }
          : { tone: "ok", text: t.active };
  return (
    <section className="bil-card" aria-label={t.contract}>
      <div className="bil-card__head">
        <div>
          <span className="bil-eyebrow">{t.plan}</span>
          <strong>{t.quotedPlan(planLabel(agreement.plan, language))}</strong>
        </div>
        <span className={`bil-chip is-${status.tone}`}>{status.text}</span>
      </div>
      <dl className="bil-facts">
        <div>
          <dt>{t.contract}</dt>
          <dd>{t.contractNo(agreement.number, date(agreement.acceptedAt))}</dd>
        </div>
        {!free && (
          <div>
            <dt>{t.price}</dt>
            <dd>{t.perYear(rub(agreement.priceRub, language))}</dd>
          </div>
        )}
        <div>
          <dt>{t.period}</dt>
          <dd>
            {agreement.periodStart && agreement.periodEnd
              ? `${date(agreement.periodStart)} — ${date(agreement.periodEnd)}`
              : free
                ? t.noTerm
                : t.startsOnPayment}
          </dd>
        </div>
        <div>
          <dt>{t.series}</dt>
          <dd>
            {per ? t.seriesOfYear(used, per) : used ? t.seriesNoLimit(used) : t.noLimit}
            {per && agreement.payState === "paid" ? (
              <div className="bil-meter" aria-hidden="true">
                <span style={{ width: Math.min(100, used / per * 100) + "%" }} />
              </div>
            ) : null}
          </dd>
        </div>
      </dl>
      {per ? <p className="bil-note">{t.weeklyNote}</p> : null}
    </section>
  );
}

function Payment({ payment, agreement }: { payment: AuthorPayment; agreement: AuthorAgreement }) {
  const t = useMessages(words);
  const language = useUiLanguage();
  const when =
    payment.state === "paid"
      ? ruDate(payment.paidAt, language)
      : payment.state === "reported"
        ? t.reportedOn(ruDate(payment.reportedAt, language))
        : payment.dueOn
          ? t.dueBy(ruDate(payment.dueOn, language))
          : "";
  return (
    <li className={`bil-payment is-${payment.state}`}>
      <div className="bil-payment__what">
        <strong>{paymentKindLabel(payment.kind, language)}</strong>
        <small>
          {when || t.paymentLine(planLabel(agreement.plan, language), agreement.number)}
        </small>
      </div>
      <div className="bil-payment__sum">
        <strong>{rub(payment.paidAmountRub ?? payment.amountRub, language)}</strong>
        <span className={`bil-chip is-${payment.state === "paid" || payment.state === "waived" ? "ok" : "wait"}`}>{t.states[payment.state]}</span>
      </div>
      {payment.state === "paid" ? (
        payment.receiptUrl ? (
          <a className="bil-receipt" href={payment.receiptUrl} target="_blank" rel="noreferrer noopener">{t.viewReceipt}</a>
        ) : (
          <span className="bil-receipt is-later">{t.receiptLater}</span>
        )
      ) : null}
    </li>
  );
}

