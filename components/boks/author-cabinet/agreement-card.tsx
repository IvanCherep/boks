"use client";

import "@/app/author-agreement.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import { renderSVG } from "uqr";
import { loadMyAgreement, reportMyPayment } from "@/components/boks/author-spaces/data";
import { readableBoksError } from "@/lib/boks/errors";
import {
  agreementDocKind,
  daysToPay,
  legalHref,
  legalKinds,
  paymentPurpose,
  phoneLabel,
  gostPaymentQr,
  planLabel,
  rub,
  ruDate,
  type AuthorAgreement,
  type LegalKind,
} from "@/lib/boks/author/agreement";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { defineMessages } from "@/lib/i18n/messages";

/**
 * «Договор и оплата» in the cabinet (My page and the Workshop):
 * the contract's number, what it costs, how to pay by QR code or СБП, and
 * «Я оплатил(а)»; after the team marks the money, the year. The receipt is
 * not on the site: the team sends it to the author in a personal message.
 * Nothing shows for an author without an online contract. The payment's
 * purpose stays in Russian in every language: a Russian bank reads it.
 */

const words = defineMessages(
  {
    docs: {
      author_offer: "Offer agreement",
      author_pd_processing: "Consent to data processing",
      author_pd_distribution: "Consent to distribution",
    } as Record<LegalKind, string>,
    recipient: "Recipient",
    account: "Account",
    bank: "Bank",
    bic: "BIC",
    corrAccount: "Correspondent account",
    recipientInn: "Recipient's INN",
    recipientKpp: "Recipient's KPP",
    bankInn: "Bank's INN",
    bankKpp: "Bank's KPP",
    sbpByPhone: "SBP by phone number",
    amount: "Amount",
    purpose: "Purpose",
    preview: "This is a preview: for the author this button tells the editors about the payment, and Studio shows “Check payment”.",
    sendFailed: "Could not send. Try again.",
    contractNo: (number: string) => `Contract No. ${number}`,
    planDated: (plan: string, date: string) => `“${plan}” · dated ${date}`,
    validUntil: (date: string) => `valid until ${date}`,
    paidOn: (date: string) => `Paid ${date}`,
    noPayment: "No payment needed",
    active: "Active",
    contract: "Contract",
    hideDocs: "Hide documents",
    docsLink: "Documents",
    contractPayment: "Contract and payment",
    thanks: "Thank you, you reported the payment.",
    reportedBody:
      " We are checking the transfer, usually within one or two business days. When the money arrives, this will say “Paid”, we will email you the receipt, and the editors will start on your Series. You can keep adding texts and your voice meanwhile.",
    prepTitle: "Preparation period.",
    prepBody: " Add texts and record your voice. ",
    prepPageOpen: "The editors start on your Series after payment.",
    prepPageClosed: "Your page opens to readers, and the editors start on your Series, after payment.",
    payBy: (date: string) => `Pay by ${date}`,
    payWithSbp: "Pay with SBP",
    pay: "Pay",
    details: "Bank details",
    slowTransfer: "A transfer by bank details can take a few days.",
    qrLabel: "QR code with the bank details",
    qrCaption: "Point the camera in your banking app: everything fills in by itself",
    copied: "Copied",
    copyDetails: "Copy the bank details",
    hideDetails: "Hide the bank details",
    detailsLater: "The editors will send the payment details. If there is no email, write to us in “Requests and ideas”.",
    receiptByEmail: "We will email you the receipt.",
    iPaid: "I have paid",
  },
  {
    ru: {
      docs: {
        author_offer: "Договор-оферта",
        author_pd_processing: "Согласие на обработку данных",
        author_pd_distribution: "Согласие на распространение",
      },
      recipient: "Получатель",
      account: "Счёт",
      bank: "Банк",
      bic: "БИК",
      corrAccount: "Корр. счёт",
      recipientInn: "ИНН получателя",
      recipientKpp: "КПП получателя",
      bankInn: "ИНН банка",
      bankKpp: "КПП банка",
      sbpByPhone: "СБП по номеру",
      amount: "Сумма",
      purpose: "Назначение",
      preview: "Это предпросмотр: у автора эта кнопка сообщает редакции об оплате, и в Студии появляется «Проверить оплату».",
      sendFailed: "Не удалось отправить. Попробуйте ещё раз.",
      contractNo: (number: string) => `Договор № ${number}`,
      planDated: (plan: string, date: string) => `«${plan}» · от ${date}`,
      validUntil: (date: string) => `действует до ${date}`,
      paidOn: (date: string) => `Оплачен ${date}`,
      noPayment: "Оплата не требуется",
      active: "Действует",
      contract: "Договор",
      hideDocs: "Скрыть документы",
      docsLink: "Документы",
      contractPayment: "Договор и оплата",
      thanks: "Спасибо, вы сообщили об оплате.",
      reportedBody:
        " Проверяем поступление, обычно в течение одного-двух рабочих дней. Когда деньги придут, здесь будет «Оплачен», чек мы пришлём вам на почту, а редакция начнёт делать Series. Тексты и голос можно добавлять и сейчас.",
      prepTitle: "Подготовительный период.",
      prepBody: " Добавляйте тексты и записывайте голос. ",
      prepPageOpen: "Редакция начнёт делать Series после оплаты.",
      prepPageClosed: "Страница откроется читателям, а редакция начнёт делать Series после оплаты.",
      payBy: (date: string) => `Оплатить до ${date}`,
      payWithSbp: "Оплатить через СБП",
      pay: "Оплатить",
      details: "Реквизиты",
      slowTransfer: "Перевод по реквизитам может занять несколько дней.",
      qrLabel: "QR-код с реквизитами",
      qrCaption: "Наведите камеру в приложении банка: всё заполнится само",
      copied: "Скопировано",
      copyDetails: "Скопировать реквизиты",
      hideDetails: "Скрыть реквизиты",
      detailsLater: "Реквизиты для оплаты пришлёт редакция. Если письма нет, напишите нам в «Просьбы и предложения».",
      receiptByEmail: "Чек пришлём вам на почту.",
      iPaid: "Я оплатил(а)",
    },
  }
);

