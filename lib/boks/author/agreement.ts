/**
 * The author contract online (`docs/author-agreements.md`): what the cabinet
 * shows about it and the QR code the author pays with. Pure, so it is tested
 * without a browser; the calls live in `components/boks/author-spaces/data.ts`.
 *
 * The helpers that make words take the interface language and default to
 * Russian: Studio and the payment purpose (which a Russian bank reads) use
 * them without one. Amounts stay in rubles in every language.
 */

import { defineMessages } from "@/lib/i18n/messages";
import { intlLocale } from "@/lib/i18n/locale";
import type { UiLanguage } from "@/lib/i18n/ui-language";

/** partner: «Сотрудничество», its own offer (/author/terms/partner): no money, a link to each Series. */
export type AuthorPlan = "launch" | "page" | "page_no_promotion" | "partner";
/** waived: the team decided this author does not pay (Studio → «Условия»: наш автор). */
export type PayState = "free" | "awaiting" | "reported" | "paid" | "waived" | "cancelled";
export type LegalKind = "author_offer" | "author_pd_processing" | "author_pd_distribution";

/** Every stored document: the three a contract names, and the offer of «Сотрудничество» (by link only, not in the list). */
export type DocumentKind = LegalKind | "author_partner_offer";

export const legalKinds: LegalKind[] = ["author_offer", "author_pd_processing", "author_pd_distribution"];

/** The address of each document's page: `/author/terms/<slug>`. */
export const legalSlug: Record<DocumentKind, string> = {
  author_offer: "offer",
  author_pd_processing: "processing",
  author_pd_distribution: "distribution",
  author_partner_offer: "partner",
};

export function legalKindFromSlug(slug: string): DocumentKind | null {
  const found = (Object.entries(legalSlug) as [DocumentKind, string][]).find(([, value]) => value === slug);
  return found ? found[0] : null;
}

/** The document a contract's entry is: its offer is the partner one under «Сотрудничество». */
export function agreementDocKind(kind: LegalKind, plan: AuthorPlan | null | undefined): DocumentKind {
  return kind === "author_offer" && plan === "partner" ? "author_partner_offer" : kind;
}

/** `/author/terms/offer` (the edition in force) or `/author/terms/offer/2026-11-23` (that edition, for good). */
export function legalHref(kind: DocumentKind, version?: string | null) {
  return `/author/terms/${legalSlug[kind]}${version ? `/${encodeURIComponent(version)}` : ""}`;
}

const words = defineMessages(
  {
    edition: (date: string, n: string) => `${date}, edition ${n}`,
    plans: {
      launch: "Joint launch",
      page: "Author's cabinet",
      page_no_promotion: "Author's cabinet without promotion",
      partner: "Partnership",
    } as Record<AuthorPlan, string>,
    paymentKinds: {
      tariff: "Annual plan",
      renewal: "Renewal for a year",
      extra: "Extra",
    } as Record<"tariff" | "renewal" | "extra", string>,
    nameMissing: "Write your full legal name.",
    nameTooLong: "Too long.",
    nameShape: "As in your passport: first and last name, letters only.",
  },
  {
    ru: {
      edition: (date: string, n: string) => `${date}, редакция ${n}`,
      plans: {
        launch: "Совместный запуск",
        page: "Кабинет автора",
        page_no_promotion: "Кабинет автора без продвижения",
        partner: "Сотрудничество",
      },
      paymentKinds: {
        tariff: "Годовой тариф",
        renewal: "Продление на год",
        extra: "Дополнительно",
      },
      nameMissing: "Впишите фамилию, имя и отчество.",
      nameTooLong: "Слишком длинно.",
      nameShape: "Как в паспорте: фамилия, имя и отчество, только буквы.",
    },
  }
);

/** «2026-11-23» → «23 ноября 2026»; «2026-11-23.2» → «23 ноября 2026, редакция 2» (in English "November 23, 2026, edition 2"). */
export function legalVersionLabel(version: string, language: UiLanguage = "ru") {
  const [day, n] = version.split(".");
  const date = ruDate(day, language);
  return n ? words[language].edition(date, n) : date;
}

