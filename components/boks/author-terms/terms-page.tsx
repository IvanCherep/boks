"use client";

import "@/app/author-terms.css";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BoksLogo } from "@/components/boks/reader/boks-logo";
import { ReaderBackIcon } from "@/components/boks/reader/reader-icons";
import { supportEmail, supportMailto } from "@/lib/boks/contact";
import { legalHref, legalKindFromSlug, legalKinds, legalVersionLabel, type DocumentKind } from "@/lib/boks/author/agreement";
import { parseLegalMarkdown, type Inline, type LegalBlock } from "@/lib/boks/author/legal-markdown";
import { privacyRu } from "@/app/privacy/privacy-ru";
import { privacyEn } from "@/app/privacy/privacy-en";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { defineMessages } from "@/lib/i18n/messages";
import { loadLegalDocument, loadLegalDocuments, type LegalDocument, type LegalDocumentEntry } from "./terms-data";
import { documentHeadings, offerBeforePageStays } from "./terms-titles";

/**
 * The documents for authors (`docs/author-agreements.md`), in the frame of
 * /terms and /privacy (`legal-v45.css`): `/author/terms` lists them,
 * `/author/terms/<doc>` is the edition in force and
 * `/author/terms/<doc>/<version>` one edition for good, the one a contract
 * names. The text is the stored edition word for word; «Главное» above it is
 * a short summary that says it does not replace the text.
 *
 * The fourth tab, `/author/terms/privacy`, is the Privacy policy of /privacy
 * (the one policy for everyone, the one the offer names) shown in this frame,
 * so an author moving between the four documents never loses the way back.
 * /privacy in turn has a tab back to these documents.
 *
 * The documents are a contract under Russian law and stay in Russian in every
 * interface language (`lang="ru"` marks that text). In English only the frame
 * is English: the tabs, the summary above the text and the notes, with a line
 * saying the documents are in Russian and an English version is coming.
 */

type Highlights = Record<DocumentKind, { title: string; body: string }[]>;

