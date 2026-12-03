/** The small page behind a letter's «Отписаться» link. Russian, like the letters. */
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

type State = { state: "ask"; part: UnsubscribePart; action: string } | { state: "done"; part: UnsubscribePart } | { state: "invalid" } | { state: "failed" };

export function unsubscribePage(page: State) {
  const button = `display:inline-block;padding:12px 24px;border:0;border-radius:24px;background:${letterColors.ink};color:#FFFDF8;font:600 15px ${letterFonts.sans};cursor:pointer;text-decoration:none`;
  const settings = `<p style="margin-top:22px;font:14px/20px ${letterFonts.sans};color:${letterColors.muted}">Выбрать, какие письма приходят, можно в <a href="${notificationSettingsPath}" style="color:${letterColors.ink}">настройках уведомлений</a>.</p>`;
  let title: string;
  let body: string;
  if (page.state === "ask") {
    title = "Отписаться?";
    body = `<p>Больше не присылать ${escapeHtml(partNames[page.part])}?</p><form method="post" action="${page.action}"><button type="submit" style="${button}">Отписаться</button></form>${settings}`;
  } else if (page.state === "done") {
    title = "Готово";
    body = `<p>Больше не пришлём ${escapeHtml(partNames[page.part])}. Передумаете, включите снова в настройках.</p>${settings}`;
  } else if (page.state === "invalid") {
    title = "Ссылка не работает";
    body = `<p>Возможно, она устарела. Письма можно выключить в настройках.</p>${settings}`;
  } else {
    title = "Не получилось";
    body = `<p>Попробуйте ещё раз через минуту или напишите нам: support@tryboks.com.</p>`;
  }
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)} · boks</title></head>
<body style="margin:0;background:${letterColors.paper};color:${letterColors.ink};font:18px/27px ${letterFonts.serif}">
<main style="max-width:480px;margin:12vh auto;padding:32px 28px;background:${letterColors.card};border-radius:18px">
<p style="margin:0 0 18px"><span style="display:inline-block;padding:4px 16px 4px 20px;border-radius:0 18px 18px 0;background:${letterColors.band};font-weight:bold">boks</span></p>
<h1 style="font-weight:normal;font-size:28px;line-height:34px;margin:0 0 14px">${escapeHtml(title)}</h1>${body}
</main></body></html>`;
}
