/**
 * The team's letters to everyone who keeps them on: the weekly digest (new on
 * boks, what to read) and platform news, now and then. The same frame as
 * the daily letter; the content is written by the team, not gathered.
 */
import type { UiLanguage } from "@/lib/i18n/ui-language";
import {
  buttonHtml,
  escapeHtml,
  eyebrowHtml,
  headingHtml,
  letterColors,
  letterFonts,
  letterHtml,
  letterText,
  ruleHtml,
  type LetterFooter,
} from "./email-layout";

export type NewsletterKind = "weekly" | "platform_news";

export type NewsletterItem = {
  title: string;
  /** One or two sentences. Plain text; blank lines start new paragraphs. */
  text: string;
  /** A picture over the item: absolute URL, 1200x630 or a cover. Optional: the letter must read without it. */
  image?: string;
  /** An author or a Series line under the title. */
  byline?: string;
  link?: { label: string; href: string };
};

export type Newsletter = {
  kind: NewsletterKind;
  subject: string;
  /** Over the heading: «Сводка boks · 1–7 декабря». */
  eyebrow: string;
  heading: string;
  /** The opening words, before the items. */
  intro: string;
  items: NewsletterItem[];
  /** Closing words, signed by the team. */
  outro?: string;
  /** The language it is written in; Russian when not given. Sent only to people whose interface is in it. */
  language?: UiLanguage;
};

function paragraphs(text: string, style: string) {
  return text.split(/\n\s*\n/).map((part) => `<p style="${style}">${escapeHtml(part.trim()).replace(/\n/g, "<br>")}</p>`).join("");
}

const bodyText = `margin:0 0 14px;font-family:${letterFonts.serif};font-size:17px;line-height:26px;color:${letterColors.ink}`;

function itemHtml(item: NewsletterItem) {
  const image = item.image
    ? `<a href="${escapeHtml(item.link?.href ?? item.image)}" style="text-decoration:none"><img src="${escapeHtml(item.image)}" width="504" alt="" style="display:block;width:100%;max-width:504px;height:auto;border:0;border-radius:12px;margin:0 0 16px;background:${letterColors.quote}"></a>`
    : "";
  const byline = item.byline ? `<p style="margin:0 0 8px;font-family:${letterFonts.sans};font-size:13px;line-height:18px;color:${letterColors.muted}">${escapeHtml(item.byline)}</p>` : "";
  return `<div>${image}
<h2 style="margin:0 0 4px;font-family:${letterFonts.serif};font-size:22px;line-height:28px;font-weight:normal;color:${letterColors.ink}">${escapeHtml(item.title)}</h2>
${byline}${paragraphs(item.text, bodyText)}
${item.link ? buttonHtml(item.link.label, item.link.href) : ""}
</div>`;
}

const newsletterFooter = {
  ru: {
    weekly: { reason: "Сводка boks приходит раз в неделю.", stop: "Не присылать сводку" },
    platform_news: { reason: "Новости платформы приходят изредка, когда меняется что-то важное.", stop: "Не присылать новости" },
  },
  en: {
    weekly: { reason: "The boks summary comes once a week.", stop: "Stop the weekly summary" },
    platform_news: { reason: "Platform news comes rarely, when something important changes.", stop: "Stop platform news" },
  },
} satisfies Record<UiLanguage, Record<NewsletterKind, { reason: string; stop: string }>>;

export function renderNewsletterEmail(letter: Newsletter, footer: { settingsUrl: string; unsubscribeUrl: string }) {
  const full: LetterFooter = {
    reason: newsletterFooter[letter.language ?? "ru"][letter.kind].reason,
    settingsUrl: footer.settingsUrl,
    unsubscribeUrl: footer.unsubscribeUrl,
    unsubscribeLabel: newsletterFooter[letter.language ?? "ru"][letter.kind].stop,
    language: letter.language ?? "ru",
  };
  const outro = letter.outro ? `${ruleHtml()}${paragraphs(letter.outro, `margin:0 0 10px;font-family:${letterFonts.serif};font-size:16px;line-height:24px;font-style:italic;color:${letterColors.muted}`)}` : "";
  const body = `${eyebrowHtml(letter.eyebrow)}${headingHtml(letter.heading)}${paragraphs(letter.intro, bodyText)}${ruleHtml()}${letter.items.map(itemHtml).join(ruleHtml())}${outro}`;
  const text: string[] = [letter.eyebrow, "", letter.heading, "", letter.intro, ""];
  for (const item of letter.items) {
    text.push(item.title.toUpperCase());
    if (item.byline) text.push(item.byline);
    text.push(item.text);
    if (item.link) text.push(`${item.link.label}: ${item.link.href}`);
    text.push("");
  }
  if (letter.outro) text.push(letter.outro);
  return {
    subject: letter.subject,
    html: letterHtml({ title: letter.subject, preheader: letter.intro.split("\n")[0].slice(0, 110), body, footer: full }),
    text: letterText(text, full),
  };
}