const words = defineMessages(
  {
    short: {
      author_partner_offer: "Partnership",
      author_offer: "Offer",
      author_pd_processing: "Data processing",
      author_pd_distribution: "Data distribution",
    } as Record<DocumentKind, string>,
    lead: {
      author_partner_offer: "The terms of the Partnership plan: Boks makes the author's page and Boks Series free of charge; the author shares a link to each published Series on their social media.",
      author_offer: "The terms on which Boks makes the author's page and Boks Series. The contract is concluded on the site: by the editors' invitation, with a tick in the cabinet.",
      author_pd_processing: "Which of the author's data the contract and the cabinet need, why, where they are kept and how to withdraw consent.",
      author_pd_distribution: "What readers see about the author on the page and in Series, and how to stop it.",
    } as Record<DocumentKind, string>,
    // Offers before 2026-12-19: the page was placed for the year, and hiding a whole page was not in them.
    highlightsBeforePageStays: {
      author_partner_offer: [
        { title: "Free of charge", body: "The page, the cabinet and Boks Series in your voice at no cost. No requirements for views or followers, no penalties." },
        { title: "Your part", body: "For each published Series, a post with a link to it in your public account, within 30 days and kept up for at least 30 days. If there are no posts, the editors may stop work on new Series." },
        { title: "Rights and responsibility", body: "The rights to your texts and recordings stay with you, and you are responsible for them. You watch each release first, publish it yourself and can take it down at any time; after a rights holder's complaint or in a disputed case, the editors may take it down or delete it." },
      ],
      author_offer: [
        { title: "What is included", body: "An author's page, a cabinet and Boks Series in your voice: 1 to 5 at the start, up to 12 a year in total, no more than one a week. Series have no separate price: you pay for creating the page and hosting it for a year." },
        { title: "Payment", body: "“Author's cabinet” costs 30,000 ₽ a year. The cabinet opens at once, and you can pay within 30 days; the year counts from the day of payment." },
        { title: "Rights and responsibility", body: "The rights to your texts and recordings stay with you, and you are responsible for them. You watch each release first, publish it yourself and can take it down at any time; after a rights holder's complaint or in a disputed case, the editors may take it down or delete it." },
      ],
    } as Pick<Highlights, "author_partner_offer" | "author_offer">,
    highlights: {
      author_partner_offer: [
        { title: "Free of charge", body: "The page, the cabinet and Boks Series in your voice at no cost. The page stays on the platform with no time limit, as long as Boks runs. No requirements for views or followers, no penalties." },
        { title: "Your part", body: "For each published Series, a post with a link to it in your public account, within 30 days and kept up for at least 30 days. If there are no posts, the editors may stop work on new Series." },
        { title: "Rights and responsibility", body: "The rights to your texts and recordings stay with you, and you are responsible for them. You watch each release first, publish it yourself and can take it down at any time; after a rights holder's complaint or in a disputed case, the editors may take it down or delete it. The editors may also hide an author's whole page, for example for breaking the platform's rules or the norms of morality and ethics." },
      ],
      author_offer: [
        { title: "What is included", body: "An author's page, a cabinet and Boks Series in your voice: 1 to 5 at the start, up to 12 a year in total, no more than one a week. Series have no separate price: you pay for creating the page and a year of work on Series. The page stays on the platform after that year, as long as Boks runs." },
        { title: "Payment", body: "“Author's cabinet” costs 30,000 ₽ a year. The cabinet opens at once, and you can pay within 30 days; the year for Series counts from the day of payment." },
        { title: "Rights and responsibility", body: "The rights to your texts and recordings stay with you, and you are responsible for them. You watch each release first, publish it yourself and can take it down at any time; after a rights holder's complaint or in a disputed case, the editors may take it down or delete it. The editors may also hide an author's whole page, for example for breaking the platform's rules or the norms of morality and ethics." },
      ],
      author_pd_processing: [
        { title: "Why", body: "To conclude and perform the contract: the cabinet, the page, Series, contact with you and payments." },
        { title: "Where they are kept", body: "On servers in Russia. Texts and voice are analyzed and used to train Boks AI; the voice is not used to identify you, for synthesis or for cloning." },
        { title: "How to withdraw", body: "By email to support@tryboks.com from your account's address, or through the cabinet." },
      ],
      author_pd_distribution: [
        { title: "What readers see", body: "On tryboks.com: your name or pen name, photo, biography, your voice in the Series you published and in materials about Boks, and the links you gave yourself." },
        { title: "What is not published", body: "Your email, and details of the contract and payment." },
        { title: "How to stop it", body: "By a request to support@tryboks.com: distribution stops from the moment it is received. You can take Series down in the cabinet yourself." },
      ],
    } as Highlights,
    russianNote: "These documents are in Russian: the contract is made under Russian law.",
    forAuthors: "For authors",
    allDocuments: "All documents",
    tabsLabel: "Documents for authors",
    privacyTab: "Privacy",
    summary: "Summary",
    privacySummaryNote: "This is a short summary. The full text below governs how data is processed.",
    summaryNote: "This is a short summary. The full text below sets the terms.",
    contents: "Contents",
    table: "Table",
    privacyKicker: "For all Boks users",
    privacySub: { before: "One document for readers and authors. It is also published at ", href: "/privacy?lang=en", after: ", in English too." },
    questions: "Any questions?",
    writeTo: " Write to ",
    print: "Print or save as PDF",
    loadFailed: "Could not load the document",
    noDocument: "No such document",
    loadFailedHint: "Check your connection and reload the page.",
    noDocumentHint: "Check the link or open the list of documents.",
    allForAuthors: "All documents for authors",
    editionOf: (label: string) => `Edition of ${label}`,
    inForce: "in force now",
    previousEdition: "previous edition",
    loading: "Loading…",
    oldEdition: "This is a previous edition. It applies to contracts made under it. ",
    openCurrent: "Open the edition in force",
    loadingDocument: "Loading the document…",
    fullText: "Full text, in Russian",
    permalink: "Permanent link to this edition",
    checksum: (version: string) => `Edition ${version}. Text checksum (SHA-256): `,
    allEditions: "All editions:",
    documentTitle: (heading: string, label: string) => `${heading}, edition of ${label} · Boks`,
    privacyTitle: (title: string) => `${title} · Boks`,
    indexTitle: "Documents for authors",
    indexIntro: "The contract with an author is concluded on the site: the editors send an invitation, the author signs in with the code from their email and ticks their consent to these documents. Every edition stays available at its own permanent link.",
    listFailed: "Could not load the list. Reload the page.",
    currentEdition: (label: string) => `Edition in force of ${label} →`,
    olderEditions: "Previous editions:",
    privacyCardKind: "Privacy · for everyone",
    privacyCardLead: "The operator's policy on processing personal data: who processes which data and on what grounds, and the rights of readers and authors.",
    termsHref: "/terms?lang=en",
    termsKind: "Terms · for everyone",
    termsTitle: "Terms of use",
    termsLead: "The general rules of the service. For an author with a contract, the offer agreement applies in the part it governs.",
    open: "Open →",
  },
  {
    ru: {
      short: {
        author_partner_offer: "Сотрудничество",
        author_offer: "Договор-оферта",
        author_pd_processing: "Обработка данных",
        author_pd_distribution: "Распространение данных",
      },
      lead: {
        author_partner_offer: "Условия тарифа «Сотрудничество»: Boks делает авторскую страницу и Boks Series без оплаты, автор делится ссылкой на каждую вышедшую Series в своих соцсетях.",
        author_offer: "Условия, на которых Boks делает авторскую страницу и Boks Series. Договор заключается на сайте: по приглашению редакции, отметкой в кабинете.",
        author_pd_processing: "Какие данные автора нужны для договора и кабинета, зачем, где они хранятся и как отозвать согласие.",
        author_pd_distribution: "Что из сведений об авторе видят читатели на странице и в Series и как это прекратить.",
      },
      // Offers before 2026-12-19: the page was placed for the year, and hiding a whole page was not in them.
      highlightsBeforePageStays: {
        author_partner_offer: [
          { title: "Без оплаты", body: "Страница, кабинет и Boks Series вашим голосом бесплатно. Требований к просмотрам и подписчикам нет, штрафов нет." },
          { title: "Ваша часть", body: "О каждой вышедшей Series пост со ссылкой на неё в вашем открытом аккаунте, в течение 30 дней и не меньше чем на 30 дней. Если постов нет, редакция может остановить работу над новыми Series." },
          { title: "Права и ответственность", body: "Права на тексты и записи остаются у вас, и отвечаете за них вы. Выпуск вы смотрите первым, публикуете сами и можете снять в любой момент; по жалобе правообладателя или в спорной ситуации его может снять или удалить редакция." },
        ],
        author_offer: [
          { title: "Что входит", body: "Авторская страница, кабинет и Boks Series вашим голосом: от 1 до 5 на старте, всего до 12 за год, не чаще одной в неделю. Series отдельной цены не имеют: вы платите за создание страницы и её размещение на год." },
          { title: "Оплата", body: "«Кабинет автора» стоит 30 000 ₽ за год. Кабинет открывается сразу, оплатить можно в течение 30 дней; год считается со дня оплаты." },
          { title: "Права и ответственность", body: "Права на тексты и записи остаются у вас, и отвечаете за них вы. Выпуск вы смотрите первым, публикуете сами и можете снять в любой момент; по жалобе правообладателя или в спорной ситуации его может снять или удалить редакция." },
        ],
      },
      highlights: {
        author_partner_offer: [
          { title: "Без оплаты", body: "Страница, кабинет и Boks Series вашим голосом бесплатно. Страница остаётся на платформе без ограничения срока, пока работает Boks. Требований к просмотрам и подписчикам нет, штрафов нет." },
          { title: "Ваша часть", body: "О каждой вышедшей Series пост со ссылкой на неё в вашем открытом аккаунте, в течение 30 дней и не меньше чем на 30 дней. Если постов нет, редакция может остановить работу над новыми Series." },
          { title: "Права и ответственность", body: "Права на тексты и записи остаются у вас, и отвечаете за них вы. Выпуск вы смотрите первым, публикуете сами и можете снять в любой момент; по жалобе правообладателя или в спорной ситуации его может снять или удалить редакция. Редакция также вправе скрыть страницу автора целиком, например за нарушение правил платформы или норм морали и этики." },
        ],
        author_offer: [
          { title: "Что входит", body: "Авторская страница, кабинет и Boks Series вашим голосом: от 1 до 5 на старте, всего до 12 за год, не чаще одной в неделю. Series отдельной цены не имеют: вы платите за создание страницы и год работы над Series. Страница остаётся на платформе и после этого года, пока работает Boks." },
          { title: "Оплата", body: "«Кабинет автора» стоит 30 000 ₽ за год. Кабинет открывается сразу, оплатить можно в течение 30 дней; год для Series считается со дня оплаты." },
          { title: "Права и ответственность", body: "Права на тексты и записи остаются у вас, и отвечаете за них вы. Выпуск вы смотрите первым, публикуете сами и можете снять в любой момент; по жалобе правообладателя или в спорной ситуации его может снять или удалить редакция. Редакция также вправе скрыть страницу автора целиком, например за нарушение правил платформы или норм морали и этики." },
        ],
        author_pd_processing: [
          { title: "Зачем", body: "Чтобы заключить и исполнять договор: кабинет, страница, Series, связь с вами и расчёты." },
          { title: "Где хранятся", body: "На серверах в России. Тексты и голос анализируются и служат обучению Boks AI; голос не используется для распознавания личности, синтеза или клонирования." },
          { title: "Как отозвать", body: "Письмом на support@tryboks.com с почты вашего аккаунта или через кабинет." },
        ],
        author_pd_distribution: [
          { title: "Что видят читатели", body: "На tryboks.com: имя или псевдоним, фото, биографию, голос в опубликованных вами Series и в материалах о Boks, ссылки, которые вы указали сами." },
          { title: "Что не публикуется", body: "Почта, сведения о договоре и об оплате." },
          { title: "Как прекратить", body: "Требованием на support@tryboks.com: распространение прекращается с момента его получения. Series можно снять в кабинете самому." },
        ],
      },
      // Russian readers read the documents as they are: no note.
      russianNote: "",
      forAuthors: "Для авторов",
      allDocuments: "Все документы",
      tabsLabel: "Документы для авторов",
      privacyTab: "Конфиденциальность",
      summary: "Главное",
      privacySummaryNote: "Это краткое изложение. Порядок обработки данных определяет полный текст ниже.",
      summaryNote: "Это краткое изложение. Условия определяет полный текст ниже.",
      contents: "Содержание",
      table: "Таблица",
      privacyKicker: "Для всех пользователей Boks",
      privacySub: { before: "Один документ для читателей и авторов. Он же опубликован по адресу ", href: "/privacy?lang=ru", after: ", там есть и английская версия." },
      questions: "Остались вопросы?",
      writeTo: " Напишите на ",
      print: "Распечатать или сохранить в PDF",
      loadFailed: "Не удалось загрузить документ",
      noDocument: "Такого документа нет",
      loadFailedHint: "Проверьте интернет и обновите страницу.",
      noDocumentHint: "Проверьте ссылку или откройте список документов.",
      allForAuthors: "Все документы для авторов",
      editionOf: (label: string) => `Редакция от ${label}`,
      inForce: "действует сейчас",
      previousEdition: "прежняя редакция",
      loading: "Загружаем…",
      oldEdition: "Это прежняя редакция. Она действует для договоров, заключённых по ней. ",
      openCurrent: "Открыть действующую редакцию",
      loadingDocument: "Загружаем документ…",
      fullText: "Полный текст",
      permalink: "Постоянная ссылка на эту редакцию",
      checksum: (version: string) => `Редакция ${version}. Контрольная сумма текста (SHA-256): `,
      allEditions: "Все редакции:",
      documentTitle: (heading: string, label: string) => `${heading}, редакция ${label} · Boks`,
      privacyTitle: (title: string) => `${title} · Boks`,
      indexTitle: "Документы для авторов",
      indexIntro: "Договор с автором заключается на сайте: редакция присылает приглашение, автор входит по коду из почты и отмечает согласие с этими документами. Каждая редакция остаётся доступной по своей постоянной ссылке.",
      listFailed: "Не удалось загрузить список. Обновите страницу.",
      currentEdition: (label: string) => `Действующая редакция от ${label} →`,
      olderEditions: "Прежние редакции:",
      privacyCardKind: "Конфиденциальность · для всех",
      privacyCardLead: "Политика оператора в отношении обработки персональных данных: кто, какие данные и на каком основании обрабатывает, права читателей и авторов.",
      termsHref: "/terms?lang=ru",
      termsKind: "Условия · для всех",
      termsTitle: "Условия использования",
      termsLead: "Общие правила сервиса. Для автора с договором условия договора-оферты применяются в той части, которую он регулирует.",
      open: "Открыть →",
    },
  }
);

