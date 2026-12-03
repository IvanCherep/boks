/**
 * Every kind of boks letter, filled with made-up activity, to look at before a
 * format changes.
 *
 *   npx tsx scripts/notifications/samples.mts <out-dir>
 *       writes one .html and one .txt per letter
 *   npx tsx scripts/notifications/samples.mts <out-dir> --send <address>
 *       also sends each through Resend (RESEND_API_KEY from the environment),
 *       subjects marked [образец]
 *
 * Handles and comments are invented; titles are public-domain classics.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderDigestEmail, type Digest, type Person } from "@/lib/boks/notifications/digest-email";
import { notificationLinks, type LetterPart } from "@/lib/boks/notifications/links";
import { renderNewsletterEmail, type Newsletter } from "@/lib/boks/notifications/newsletter-email";
import { sendLetter } from "@/lib/boks/notifications/resend";

const site = "https://tryboks.com";
const links = { ...notificationLinks(site, "00000000-0000-4000-8000-000000000000"), day: new Date("2026-12-03T12:00:00Z") };
const footer = (kind: LetterPart) => ({ settingsUrl: links.settingsUrl, unsubscribeUrl: links.unsubscribeUrl(kind) });
// Readers who filled in their profile are named; the rest go by @handle.
const p = (handle: string, name: string | null = null): Person => ({ handle, name });
const marina = p("marina_k", "Марина Ковалёва");
const lev = p("lev_reads");
const sasha = p("sasha_v", "Саша Воронина");
const nina = p("nina_1990");
const anya = p("anya_p", "Аня Петрова");
const dmitry = p("dmitry");
const blok = p("blok", "Александр Блок");

const neznakomka = { bokId: "00000000-0000-4000-8000-000000000001", slug: "neznakomka", title: "Незнакомка" };
const shagi = { bokId: "00000000-0000-4000-8000-000000000002", slug: "shagi-komandora", title: "Шаги командора" };
const nochUlica = { bokId: "00000000-0000-4000-8000-000000000003", slug: "noch-ulica-fonar", title: "Ночь, улица, фонарь, аптека" };
const toska = { bokId: "00000000-0000-4000-8000-000000000004", slug: "toska", title: "Тоска" };

const authorDigest: Digest = {
  author: [
    {
      ...neznakomka,
      likes: 14,
      likers: [marina, lev, sasha],
      comments: 4,
      latest: [
        { by: marina, body: "«И веют древними поверьями её упругие шелка» — перечитала три раза подряд. Голос в серии попадает в каждую паузу.", replyTo: null },
        { by: lev, body: "А мне кажется, что она там вообще не настоящая. Весь кабак как сон.", replyTo: null },
        { by: sasha, body: "Согласна, это видение. Особенно последняя строфа.", replyTo: lev },
        { by: nina, body: "Спасибо, что так коротко и целиком. Прочитала в метро между двумя станциями.", replyTo: null },
      ],
    },
    { ...nochUlica, likes: 6, likers: [anya, dmitry], comments: 0, latest: [] },
  ],
  replies: [],
  moreReplies: 0,
  commentLikes: [],
};

const readerDigest: Digest = {
  author: [],
  replies: [
    { ...neznakomka, yours: "«И веют древними поверьями её упругие шелка» — перечитала три раза подряд.", by: blok, body: "Спасибо, Марина. Эту строфу я и сам читаю медленнее остальных: в ней всё стихотворение.", fromAuthor: true },
    { ...toska, yours: "Самый грустный рассказ, который я знаю. И самый короткий из грустных.", by: lev, body: "А лошадь в конце? Я каждый раз жду, что он найдёт кого-то из людей.", fromAuthor: false },
  ],
  moreReplies: 1,
  commentLikes: [
    { ...shagi, yours: "Донна Анна спит, скрестив на сердце руки. Как будто кадр из фильма.", likes: 5, likers: [blok, nina, dmitry], authorLiked: true },
  ],
};

const likesOnlyDigest: Digest = {
  author: [],
  replies: [],
  moreReplies: 0,
  commentLikes: [
    { ...nochUlica, yours: "Двенадцать строк, а в них вся жизнь по кругу.", likes: 3, likers: [anya, sasha, marina], authorLiked: false },
  ],
};

const bothDigest: Digest = { ...authorDigest, replies: readerDigest.replies.slice(1), moreReplies: 0, commentLikes: readerDigest.commentLikes };

const news: Newsletter = {
  kind: "platform_news",
  subject: "Новости boks: поиск авторов, профиль читателя и серии до пяти минут",
  eyebrow: "Новости boks",
  heading: "Что изменилось в boks",
  intro: "Привет! Коротко о том, что появилось в boks.",
  items: [
    { title: "Профиль читателя", text: "У каждого читателя теперь своя страница: аватар, цитаты, которые вы сохранили, и авторы, на которых вы подписаны. Её можно показать друзьям.", link: { label: "Открыть свой профиль", href: `${site}/?you=1` } },
    { title: "Поиск авторов", text: "Лупа в левом верхнем углу обложки находит автора по имени. Нашли? Подпишитесь, и его новые боки будут чаще попадаться в ленте." },
    { title: "Уведомления", text: "Раз в сутки мы пишем, если вам ответили или ваш комментарий понравился. Что именно присылать, выбирается в настройках.", link: { label: "Настроить уведомления", href: links.settingsUrl } },
  ],
  outro: "Спасибо, что читаете с нами.\nКоманда boks",
};

const newContent: Newsletter = {
  kind: "weekly",
  subject: "Сводка boks за неделю: «Незнакомка» в голосе и «Тоска» Чехова",
  eyebrow: "Сводка boks · 1–7 декабря",
  heading: "Что почитать и послушать на этой неделе",
  intro: "За эти дни на полке появились новые серии: стихи в голосе, с картинами, которые меняются на слове. Каждая меньше пяти минут.",
  items: [
    { title: "Незнакомка", byline: "Александр Блок · серия, 3 мин", text: "По вечерам над ресторанами горячий воздух дик и глух… Самое известное стихотворение Блока в новом прочтении.", image: `${site}/b/${neznakomka.slug}/image`, link: { label: "Слушать", href: `${site}/b/${neznakomka.slug}?utm_source=email&utm_medium=weekly` } },
    { title: "Тоска", byline: "Антон Чехов · рассказ, 9 мин", text: "Кому повем печаль мою?.. Рассказ, который читается за одну остановку и помнится годами.", link: { label: "Читать", href: `${site}/b/${toska.slug}?utm_source=email&utm_medium=weekly` } },
  ],
};

const outDir = process.argv[2];
if (!outDir) throw new Error("usage: samples.mts <out-dir> [--send <address>]");
const sendTo = process.argv.includes("--send") ? process.argv[process.argv.indexOf("--send") + 1] : null;
mkdirSync(outDir, { recursive: true });

const letters = [
  ["1-author-daily", renderDigestEmail(authorDigest, links)],
  ["2-reader-daily", renderDigestEmail(readerDigest, links)],
  ["3-reader-likes-only", renderDigestEmail(likesOnlyDigest, links)],
  ["4-author-and-reader", renderDigestEmail(bothDigest, links)],
  ["5-weekly", renderNewsletterEmail(newContent, footer("weekly"))],
  ["6-platform-news", renderNewsletterEmail(news, footer("platform_news"))],
] as const;

for (const [name, letter] of letters) {
  writeFileSync(join(outDir, `${name}.html`), letter.html);
  writeFileSync(join(outDir, `${name}.txt`), `${letter.subject}\n\n${letter.text}`);
  console.log(`${name}: ${letter.subject}`);
  if (sendTo) {
    const key = process.env.RESEND_API_KEY;
    if (!key) throw new Error("RESEND_API_KEY is not set");
    const id = await sendLetter(key, { to: sendTo, subject: `[образец] ${letter.subject}`, html: letter.html, text: letter.text, unsubscribeUrl: links.unsubscribeUrl("all") });
    console.log(`  sent ${id}`);
  }
}