/** The tariff's name in Russian, as Studio and the payment purpose say it. */
export const planName: Record<AuthorPlan, string> = words.ru.plans;

/** The tariff's name in the interface language. */
export function planLabel(plan: AuthorPlan, language: UiLanguage = "ru") {
  return words[language].plans[plan];
}

/** Who receives the money: a private person today, later a sole trader or a company. */
export type RecipientKind = "person" | "self_employed" | "sole_trader" | "company";
export const recipientKindName: Record<RecipientKind, string> = {
  person: "Физическое лицо",
  self_employed: "Самозанятый",
  sole_trader: "ИП",
  company: "Организация",
};

export type PaymentDetails = {
  recipient: string | null;
  recipientKind?: RecipientKind | null;
  inn: string | null;
  /** A company's KPP; nobody else has one. */
  kpp?: string | null;
  /** Some banks ask for the bank's own INN and KPP in a transfer by details. */
  bankInn?: string | null;
  bankKpp?: string | null;
  account: string | null;
  bank: string | null;
  bic: string | null;
  corrAccount: string | null;
  sbpPhone: string | null;
  sbpBank: string | null;
  payLink: string | null;
  updatedAt?: string | null;
};

export type AuthorAgreement = {
  id: string;
  number: string;
  plan: AuthorPlan;
  priceRub: number;
  legalName: string;
  email: string;
  acceptedAt: string;
  documents: Record<LegalKind, string>;
  payState: PayState;
  payDue: string | null;
  reportedAt: string | null;
  paidAt: string | null;
  paidAmountRub: number | null;
  periodStart: string | null;
  periodEnd: string | null;
  cancelledAt: string | null;
  /** While it waits for the money: where to pay. */
  payment?: PaymentDetails | null;
};

/** One payment under a contract («Договор и оплаты»): the tariff, later a renewal or an extra. */
export type AuthorPayment = {
  id: string;
  agreementId: string;
  kind: "tariff" | "renewal" | "extra";
  amountRub: number;
  state: "awaiting" | "reported" | "paid" | "waived" | "cancelled";
  dueOn: string | null;
  reportedAt: string | null;
  paidAt: string | null;
  paidAmountRub: number | null;
  /** The receipt from «Мой налог»: on «Договор и оплаты», and by email. */
  receiptUrl: string | null;
  createdAt: string;
  note?: string | null;
  markedAt?: string | null;
};

/** «Договор и оплаты»: a contract with its payments and the Series made in its year. */
export type BillingAgreement = AuthorAgreement & {
  seriesPerYear: number | null;
  seriesUsed: number;
  payments: AuthorPayment[];
};

export type MyBilling = { billing: "partner" | "paid"; agreements: BillingAgreement[] };

export const paymentKindName: Record<AuthorPayment["kind"], string> = words.ru.paymentKinds;

/** What a payment is for, in the interface language. */
export function paymentKindLabel(kind: AuthorPayment["kind"], language: UiLanguage = "ru") {
  return words[language].paymentKinds[kind];
}

/** The team's view adds who and from where. */
export type StudioAgreement = AuthorAgreement & {
  userId: string | null;
  spaceId: string | null;
  acceptedIp: string | null;
  acceptedAgent: string | null;
  payNote: string | null;
  /** The receipt from «Мой налог»: the team's only, sent to the author in a personal message. */
  receiptUrl: string | null;
  cancelReason: string | null;
  handle: string | null;
  name: string | null;
};

export type InviteTerms = {
  plan: AuthorPlan;
  priceRub: number;
  payDays: number;
  /** The Series a year the tariff promises (null: no yearly limit). */
  seriesPerYear?: number | null;
  legalName: string | null;
  documents: { kind: DocumentKind; version: string; title: string }[];
};

/** 30000 → «30 000 ₽»; in English "30,000 ₽" (the business bills in rubles). */
export function rub(amount: number, language: UiLanguage = "ru") {
  return `${new Intl.NumberFormat(intlLocale(language)).format(amount).replace(/ /g, " ")} ₽`;
}