/** In English: a short line that the documents are Russian and an English version is coming; nothing in Russian. */
function RussianNote() {
  const t = useMessages(words);
  return t.russianNote ? (
    <p className="aterm-old aterm-lang" role="note">
      {t.russianNote}
    </p>
  ) : null;
}

type Section = { id: string; title: string; blocks: LegalBlock[] };

function sectionId(title: string, index: number) {
  const app = /^Приложение\s*№\s*(\d+)/.exec(title);
  if (app) return `app-${app[1]}`;
  const num = /^(\d+)\./.exec(title);
  if (num) return `s-${num[1]}`;
  return index === 0 ? "intro" : `part-${index}`;
}

/** The stored text as sections: everything before the first `##` is the opening section. */
function toSections(blocks: LegalBlock[], kind: DocumentKind) {
  const title = blocks.find((block) => block.kind === "title");
  const subtitle = blocks.find((block) => block.kind === "subtitle");
  const sections: Section[] = [];
  let current: Section = { id: "intro", title: kind === "author_offer" || kind === "author_partner_offer" ? "Об оферте" : "О согласии", blocks: [] };
  for (const block of blocks) {
    if (block.kind === "title" || block.kind === "subtitle") continue;
    if (block.kind === "h2") {
      if (current.blocks.length) sections.push(current);
      current = { id: sectionId(block.text, sections.length + 1), title: block.text, blocks: [] };
      continue;
    }
    current.blocks.push(block);
  }
  if (current.blocks.length) sections.push(current);
  return { title: title?.kind === "title" ? title.text : "", subtitle: subtitle?.kind === "subtitle" ? subtitle.text : "", sections };
}

