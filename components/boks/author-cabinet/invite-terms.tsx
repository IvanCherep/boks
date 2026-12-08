"use client";

import { useEffect, useState } from "react";
import { legalHref, legalNameProblem, planLabel, rub, type DocumentKind, type InviteTerms } from "@/lib/boks/author/agreement";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { defineMessages } from "@/lib/i18n/messages";

/**
 * The contract on the invitation screen (`docs/author-agreements.md`): the
 * plan the team chose, the full name for the contract, and three separate
 * boxes, none ticked beforehand: the offer, the consent to processing and the
 * consent to distribution (152-ФЗ wants each consent on its own). The button
 * below works once the name is written and every box is ticked.
 */

export type InviteTermsState = ReturnType<typeof useInviteTerms>;

export function useInviteTerms(
  token: string | null,
  inviteId: string | null,
  load: (token: string | null, inviteId: string | null) => Promise<InviteTerms | null>,
) {
  // The answer for the invitation it was asked about: loading until it is this one's.
  const key = token || inviteId ? `${token ?? ""}:${inviteId ?? ""}` : "";
  const [answer, setAnswer] = useState<{ key: string; value: InviteTerms | null } | null>(null);
  const [name, setName] = useState("");
  const [ticked, setTicked] = useState<Set<DocumentKind>>(new Set());
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!key) return;
    let live = true;
    load(token, inviteId)
      .then((value) => {
        if (!live) return;
        setAnswer({ key, value });
        if (value?.legalName) setName(value.legalName);
      })
      .catch(() => live && setAnswer({ key, value: null }));
    return () => {
      live = false;
    };
  }, [key, token, inviteId, load]);
  const loading = Boolean(key) && answer?.key !== key;
  const language = useUiLanguage();
  const nameProblem = legalNameProblem(name, language);
  const value = key && answer?.key === key ? answer.value : null;

  const ready = Boolean(value) && !nameProblem && Boolean(value?.documents.length) && value!.documents.every((doc) => ticked.has(doc.kind));

  return {
    value,
    loading,
    name,
    setName: (next: string) => { setName(next); setTouched(true); },
    touched,
    nameProblem,
    ticked,
    toggle(kind: DocumentKind) {
      const next = new Set(ticked);
      if (next.has(kind)) next.delete(kind); else next.add(kind);
      setTicked(next);
    },
    ready,
    payload(): Record<string, string> {
      const out: Record<string, string> = { legalName: name.replace(/\s+/g, " ").trim() };
      for (const doc of value?.documents ?? []) out[doc.kind] = doc.version;
      return out;
    },
  };
}

type BoxText = Record<DocumentKind, { before: string; link: string; after: string }>;

