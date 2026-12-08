"use client";

import "@/app/author-desk.css";
import "@/app/author-agreement.css";
import "@/app/author-billing.css";
import { useCallback, useEffect, useState } from "react";
import { AgreementCard, awaitingPayment } from "@/components/boks/author-cabinet/agreement-card";
import { loadMyBilling } from "@/components/boks/author-spaces/data";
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
    contractPayments: "Contract and payments",
    leadFree: "Here are your contract and the documents you accepted.",
    leadPaid: "Your plan, payments with receipts, and documents. The Workshop will remind you only if something is needed from you.",
    payments: "Payments",
    receiptNote: (email: string) => `The receipt from «Мой налог» (the Russian tax service) comes to ${email} once we receive the payment, and appears here.`,
    documents: "Documents",
    documentsNote: (date: string) => `The editions you accepted on ${date}. They apply to your contract even if new ones appear on the site.`,
    edition: (label: string) => `edition of ${label}`,
    pastContracts: (n: number) => `Past contracts (${n})`,
    number: (number: string) => `No. ${number}`,
    pastLine: (plan: string, date: string) => ` · “${plan}” · dated ${date}`,
    terminated: " · terminated",
    helpBefore: "A question about the contract or payment? ",
    helpLink: "Write to the editors",
    helpAfter: "; we usually reply within a business day.",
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
    meter: (used: number, per: number) => `${used} of ${per} Series this year`,
    weeklyNote: "No more than one Series a week, in your queue's order. The number per year is written in your contract and does not change until it ends.",
    reportedOn: (date: string) => `reported ${date}`,
    dueBy: (date: string) => `by ${date}`,
    paymentLine: (plan: string, number: string) => `“${plan}” · contract No. ${number}`,
    receipt: "Receipt ↗",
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
      contractPayments: "Договор и оплаты",
      leadFree: "Здесь ваш договор и документы, которые вы приняли.",
      leadPaid: "Ваш тариф, оплаты с чеками и документы. В мастерской мы напомним об этом, только если что-то понадобится от вас.",
      payments: "Оплаты",
      receiptNote: (email: string) => `Чек из «Мой налог» приходит на почту ${email}, когда мы получаем оплату, и появляется здесь.`,
      documents: "Документы",
      documentsNote: (date: string) => `Редакции, которые вы приняли ${date}. Они действуют для вашего договора, даже если на сайте появятся новые.`,
      edition: (label: string) => `редакция от ${label}`,
      pastContracts: (n: number) => `Прошлые договоры (${n})`,
      number: (number: string) => `№ ${number}`,
      pastLine: (plan: string, date: string) => ` · «${plan}» · от ${date}`,
      terminated: " · расторгнут",
      helpBefore: "Вопрос по договору или оплате? ",
      helpLink: "Напишите редакции",
      helpAfter: ", обычно отвечаем в течение рабочего дня.",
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
      meter: (used: number, per: number) => `${used} из ${per} серий за год`,
      weeklyNote: "Не чаще одной серии в неделю, в порядке вашей очереди. Число в год записано в вашем договоре и не меняется до его конца.",
      reportedOn: (date: string) => `сообщили ${date}`,
      dueBy: (date: string) => `до ${date}`,
      paymentLine: (plan: string, number: string) => `«${plan}» · договор № ${number}`,
      receipt: "Чек ↗",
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
      if (/Sign in first|JWT|not authenticated/i.test(message)) setStatus("signed-out");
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
      <header className="desk-top">
        <a href="/author/desk" className="desk-brand">
          boks <span>{t.workshop}</span>
        </a>
        <nav className="desk-top-links">
          <a href="/author/desk">{t.toWorkshopBack}</a>
        </nav>
      </header>

      <div className="bil-body">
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
            <h1 className="bil-title">{partner || current.priceRub === 0 ? t.contract : t.contractPayments}</h1>
            <p className="bil-lead">{partner || current.priceRub === 0 ? t.leadFree : t.leadPaid}</p>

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

            <section className="bil-section" aria-label={t.documents}>
              <h2>{t.documents}</h2>
              <p className="bil-note">{t.documentsNote(ruDate(current.acceptedAt, language))}</p>
              <ul className="bil-docs">
                {legalKinds.map((kind) => (
                  <li key={kind}>
                    <a href={legalHref(agreementDocKind(kind, current.plan), current.documents[kind])} target="_blank" rel="noreferrer noopener">
                      <span>{t.docs[kind]}</span>
                      <small>{t.edition(legalVersionLabel(current.documents[kind], language))}</small>
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            {past.length > 0 && (
              <details className="bil-section bil-past">
                <summary>{t.pastContracts(past.length)}</summary>
                <ul>
                  {past.map((agreement) => (
                    <li key={agreement.id}>
                      <b>{t.number(agreement.number)}</b>
                      {t.pastLine(planLabel(agreement.plan, language), ruDate(agreement.acceptedAt, language))}
                      {agreement.periodStart && agreement.periodEnd ? ` · ${ruDate(agreement.periodStart, language)} — ${ruDate(agreement.periodEnd, language)}` : ""}
                      {agreement.payState === "cancelled" ? t.terminated : ""}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <p className="bil-help">
              {t.helpBefore}
              <a href="/author/desk#support">{t.helpLink}</a>
              {t.helpAfter}
            </p>
          </>
        )}
      </div>
    </main>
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
          <dd>{per ? t.seriesOfYear(used, per) : used ? t.seriesNoLimit(used) : t.noLimit}</dd>
        </div>
      </dl>
      {per ? (
        <div className="bil-meter" role="img" aria-label={t.meter(used, per)}>
          <span style={{ width: `${Math.min(100, Math.round((used / per) * 100))}%` }} />
        </div>
      ) : null}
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
          {t.paymentLine(planLabel(agreement.plan, language), agreement.number)}
          {when ? ` · ${when}` : ""}
        </small>
      </div>
      <div className="bil-payment__sum">
        <strong>{rub(payment.paidAmountRub ?? payment.amountRub, language)}</strong>
        <span className={`bil-chip is-${payment.state === "paid" || payment.state === "waived" ? "ok" : "wait"}`}>{t.states[payment.state]}</span>
      </div>
      {payment.state === "paid" ? (
        payment.receiptUrl ? (
          <a className="bil-receipt" href={payment.receiptUrl} target="_blank" rel="noreferrer noopener">{t.receipt}</a>
        ) : (
          <span className="bil-receipt is-later">{t.receiptLater}</span>
        )
      ) : null}
    </li>
  );
}