function Text({ parts }: { parts: Inline }) {
  return <>{parts.map((part, index) => (part.bold ? <strong key={index}>{part.text}</strong> : <Fragment key={index}>{part.text}</Fragment>))}</>;
}

/** «4.2.1. текст» keeps its number apart, so the clauses read as a list. */
function Paragraph({ parts }: { parts: Inline }) {
  const first = parts[0];
  const match = first && !first.bold ? /^(\d+(?:\.\d+)*\.)\s+([\s\S]*)$/.exec(first.text) : null;
  if (!match) {
    // «1. **Тарифы.** …» in the appendices: the number is plain, the rest may start bold.
    return <p><Text parts={parts} /></p>;
  }
  const rest: Inline = [{ text: match[2], bold: false }, ...parts.slice(1)].filter((part) => part.text);
  const depth = match[1].replace(/\.$/, "").split(".").length - 2;
  return (
    <p className={`aterm-clause aterm-clause--${Math.min(depth, 2)}`}>
      <span className="aterm-num">{match[1]}</span> <Text parts={rest} />
    </p>
  );
}

function Blocks({ blocks }: { blocks: LegalBlock[] }) {
  const t = useMessages(words);
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.kind) {
          case "h3": return <h3 key={index}>{block.text}</h3>;
          case "p": return <Paragraph key={index} parts={block.inline} />;
          case "ul": return <ul key={index}>{block.items.map((item, n) => <li key={n}><Text parts={item} /></li>)}</ul>;
          case "table": return (
            <div key={index} className="aterm-table" role="region" aria-label={t.table} tabIndex={0}>
              <table>
                <thead><tr>{block.head.map((cell, n) => <th key={n} scope="col"><Text parts={cell} /></th>)}</tr></thead>
                <tbody>{block.rows.map((row, r) => <tr key={r}>{row.map((cell, n) => <td key={n} data-label={block.head[n]?.map((part) => part.text).join("") ?? ""}><Text parts={cell} /></td>)}</tr>)}</tbody>
              </table>
            </div>
          );
          default: return null;
        }
      })}
    </>
  );
}