export function useMyAgreement() {
  const [agreement, setAgreement] = useState<AuthorAgreement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const reload = useCallback(async () => {
    try {
      setAgreement(await loadMyAgreement());
    } catch {
      setAgreement(null);
    } finally {
      setLoaded(true);
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => void reload(), 0);
    return () => window.clearTimeout(timer);
  }, [reload]);
  return { agreement, loaded, reload, setAgreement };
}

/** Whether the author's things wait for the payment before readers see them. */
export const awaitingPayment = (agreement: AuthorAgreement | null) => agreement?.payState === "awaiting" || agreement?.payState === "reported";

export function AgreementCard({
  agreement,
  onChange,
  compact = false,
  explained = false,
  pageOpen = false,
  preview = false,
}: {
  agreement: AuthorAgreement | null;
  onChange: (next: AuthorAgreement) => void;
  /** In the Workshop: only what asks for action, the rest behind «Договор». */
  compact?: boolean;
  /** The Workshop's «Как откроется ваша страница» already says why and when: no lead while it waits for the money. */
  explained?: boolean;
  /** The author's page is open already: only the Series wait for the money. */
  pageOpen?: boolean;
  /** Kept for callers; the payment shows at once now. */
  startOpen?: boolean;
  /** Studio's preview: everything as the author sees it, «Я оплатил(а)» sends nothing. */
  preview?: boolean;
}) {
  const [showDetails, setShowDetails] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [copied, setCopied] = useState("");
  const [showDocs, setShowDocs] = useState(false);
  const t = useMessages(words);
  const language = useUiLanguage();

  const detailsQr = useMemo(() => {
    if (!agreement || !awaitingPayment(agreement)) return null;
    const value = gostPaymentQr(agreement.payment, agreement.priceRub, paymentPurpose(agreement));
    if (!value) return null;
    try {
      return renderSVG(value, { border: 1, ecc: "M" });
    } catch {
      return null;
    }
  }, [agreement]);

  if (!agreement) return null;
  const waiting = awaitingPayment(agreement);
  const reported = agreement.payState === "reported";
  const purpose = paymentPurpose(agreement);
  const left = daysToPay(agreement.payDue);
  const pay = agreement.payment;
  const details = (pay?.account && pay.bic
    ? ([
        [t.recipient, pay.recipient],
        [t.account, pay.account],
        [t.bank, pay.bank],
        [t.bic, pay.bic],
        [t.corrAccount, pay.corrAccount],
        [t.recipientInn, pay.inn],
        [t.recipientKpp, pay.recipientKind === "company" ? pay.kpp : null],
        [t.bankInn, pay.bankInn],
        [t.bankKpp, pay.bankKpp],
      ] as [string, string | null | undefined][])
    : []
  ).filter((row): row is [string, string] => Boolean(row[1]));
  const detailsText = [
    ...(pay?.sbpPhone ? [`${t.sbpByPhone}: ${phoneLabel(pay.sbpPhone)}${pay.sbpBank ? `, ${pay.sbpBank}` : ""}`] : []),
    ...details.map(([label, value]) => `${label}: ${value}`),
    `${t.amount}: ${rub(agreement.priceRub, language)}`,
    `${t.purpose}: ${purpose}`,
  ].join("\n");
  // Without a СБП link the details are the way to pay: shown at once.
  const detailsOpen = showDetails || !pay?.payLink;

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      window.setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("");
    }
  }

  async function report() {
    if (preview) {
      setProblem(t.preview);
      return;
    }
    setBusy(true);
    setProblem("");
    try {
      onChange(await reportMyPayment());
    } catch (error) {
      setProblem(readableBoksError(error, t.sendFailed, language));
    } finally {
      setBusy(false);
    }
  }

  const docs = (
    <ul className="aag-docs">
      {legalKinds.map((kind) => (
        <li key={kind}>
          <a href={legalHref(agreementDocKind(kind, agreement.plan), agreement.documents[kind])} target="_blank" rel="noreferrer noopener">{t.docs[kind]}</a>
        </li>
      ))}
    </ul>
  );

  const title = (
    <div className="aag-card__head">
      <strong>{t.contractNo(agreement.number)}</strong>
      <span>{t.planDated(planLabel(agreement.plan, language), ruDate(agreement.acceptedAt, language))}</span>
    </div>
  );

  if (!waiting) {
    // Paid or free: one quiet line, the documents behind it.
    const until = agreement.periodEnd ? t.validUntil(ruDate(agreement.periodEnd, language)) : "";
    return (
      <section className="aag-card aag-card--done" aria-label={t.contract}>
        {title}
        <p className="aag-card__state">
          {agreement.payState === "paid" ? t.paidOn(ruDate(agreement.periodStart, language)) : agreement.payState === "waived" ? t.noPayment : t.active}
          {until ? ` · ${until}` : ""}
        </p>
        <button type="button" className="aag-link" aria-expanded={showDocs} onClick={() => setShowDocs(!showDocs)}>
          {showDocs ? t.hideDocs : t.docsLink}
        </button>
        {showDocs && docs}
      </section>
    );
  }

  return (
    <section className={`aag-card${reported ? " aag-card--reported" : ""}`} aria-label={t.contractPayment}>
      {title}
      {reported ? (
        <p className="aag-card__lead">
          <strong>{t.thanks}</strong>
          {t.reportedBody}
        </p>
      ) : explained ? null : (
        <p className="aag-card__lead">
          <strong>{t.prepTitle}</strong>
          {t.prepBody}
          {pageOpen ? t.prepPageOpen : t.prepPageClosed}
        </p>
      )}
      <div className="aag-amount">
        <strong>{rub(agreement.priceRub, language)}</strong>
        {agreement.payDue && !reported && (
          <span className={left !== null && left < 3 ? "aag-due__soon" : ""}>{t.payBy(ruDate(agreement.payDue, language))}</span>
        )}
      </div>

      {pay?.payLink && !reported ? (
        <a className="aag-sbp-button" href={pay.payLink} target="_blank" rel="noreferrer noopener" aria-label={t.payWithSbp}>
          <span>{t.pay}</span>
          <SbpMark />
          <span className="aag-sbp-button__word" aria-hidden="true">сбп</span>
        </a>
      ) : null}

      {details.length > 0 || pay?.sbpPhone ? (
        <div className="aag-details-pay">
          {!detailsOpen && (
            <button type="button" className="aag-link" aria-expanded={false} onClick={() => setShowDetails(true)}>{t.details}</button>
          )}
          {detailsOpen && (
            <>
              {pay?.payLink && <p className="aag-small">{t.slowTransfer}</p>}
              <div className="aag-req">
                {detailsQr && (
                  <figure className="aag-req__qr">
                    <div className="aag-qr__code" role="img" aria-label={t.qrLabel} dangerouslySetInnerHTML={{ __html: detailsQr }} />
                    <figcaption>{t.qrCaption}</figcaption>
                  </figure>
                )}
                <dl className="aag-plain">
                  {pay?.sbpPhone && (
                    <div><dt>{t.sbpByPhone}</dt><dd>{phoneLabel(pay.sbpPhone)}{pay.sbpBank ? `, ${pay.sbpBank}` : ""}</dd></div>
                  )}
                  {details.map(([label, value]) => (
                    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                  ))}
                  <div><dt>{t.amount}</dt><dd>{rub(agreement.priceRub, language)}</dd></div>
                  <div><dt>{t.purpose}</dt><dd lang="ru">{purpose}</dd></div>
                </dl>
              </div>
              <button type="button" className="btn btn-secondary aag-copy-all" onClick={() => void copy("all", detailsText)}>
                {copied === "all" ? t.copied : t.copyDetails}
              </button>
              {pay?.payLink && (
                <button type="button" className="aag-link" onClick={() => setShowDetails(false)}>{t.hideDetails}</button>
              )}
            </>
          )}
        </div>
      ) : null}

      {!pay?.payLink && details.length === 0 && !pay?.sbpPhone && (
        <p className="aag-small">{t.detailsLater}</p>
      )}

      {problem && <p className="notice" role="alert">{problem}</p>}
      <div className="aag-foot">
        <span className="aag-small">{t.receiptByEmail}</span>
        {!reported && <button type="button" className="aag-link" disabled={busy} onClick={() => void report()}>{t.iPaid}</button>}
        {!compact && (
          <button type="button" className="aag-link aag-link--quiet" aria-expanded={showDocs} onClick={() => setShowDocs(!showDocs)}>
            {showDocs ? t.hideDocs : t.docsLink}
          </button>
        )}
      </div>
      {showDocs && docs}
    </section>
  );
}

/** The СБП mark (Система быстрых платежей), as on bank payment buttons. */
function SbpMark() {
  return (
    <svg className="aag-sbp-mark" viewBox="0 0 23 28" aria-hidden="true" focusable="false">
      <path fill="#5B57A2" d="M0 6.1l3.4 6.1v3.7L0 22.1z" />
      <path fill="#D90751" d="M13.1 9.9l3.2-1.96 6.5-.01-9.7 5.97z" />
      <path fill="#FAB617" d="M13.1 6.1l.02 8.1-3.4-2.1V0z" />
      <path fill="#ED6F26" d="M22.8 7.9l-6.5.01-3.2-1.96L9.7 0z" />
      <path fill="#63B22F" d="M13.1 22.1v-3.9l-3.4-2.1V28z" />
      <path fill="#1487C9" d="M16.3 20.1L3.4 12.2 0 6.1l22.8 14z" />
      <path fill="#017F36" d="M9.7 28l3.4-6.1 3.2-1.9 6.5-.01z" />
      <path fill="#984995" d="M0 22.1l9.7-6-3.3-2-3 1.8z" />
    </svg>
  );
}
