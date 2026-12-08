/** The small page behind a letter's unsubscribe link, in the language of the browser that opened it. */
import type { UiLanguage } from "@/lib/i18n/ui-language";
import { escapeHtml, letterColors, letterFonts } from "./email-layout";
import { notificationSettingsPath, type LetterPart } from "./links";

export type UnsubscribePart = LetterPart;
export const unsubscribeParts: UnsubscribePart[] = ["author", "reader", "weekly", "platform_news", "all"];

export const partNames: Record<UnsubscribePart, string> = {
  author: "ежедневные письма о ваших боках",
  reader: "ежедневные письма о ваших комментариях",
  weekly: "еженедельную сводку",
  platform_news: "новости платформы",
  all: "все письма boks",
};

const partNamesEn: Record<UnsubscribePart, string> = {
  author: "daily letters about your boks",
  reader: "daily letters about your comments",
  weekly: "the weekly summary",
  platform_news: "platform news",
  all: "any letters from boks",
};

const words = {
  ru: {
    settings: (link: string) => `Выбрать, какие письма приходят, можно в ${link}.`,
    settingsLink: "настройках уведомлений",
    askTitle: "Отписаться?",
    ask: (part: string) => `Больше не присылать ${part}?`,
    button: "Отписаться",
    doneTitle: "Готово",
    done: (part: string) => `Больше не пришлём ${part}. Передумаете, включите снова в настройках.`,
    invalidTitle: "Ссылка не работает",
    invalid: "Возможно, она устарела. Письма можно выключить в настройках.",
    failedTitle: "Не получилось",
    failed: "Попробуйте ещё раз через минуту или напишите нам: support@tryboks.com.",
    parts: partNames,
  },
  en: {
    settings: (link: string) => `You can choose which letters come in ${link}.`,
    settingsLink: "notification settings",
    askTitle: "Unsubscribe?",
    ask: (part: string) => `Stop sending ${part}?`,
    button: "Unsubscribe",
    doneTitle: "Done",
    done: (part: string) => `We will not send ${part} any more. If you change your mind, turn them back on in settings.`,
    invalidTitle: "This link does not work",
    invalid: "It may be out of date. You can turn letters off in settings.",
    failedTitle: "Something went wrong",
    failed: "Please try again in a minute, or write to us: support@tryboks.com.",
    parts: partNamesEn,
  },
} satisfies Record<UiLanguage, unknown>;

type State = { state: "ask"; part: UnsubscribePart; action: string } | { state: "done"; part: UnsubscribePart } | { state: "invalid" } | { state: "failed" };

export function unsubscribePage(page: State, language: UiLanguage = "ru") {
  const w = words[language];
  const button = `display:inline-block;padding:12px 24px;border:0;border-radius:24px;background:${letterColors.ink};color:#FFFDF8;font:600 15px ${letterFonts.sans};cursor:pointer;text-decoration:none`;
  const settings = `<p style="margin-top:22px;font:14px/20px ${letterFonts.sans};color:${letterColors.muted}">${w.settings(`<a href="${notificationSettingsPath}" style="color:${letterColors.ink}">${w.settingsLink}</a>`)}</p>`;
  let title: string;
  let body: string;
  if (page.state === "ask") {
    title = w.askTitle;
    body = `<p>${escapeHtml(w.ask(w.parts[page.part]))}</p><form method="post" action="${page.action}"><button type="submit" style="${button}">${w.button}</button></form>${settings}`;
  } else if (page.state === "done") {
    title = w.doneTitle;
    body = `<p>${escapeHtml(w.done(w.parts[page.part]))}</p>${settings}`;
  } else if (page.state === "invalid") {
    title = w.invalidTitle;
    body = `<p>${w.invalid}</p>${settings}`;
  } else {
    title = w.failedTitle;
    body = `<p>${w.failed}</p>`;
  }
  return `<!DOCTYPE html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)} · boks</title></head>
<body style="margin:0;background:${letterColors.paper};color:${letterColors.ink};font:18px/27px ${letterFonts.serif}">
<main style="max-width:480px;margin:12vh auto;padding:32px 28px;background:${letterColors.card};border-radius:18px">
<p style="margin:0 0 18px"><span style="display:inline-block;padding:4px 16px 4px 20px;border-radius:0 18px 18px 0;background:${letterColors.band};font-weight:bold">boks</span></p>
<h1 style="font-weight:normal;font-size:28px;line-height:34px;margin:0 0 14px">${escapeHtml(title)}</h1>${body}
</main></body></html>`;
}