type Active = DocumentKind | "privacy" | "index";

/** The policy is not a stored edition: it lives in `app/privacy/privacy-ru.tsx` and is served at /privacy too. */
const privacySlug = "privacy";

function Frame({ active, children }: { active: Active; children: ReactNode }) {
  const t = useMessages(words);
  // On a phone the four tabs scroll sideways: bring the open one into view.
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = tabs.current;
    const current = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !current || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollLeft = current.offsetLeft - nav.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2;
  }, [active]);
  return (
    <main className="legal-page legal-v45 aterm">
      <div className="legal-shell">
        <header className="legal-topbar">
          <a className="legal-back" href="/author"><ReaderBackIcon /><span>{t.forAuthors}</span></a>
          <a className="legal-mark" href="/" aria-label="boks"><BoksLogo seasonal={false} /><span className="legal-mark__star" aria-hidden="true">*</span></a>
          <a className="aterm-all" href="/author/terms" aria-current={active === "index" ? "page" : undefined}>{t.allDocuments}</a>
        </header>
        <nav ref={tabs} className="legal-tabs aterm-tabs" aria-label={t.tabsLabel}>
          {legalKinds.map((kind) => (
            <a key={kind} href={legalHref(kind)} aria-current={kind === active ? "page" : undefined}>{t.short[kind]}</a>
          ))}
          <a href={`/author/terms/${privacySlug}`} aria-current={active === "privacy" ? "page" : undefined}>{t.privacyTab}</a>
        </nav>
        {children}
      </div>
    </main>
  );
}

