import type { Metadata } from "next";
import type { DocumentKind } from "@/lib/boks/author/agreement";
import { defineMessages } from "@/lib/i18n/messages";
import type { UiLanguage } from "@/lib/i18n/ui-language";

/**
 * The names of the documents for authors, for their pages and their tab
 * titles. The documents themselves are Russian in every language; in English
 * their names are translated so the frame reads in one language.
 */
export const documentHeadings = defineMessages<Record<DocumentKind, string>>(
  {
    author_partner_offer: "Partnership offer agreement",
    author_offer: "Offer agreement for authors",
    author_pd_processing: "Consent to the processing of personal data",
    author_pd_distribution: "Consent to the distribution of personal data",
  },
  {
    ru: {
      author_partner_offer: "Договор-оферта о сотрудничестве",
      author_offer: "Договор-оферта для авторов",
      author_pd_processing: "Согласие на обработку персональных данных",
      author_pd_distribution: "Согласие на распространение персональных данных",
    },
  }
);

const words = defineMessages(
  {
    index: "Documents for authors · Boks",
    indexDescription: "The offer agreement for Boks authors and the consents to the processing and distribution of personal data.",
    privacy: "Privacy policy · Boks",
    edition: (name: string, version: string) => `${name}, edition of ${version} · Boks`,
    document: "Document for authors",
  },
  {
    ru: {
      index: "Документы для авторов · Boks",
      indexDescription: "Договор-оферта для авторов Boks и согласия на обработку и распространение персональных данных.",
      privacy: "Политика конфиденциальности · Boks",
      edition: (name: string, version: string) => `${name}, редакция ${version} · Boks`,
      document: "Документ для авторов",
    },
  }
);

const kinds: Record<string, DocumentKind> = {
  offer: "author_offer",
  processing: "author_pd_processing",
  distribution: "author_pd_distribution",
  partner: "author_partner_offer",
};

/** `/author/terms`. */
export function termsIndexMetadata(language: UiLanguage): Metadata {
  return { title: words[language].index, description: words[language].indexDescription };
}

/** `/author/terms/<doc>`: the edition in force, or the policy of /privacy in this frame. */
export function termsDocumentMetadata(doc: string, language: UiLanguage): Metadata {
  const kind = kinds[doc];
  const title = doc === "privacy" ? words[language].privacy : kind ? `${documentHeadings[language][kind]} · Boks` : words[language].index;
  // The policy is the one of /privacy, shown in the authors' frame.
  if (doc === "privacy") return { title, alternates: { canonical: "/privacy" } };
  // «Сотрудничество» is opened by link only: not in the list, not in search.
  return doc === "partner" ? { title, robots: { index: false, follow: false } } : { title };
}

/** `/author/terms/<doc>/<version>`: one edition, for good. */
export function termsEditionMetadata(doc: string, version: string, language: UiLanguage): Metadata {
  const kind = kinds[doc];
  const title = words[language].edition(kind ? documentHeadings[language][kind] : words[language].document, version);
  // «Сотрудничество» is opened by link only: not in search.
  return doc === "partner" ? { title, robots: { index: false, follow: false } } : { title };
}

/**
 * Whether an edition of an offer is older than 2026-12-19, when the author's page began to stay after the
 * year and the editors got the right to hide it: the short summary above an old edition must say what that
 * edition says, since it is the one an earlier contract names.
 */
export function offerBeforePageStays(kind: string, version: string | null | undefined): kind is "author_offer" | "author_partner_offer" {
  return (kind === "author_offer" || kind === "author_partner_offer") && Boolean(version) && String(version).slice(0, 10) < "2026-12-19";
}
