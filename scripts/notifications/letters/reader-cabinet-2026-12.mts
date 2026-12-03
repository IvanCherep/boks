/**
 * Platform news, December 2026: the reader's cabinet, gift avatars, daily
 * letters. Pictures in the link-only store (/m/2026-12-cabinet-*.jpg; the comments picture replaced «letter» on 2026-12-03), drawn
 * from the live interface with a showcase profile (Anna Sokolova is not a real
 * account; the authors and boks are real and published).
 *
 *   npx tsx scripts/notifications/letters/reader-cabinet-2026-12.mts <out.html> [--send <address>]
 */
import { writeFileSync } from "node:fs";
import { renderShowcaseEmail, type ShowcaseLetter } from "@/lib/boks/notifications/showcase-email";
import { notificationLinks } from "@/lib/boks/notifications/links";
import { sendLetter } from "@/lib/boks/notifications/resend";

const site = "https://tryboks.com";
const picture = (name: string) => `${site}/m/2026-12-cabinet-${name}.jpg`;
const track = (path: string) => `${site}${path}${path.includes("?") ? "&" : "?"}utm_source=email&utm_medium=platform_news&utm_campaign=reader-cabinet`;

export function readerCabinetLetter(token: string) {
  const links = notificationLinks(site, token);
  const letter: ShowcaseLetter = {
    subject: "Ваш кабинет читателя готов. Внутри подарки",
    preheader: "Своя страница, аватарки, которые не купить, и письма, когда вам отвечает автор.",
    blocks: [
      { kind: "image", src: picture("hero"), alt: "Кабинет читателя boks", href: track("/?cabinet=me") },
      { kind: "space", height: 36 },
      { kind: "heading", size: "hero", text: "Теперь у каждого читателя есть свой кабинет" },
      { kind: "text", text: "Привет! Мы долго его готовили и очень хотим, чтобы вы заглянули.\n\nВ кабинете вся ваша жизнь в boks на одной красивой странице: имя и город, литературные интересы, авторы, которых вы читаете, и боки, которые вам понравились. У кабинета есть своя ссылка, его не стыдно показать друзьям." },
      { kind: "button", label: "Открыть мой кабинет", href: track("/?cabinet=me") },
      { kind: "space", height: 44 },
      { kind: "image", src: picture("gifts"), alt: "Подарки за задания: аватарки «Книжный гурман» и «Звёздочка»", href: track("/?cabinet=me") },
      { kind: "space", height: 36 },
      { kind: "eyebrow", text: "Подарки за задания" },
      { kind: "heading", text: "Аватарки, которых нет ни у кого" },
      { kind: "text", text: "За лайки и комментарии теперь дарят подарки. Подпишитесь на 5 авторов, поставьте 5 лайков и оставьте 5 комментариев, и в кабинете вас будет ждать «Книжный гурман».\n\nПриведите по своей ссылке пятерых друзей, и «Звёздочка» ваша. За 30 и 100 друзей мы дарим фоны для страницы: «Книжную лавку под дождём» и «Закат над крышами». Их не купить, только заслужить." },
      { kind: "space", height: 44 },
      { kind: "image", src: picture("cabinet"), alt: "Кабинет читателя и страница автора", href: track("/") },
      { kind: "space", height: 36 },
      { kind: "eyebrow", text: "Авторы рядом" },
      { kind: "heading", text: "Кого вы читаете и что полюбили" },
      { kind: "text", text: "В кабинете видно, на кого вы подписаны и какие боки отметили сердцем. А у каждого автора своя страница: портрет, все его стихи и рассказы и кнопка «Подписаться». Подпишитесь, и новое от любимых авторов будет чаще попадаться вам в ленте." },
      { kind: "space", height: 44 },
      { kind: "image", src: picture("comments"), alt: "Комментарий читателя и ответ автора в boks", href: track("/") },
      { kind: "space", height: 36 },
      { kind: "eyebrow", text: "Главное: пишите авторам" },
      { kind: "heading", text: "Ваш комментарий автор обязательно увидит" },
      { kind: "text", text: "Оставляйте комментарии под боками. Пишите автору, что зацепило, какая строка запомнилась, задавайте вопросы: почему так, о чём это, как появилось.\n\nМы позаботимся, чтобы автор увидел каждое ваше слово. Раз в сутки он получает письмо со всеми новыми комментариями к своим бокам, ничего не потеряется. Авторы читают их и отвечают на вопросы." },
      { kind: "callout", text: "Автор ответил? Мы напишем вам. Раз в сутки приходит короткое письмо: кто вам ответил и кому понравился ваш комментарий. Ответ автора отмечаем отдельно." },
      { kind: "space", height: 20 },
      { kind: "text", text: "Комментируйте, ставьте лайки, делитесь боками с друзьями. Для автора это лучшее спасибо, а для вас шанс на настоящий разговор с ним." },
      { kind: "space", height: 40 },
      { kind: "eyebrow", text: "Скоро" },
      { kind: "heading", text: "Новости boks" },
      { kind: "text", text: "Скоро запустим рассылку с новостями платформы и подборками того, что почитать. Какие письма получать, вы выбираете сами: в настройках, в разделе «Уведомления»." },
      { kind: "button", label: "Настроить уведомления", href: links.settingsUrl },
      { kind: "space", height: 36 },
      { kind: "signoff", text: "Хорошего дня и приятного чтения!\nКоманда boks" },
    ],
  };
  return {
    ...renderShowcaseEmail(letter, {
      reason: "Это письмо с новостями boks: они приходят изредка, когда меняется что-то важное.",
      settingsUrl: links.settingsUrl,
      unsubscribeUrl: links.unsubscribeUrl("platform_news"),
      unsubscribeLabel: "Не присылать новости",
    }),
    unsubscribeUrl: links.unsubscribeUrl("platform_news"),
  };
}

if (process.argv[1]?.includes("reader-cabinet-2026-12")) {
  const [out] = process.argv.slice(2);
  const sendTo = process.argv.includes("--send") ? process.argv[process.argv.indexOf("--send") + 1] : null;
  const letter = readerCabinetLetter(process.env.LETTER_TOKEN ?? "00000000-0000-4000-8000-000000000000");
  if (out && out !== "-") writeFileSync(out, letter.html);
  console.log(letter.subject);
  if (sendTo) {
    const key = process.env.RESEND_API_KEY;
    if (!key) throw new Error("RESEND_API_KEY is not set");
    console.log("sent", await sendLetter(key, { to: sendTo, subject: `[тест] ${letter.subject}`, html: letter.html, text: letter.text, unsubscribeUrl: letter.unsubscribeUrl }));
  }
}