/** The section titles of a document: its own words, so Russian whatever the interface. */
function Contents({ sections }: { sections: { id: string; title: string }[] }) {
  return (
    <ol lang="ru">
      {sections.map((section) => (
        <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>
      ))}
    </ol>
  );
}

/** `/author/terms/<doc>[/<version>]`: one of the stored documents, or the policy. */
export function AuthorTermsPage({ slug, version = null }: { slug: string; version?: string | null }) {
  if (slug === privacySlug && !version) return <AuthorPrivacyPage />;
  return <AuthorDocumentPage slug={slug} version={version} />;
}

function AuthorPrivacyPage() {
  const t = useMessages(words);
  const language = useUiLanguage();
  // The summary above the text comes from the policy's own edition in the interface language (/privacy carries both); the full text below is the Russian one.
  const summary = language === "ru" ? privacyRu : privacyEn;
  useEffect(() => {
    document.title = t.privacyTitle(summary.title);
  }, [t, summary.title]);
  const { title, sections } = privacyRu;
  const { effective, intro, highlights: points } = summary;
  return (
    <Frame active="privacy">
      <div className="legal-hero aterm-hero">
        <p className="legal-effective">{effective}</p>
        <h1>{summary.title}</h1>
        <p className="legal-intro">{intro}</p>
      </div>
      <RussianNote />

      <section className="legal-highlights" aria-labelledby="aterm-highlights">
        <h2 id="aterm-highlights">{t.summary}</h2>
        <ul>
          {points.map((item) => (
            <li key={item.title}><h3>{item.title}</h3><p>{item.body}</p></li>
          ))}
        </ul>
        <p className="aterm-note">{t.privacySummaryNote}</p>
      </section>

      <div className="legal-body">
        <nav className="legal-contents legal-contents--wide" aria-label={t.contents}>
          <p>{t.contents}</p>
          <Contents sections={sections} />
        </nav>
        <details className="legal-contents legal-contents--narrow">
          <summary>{t.contents}</summary>
          <nav aria-label={t.contents}><Contents sections={sections} /></nav>
        </details>

        <article className="legal-document aterm-document">
          <header className="aterm-doc-title">
            <p className="aterm-doc-kicker">{t.privacyKicker}</p>
            <p className="aterm-doc-name" lang="ru">{title}</p>
            <p className="aterm-doc-sub">{t.privacySub.before}<a href={t.privacySub.href}>tryboks.com/privacy</a>{t.privacySub.after}</p>
          </header>
          {sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} lang="ru">
              <h2 id={`${section.id}-title`}>{section.title}</h2>
              {section.body}
            </section>
          ))}
          <footer className="legal-support aterm-footer">
            <p><strong>{t.questions}</strong>{t.writeTo}<a href={supportMailto}>{supportEmail}</a>.</p>
            <p className="aterm-actions">
              <button type="button" onClick={() => window.print()}>{t.print}</button>
            </p>
          </footer>
        </article>
      </div>
    </Frame>
  );
}