const words = defineMessages(
  {
    boxes: {
      author_offer: { before: "I have read and accept the ", link: "offer agreement", after: "" },
      author_partner_offer: { before: "I have read and accept the ", link: "partnership offer agreement", after: "" },
      author_pd_processing: { before: "I give my ", link: "consent to the processing of personal data", after: "" },
      author_pd_distribution: { before: "I give my ", link: "consent to the distribution of personal data", after: ": my name, photo, biography and voice will be on my page" },
    } as BoxText,
    plan: (plan: string) => `Plan “${plan}”`,
    planMore: (n: number) => `up to ${n} Series a year, no more than one a week`,
    perYear: (amount: string) => `${amount} a year`,
    free: "free",
    paidLead: (days: number) =>
      `No payment now. The cabinet opens right away: add texts and record your voice. You can pay within ${days} days by the QR code in the cabinet. `,
    pageOpen: "The editors start on your Series after payment.",
    pageClosed: "Your page opens to readers, and the editors start on your Series, after payment.",
    partnerLead: "The cabinet opens right away. There is nothing to pay. Your part: a post with a link to each published Series in your public account (section 6 of the contract).",
    freeLead: "The cabinet opens right away. The plan's condition: share each published Series in your public account (section 6 of the contract).",
    nameLabel: "Full legal name",
    namePlaceholder: "As in your passport",
    onPlan: (plan: string) => ` on the “${plan}” plan`,
    signature: "The contract is concluded electronically. Signing in with the code from your email serves as a simple electronic signature. The contract number and all documents will be in the cabinet.",
    documentsLanguage: "The documents are in Russian, as the contract is made under Russian law. An English version is being prepared.",
  },
  {
    ru: {
      boxes: {
        author_offer: { before: "Я прочитал(а) и принимаю ", link: "договор-оферту", after: "" },
        author_partner_offer: { before: "Я прочитал(а) и принимаю ", link: "договор-оферту о сотрудничестве", after: "" },
        author_pd_processing: { before: "Даю ", link: "согласие на обработку персональных данных", after: "" },
        author_pd_distribution: { before: "Даю ", link: "согласие на распространение персональных данных", after: ": имя, фото, биография и голос будут на моей странице" },
      },
      plan: (plan: string) => `Тариф «${plan}»`,
      planMore: (n: number) => `до ${n} серий в год, не чаще одной в неделю`,
      perYear: (amount: string) => `${amount} за год`,
      free: "бесплатно",
      paidLead: (days: number) =>
        `Сейчас платить не нужно. Кабинет откроется сразу: добавьте тексты и запишите голос. Оплатить можно в течение ${days} дней по QR-коду из кабинета. `,
      pageOpen: "Редакция начнёт делать Series после оплаты.",
      pageClosed: "Страница откроется читателям, а редакция начнёт делать Series после оплаты.",
      partnerLead: "Кабинет откроется сразу. Платить ничего не нужно. Ваша часть: пост со ссылкой на каждую вышедшую Series в своём открытом аккаунте (раздел 6 договора).",
      freeLead: "Кабинет откроется сразу. Условие тарифа: делиться каждой вышедшей Series в своём открытом аккаунте (раздел 6 договора).",
      nameLabel: "Фамилия, имя и отчество для договора",
      namePlaceholder: "Иванова Анна Сергеевна",
      onPlan: (plan: string) => ` по тарифу «${plan}»`,
      signature: "Договор заключается в электронной форме. Вход по коду из письма служит простой электронной подписью. Номер договора и все документы будут в кабинете.",
      // Russian readers read the documents as they are: no note.
      documentsLanguage: "",
    },
  }
);

export function InviteTermsBlock({ terms, pageOpen = false }: { terms: InviteTermsState; pageOpen?: boolean }) {
  const t = useMessages(words);
  const language = useUiLanguage();
  const value = terms.value;
  if (!value) return null;
  const paid = value.priceRub > 0;
  return (
    <div className="aag-terms">
      <div className="aag-plan">
        <span className="aag-plan__name">
          {t.plan(planLabel(value.plan, language))}
          {value.seriesPerYear ? <small className="aag-plan__more">{t.planMore(value.seriesPerYear)}</small> : null}
        </span>
        <span className="aag-plan__price">{paid ? t.perYear(rub(value.priceRub, language)) : t.free}</span>
      </div>
      {paid ? (
        <p className="aag-lead">
          {t.paidLead(value.payDays)}
          {pageOpen ? t.pageOpen : t.pageClosed}
        </p>
      ) : (
        <p className="aag-lead">{value.plan === "partner" ? t.partnerLead : t.freeLead}</p>
      )}

      <label className="aag-field">
        <span>{t.nameLabel}</span>
        <input
          value={terms.name}
          autoComplete="name"
          maxLength={200}
          placeholder={t.namePlaceholder}
          aria-invalid={terms.touched && Boolean(terms.nameProblem)}
          onChange={(event) => terms.setName(event.target.value)}
        />
        {terms.touched && terms.nameProblem && <small className="aag-field__problem">{terms.nameProblem}</small>}
      </label>

      <ul className="aag-boxes">
        {value.documents.map((doc) => {
          const text = t.boxes[doc.kind];
          return (
            <li key={doc.kind}>
              <label className="aag-box">
                <input type="checkbox" checked={terms.ticked.has(doc.kind)} onChange={() => terms.toggle(doc.kind)} />
                <span>
                  {text.before}
                  <a href={legalHref(doc.kind, doc.version)} target="_blank" rel="noreferrer noopener" onClick={(event) => event.stopPropagation()}>
                    {text.link}
                  </a>
                  {doc.kind === "author_offer" || doc.kind === "author_partner_offer" ? t.onPlan(planLabel(value.plan, language)) : ""}
                  {text.after}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="aag-small">{t.signature}</p>
      {t.documentsLanguage ? <p className="aag-small">{t.documentsLanguage}</p> : null}
    </div>
  );
}