/** «2026-12-23» → «23 декабря 2026»; in English "December 23, 2026". */
export function ruDate(value: string | null | undefined, language: UiLanguage = "ru") {
  if (!value) return "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00+03:00`) : new Date(value);
  if (Number.isNaN(day.getTime())) return "";
  return day.toLocaleDateString(intlLocale(language), { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" }).replace(/\s*г\.$/, "");
}

/** What the author writes in the payment's purpose, and what the QR code carries. */
export function paymentPurpose(agreement: Pick<AuthorAgreement, "number" | "plan" | "acceptedAt">) {
  return `Оплата по договору-оферте № ${agreement.number} от ${ruShortDate(agreement.acceptedAt)}, тариф «${planName[agreement.plan]}». Без НДС`;
}

function ruShortDate(value: string) {
  const day = new Date(value);
  if (Number.isNaN(day.getTime())) return "";
  return day.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Moscow" });
}

/** A value inside the payment QR: its separators cannot appear in it. */
function field(value: string) {
  return value.replace(/[|\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * The payment QR code by bank details (ГОСТ Р 56042-2014, «ST00012», UTF-8),
 * read by the camera of most Russian banking apps: it fills in the recipient,
 * the account, the amount in kopecks and the purpose. Null without the
 * details it needs (recipient, account, bank, BIC).
 */
export function gostPaymentQr(details: PaymentDetails | null | undefined, amountRub: number, purpose: string) {
  if (!details?.recipient || !details.account || !details.bank || !details.bic) return null;
  const parts = [
    "ST00012",
    `Name=${field(details.recipient)}`,
    `PersonalAcc=${details.account}`,
    `BankName=${field(details.bank)}`,
    `BIC=${details.bic}`,
  ];
  if (details.corrAccount) parts.push(`CorrespAcc=${details.corrAccount}`);
  if (details.inn) parts.push(`PayeeINN=${details.inn}`);
  if (details.recipientKind === "company" && details.kpp) parts.push(`KPP=${details.kpp}`);
  parts.push(`Sum=${Math.round(amountRub * 100)}`, `Purpose=${field(purpose)}`);
  return parts.join("|");
}

/**
 * What the QR code on the payment screen carries: the bank details first, so
 * the bank app fills in the recipient, the sum and the purpose with the
 * contract's number; the team's ready СБП link only when the details are not
 * complete (the link is a button of its own beside the code).
 */
export function paymentQr(agreement: Pick<AuthorAgreement, "number" | "plan" | "acceptedAt" | "priceRub" | "payment">) {
  // СБП comes first: the money arrives in minutes, a transfer by details takes days.
  if (agreement.payment?.payLink) return { kind: "link" as const, value: agreement.payment.payLink };
  const value = gostPaymentQr(agreement.payment, agreement.priceRub, paymentPurpose(agreement));
  if (value) return { kind: "details" as const, value };
  return null;
}

/** The QR code with the bank details, shown inside «Перевод по реквизитам» when СБП leads. */
export function requisitesQr(agreement: Pick<AuthorAgreement, "number" | "plan" | "acceptedAt" | "priceRub" | "payment">) {
  if (!agreement.payment?.payLink) return null;
  return gostPaymentQr(agreement.payment, agreement.priceRub, paymentPurpose(agreement));
}

/** «+79001234567» → «+7 900 123-45-67». */
export function phoneLabel(phone: string) {
  const m = /^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  return m ? `+7 ${m[1]} ${m[2]}-${m[3]}-${m[4]}` : phone;
}

/** Days left to pay, counted in Moscow; negative once the day has passed. */
export function daysToPay(payDue: string | null, now = new Date()) {
  if (!payDue) return null;
  const due = new Date(`${payDue}T23:59:59+03:00`).getTime();
  return Math.ceil((due - now.getTime()) / 86_400_000) - 1;
}

/** Whether the full name looks like one, as the database checks it; the reason in the interface language. */
export function legalNameProblem(value: string, language: UiLanguage = "ru") {
  const name = value.replace(/\s+/g, " ").trim();
  const t = words[language];
  if (!name) return t.nameMissing;
  if (name.length > 200) return t.nameTooLong;
  if (!/ /.test(name) || name.length < 5 || !/^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё .'-]*[A-Za-zА-Яа-яЁё.]$/.test(name)) {
    return t.nameShape;
  }
  return "";
}