function AuthorDocumentPage({ slug, version }: { slug: string; version: string | null }) {
  const t = useMessages(words);
  const headings = useMessages(documentHeadings);
  const language = useUiLanguage();
  // The tab's title, read by the load below without reloading the document when the language changes.
  const titleWords = useRef({ t, headings, language });
  useEffect(() => {
    titleWords.current = { t, headings, language };
  }, [t, headings, language]);
  const kind = legalKindFromSlug(slug);
  const [doc, setDoc] = useState<LegalDocument | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "failed">(kind ? "loading" : "missing");

  useEffect(() => {
    if (!kind) return;
    // `?v=` from links made before editions had their own addresses.
    const asked = version ?? new URLSearchParams(window.location.search).get("v");
    let live = true;
    loadLegalDocument(kind, asked)
      .then((answer) => {
        if (!live) return;
        setDoc(answer);
        setState(answer ? "ready" : "missing");
        if (answer) {
          const { t: said, headings: names, language: lang } = titleWords.current;
          document.title = said.documentTitle(names[kind], legalVersionLabel(answer.version, lang));
        }
      })
      .catch(() => live && setState("failed"));
    return () => {
      live = false;
    };
  }, [kind, version]);

  const parsed = useMemo(() => (doc && kind ? toSections(parseLegalMarkdown(doc.body), kind) : null), [doc, kind]);

  if (!kind || state === "missing" || state === "failed") {
    return (
      <Frame active="index">
        <div className="legal-hero aterm-hero">
          <h1>{state === "failed" ? t.loadFailed : t.noDocument}</h1>
          <p className="legal-intro">{state === "failed" ? t.loadFailedHint : t.noDocumentHint} <a href="/author/terms">{t.allForAuthors}</a></p>
        </div>
      </Frame>
    );
  }

  const points = offerBeforePageStays(kind, doc?.version ?? version) ? t.highlightsBeforePageStays[kind] : t.highlights[kind];

  return (
    <Frame active={kind}>
      <div className="legal-hero aterm-hero">
        <p className="legal-effective">
          {doc ? <>{t.editionOf(legalVersionLabel(doc.version, language))}{doc.current ? <><br />{t.inForce}</> : <><br />{t.previousEdition}</>}</> : t.loading}
        </p>
        <h1>{headings[kind]}</h1>
        <p className="legal-intro">{t.lead[kind]}</p>
      </div>
      <RussianNote />

      {doc && !doc.current && (
        <p className="aterm-old" role="note">
          {t.oldEdition}
          <a href={legalHref(kind)}>{t.openCurrent}</a>
        </p>
      )}

      <section className="legal-highlights" aria-labelledby="aterm-highlights">
        <h2 id="aterm-highlights">{t.summary}</h2>
        <ul>
          {points.map((item) => (
            <li key={item.title}><h3>{item.title}</h3><p>{item.body}</p></li>
          ))}
        </ul>
        <p className="aterm-note">{t.summaryNote}</p>
      </section>

      {!parsed ? (
        <p className="aterm-loading" role="status">{t.loadingDocument}</p>
      ) : (
        <div className="legal-body">
          <nav className="legal-contents legal-contents--wide" aria-label={t.contents}>
            <p>{t.contents}</p>
            <Contents sections={parsed.sections} />
          </nav>
          <details className="legal-contents legal-contents--narrow">
            <summary>{t.contents}</summary>
            <nav aria-label={t.contents}><Contents sections={parsed.sections} /></nav>
          </details>

          <article className="legal-document aterm-document">
            <header className="aterm-doc-title">
              <p className="aterm-doc-kicker">{t.fullText}</p>
              <p className="aterm-doc-name" lang="ru">{parsed.title}</p>
              {parsed.subtitle && <p className="aterm-doc-sub" lang="ru">{parsed.subtitle}</p>}
            </header>
            {parsed.sections.map((section) => (
              <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} lang="ru">
                <h2 id={`${section.id}-title`}>{section.title}</h2>
                <Blocks blocks={section.blocks} />
              </section>
            ))}
            <footer className="legal-support aterm-footer">
              <p><strong>{t.questions}</strong>{t.writeTo}<a href={supportMailto}>{supportEmail}</a>.</p>
              <p className="aterm-actions">
                <button type="button" onClick={() => window.print()}>{t.print}</button>
                {doc && <a href={legalHref(kind, doc.version)}>{t.permalink}</a>}
              </p>
              {doc && (
                <p className="aterm-meta">
                  {t.checksum(doc.version)}<span>{doc.sha256}</span>
                  {doc.versions.length > 1 && (
                    <>
                      <br />{t.allEditions}{" "}
                      {doc.versions.map((entry, n) => (
                        <Fragment key={entry.version}>{n > 0 && ", "}<a href={legalHref(kind, entry.version)}>{legalVersionLabel(entry.version, language)}</a></Fragment>
                      ))}
                    </>
                  )}
                </p>
              )}
            </footer>
          </article>
        </div>
      )}
    </Frame>
  );
}

/** `/author/terms`: the three stored documents with every edition, then the policy and the Terms that apply to everyone. */
export function AuthorTermsIndex() {
  const t = useMessages(words);
  const headings = useMessages(documentHeadings);
  const language = useUiLanguage();
  const [rows, setRows] = useState<LegalDocumentEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    loadLegalDocuments().then((value) => live && setRows(value), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);
  return (
    <Frame active="index">
      <div className="legal-hero aterm-hero">
        <h1>{t.indexTitle}</h1>
        <p className="legal-intro">{t.indexIntro}</p>
      </div>
      <RussianNote />
      {failed && <p className="aterm-loading" role="alert">{t.listFailed}</p>}
      {!rows && !failed && <p className="aterm-loading" role="status">{t.loading}</p>}
      <ul className="aterm-cards">
        {rows?.map((row) => (
          <li key={row.kind}>
            <a className="aterm-card" href={legalHref(row.kind)}>
              <span className="aterm-card__kind">{t.short[row.kind]}</span>
              <strong>{headings[row.kind]}</strong>
              <span className="aterm-card__lead">{t.lead[row.kind]}</span>
              <span className="aterm-card__version">{t.currentEdition(legalVersionLabel(row.version, language))}</span>
            </a>
            {row.versions.length > 1 && (
              <p className="aterm-card__older">
                {t.olderEditions}{" "}
                {row.versions.filter((entry) => entry.version !== row.version).map((entry, n) => (
                  <Fragment key={entry.version}>{n > 0 && ", "}<a href={legalHref(row.kind, entry.version)}>{legalVersionLabel(entry.version, language)}</a></Fragment>
                ))}
              </p>
            )}
          </li>
        ))}
        <li>
          <a className="aterm-card aterm-card--quiet" href={`/author/terms/${privacySlug}`}>
            <span className="aterm-card__kind">{t.privacyCardKind}</span>
            <strong>{(language === "ru" ? privacyRu : privacyEn).title}</strong>
            <span className="aterm-card__lead">{t.privacyCardLead}</span>
            <span className="aterm-card__version">{(language === "ru" ? privacyRu : privacyEn).effective} →</span>
          </a>
        </li>
        <li>
          <a className="aterm-card aterm-card--quiet" href={t.termsHref}>
            <span className="aterm-card__kind">{t.termsKind}</span>
            <strong>{t.termsTitle}</strong>
            <span className="aterm-card__lead">{t.termsLead}</span>
            <span className="aterm-card__version">{t.open}</span>
          </a>
        </li>
      </ul>
    </Frame>
  );
}
