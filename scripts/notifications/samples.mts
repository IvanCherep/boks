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
import { renderDigestEmail, type Digest } from "@/lib/boks/notifications/digest-email";
import { renderNewsletterEmail, type Newsletter } from "@/lib/boks/notifications/newsletter-email";
import { sendLetter } from "@/lib/boks/notifications/resend";

const site = "https://tryboks.com";
const links = {
  siteUrl: site,
  settingsUrl: `${site}/?settings=notifications`,
  unsubscribeUrl: (part: string) => `${site}/api/notifications/unsubscribe?t=sample&k=${part}`,
  day: new Date("2026-12-03T12:00:00Z"),
};
const footer = (kind: string) => ({ settingsUrl: links.settingsUrl, unsubscribeUrl: links.unsubscribeUrl(kind) });

const neznakomka = { bokId: "00000000-0000-4000-8000-000000000001", slug: "neznakomka", title: "Незнакомка" };
const shagi = { bokId: "00000000-0000-4000-8000-000000000002", slug: "shagi-komandora", title: "Шаги командора" };
const nochUlica = { bokId: "00000000-0000-4000-8000-000000000003", slug: "noch-ulica-fonar", title: "Ночь, улица, фонарь, аптека" };
const toska = { bokId: "00000000-0000-4000-8000-000000000004", slug: "toska", title: "Тоска" };

const authorDigest: Digest = {
  handle: "blok",
  author: [
    {
      ...neznakomka,
      likes: 14,
      likers: ["marina_k", "lev_reads", "sasha_v"],
      comments: 4,
      latest: [
        { handle: "marina_k", body: "«И веют древними поверьями её упругие шелка» — перечитала три раза подряд. Голос в серии попадает в каждую паузу.", replyTo: null },
        { handle: "lev_reads", body: "А мне кажется, что она там вообще не настоящая. Весь кабак как сон.", replyTo: null },
        { handle: "sasha_v", body: "Согласна, это видение. Особенно последняя строфа.", replyTo: "lev_reads" },
        { handle: "nina_1990", body: "Спасибо, что так коротко и целиком. Прочитала в метро между двумя станциями.", replyTo: null },
      ],
    },
    { ...nochUlica, likes: 6, likers: ["anya_p", "dmitry"], comments: 0, latest: [] },
  ],
  replies: [],
  moreReplies: 0,
  commentLikes: [],
};

const readerDigest: Digest = {
  handle: "marina_k",
  author: [],
  replies: [
    { ...neznakomka, yours: "«И веют древними поверьями её упругие шелка» — перечитала три раза подряд.", handle: "blok", body: "Спасибо, Марина. Эту строфу я и сам читаю медленнее остальных: в ней всё стихотворение.", fromAuthor: true },
    { ...toska, yours: "Самый грустный рассказ, который я знаю. И самый короткий из грустных.", handle: "lev_reads", body: "А лошадь в конце? Я каждый раз жду, что он найдёт кого-то из людей.", fromAuthor: false },
  ],
  moreReplies: 1,
  commentLikes: [
    { ...shagi, yours: "Донна Анна спит, скрестив на сердце руки. Как будто кадр из фильма.", likes: 5, likers: ["blok", "nina_1990", "dmitry"], authorLiked: true },
  ],
};

const likesOnlyDigest: Digest = {
  handle: "lev_reads",
  author: [],
  replies: [],
  moreReplies: 0,
  commentLikes: [
    { ...nochUlica, yours: "Двенадцать строк, а в них вся жизнь по кругу.", likes: 3, likers: ["anya_p", "sasha_v", "marina_k"], authorLiked: false },
  ],
};

const bothDigest: Digest = { ...authorDigest, replies: readerDigest.replies.slice(1), moreReplies: 0, commentLikes: readerDigest.commentLikes };

const news: Newsletter = {
  kind: "news",
  subject: "Новости boks: поиск авторов, профиль читателя и серии до пяти минут",
  eyebrow: "Новости boks · 1–7 декабря",
  heading: "Что нового на этой неделе",
  intro: "Привет! Рассказываем коротко, что изменилось в boks за неделю, чтобы вы ничего не пропустили.",
  items: [
    { title: "Профиль читателя", text: "У каждого читателя теперь своя страница: аватар, цитаты, которые вы сохранили, и авторы, на которых вы подписаны. Её можно показать друзьям.", link: { label: "Открыть свой профиль", href: `${site}/?you=1` } },
    { title: "Поиск авторов", text: "Лупа в левом верхнем углу обложки находит автора по имени. Нашли? Подпишитесь, и его новые боки будут чаще попадаться в ленте." },
    { title: "Уведомления", text: "Раз в сутки мы пишем, если вам ответили или ваш комментарий понравился. Что именно присылать, выбирается в настройках.", link: { label: "Настроить уведомления", href: links.settingsUrl } },
  ],
  outro: "Спасибо, что читаете с нами.\nКоманда boks",
};

const newContent: Newsletter = {
  kind: "new_content",
  subject: "Новое на boks: «Незнакомка» в голосе и «Тоска» Чехова",
  eyebrow: "Новое на boks",
  heading: "Что почитать и послушать",
  intro: "За эти дни на полке появились новые серии: стихи в голосе, с картинами, которые меняются на слове. Каждая меньше пяти минут.",
  items: [
    { title: "Незнакомка", byline: "Александр Блок · серия, 3 мин", text: "По вечерам над ресторанами горячий воздух дик и глух… Самое известное стихотворение Блока в новом прочтении.", image: `${site}/b/${neznakomka.slug}/image`, link: { label: "Слушать", href: `${site}/b/${neznakomka.slug}?utm_source=email&utm_medium=new_content` } },
    { title: "Тоска", byline: "Антон Чехов · рассказ, 9 мин", text: "Кому повем печаль мою?.. Рассказ, который читается за одну остановку и помнится годами.", link: { label: "Читать", href: `${site}/b/${toska.slug}?utm_source=email&utm_medium=new_content` } },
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
  ["5-weekly-news", renderNewsletterEmail(news, footer("news"))],
  ["6-new-content", renderNewsletterEmail(newContent, footer("new_content"))],
] as const;

for (const [name, letter] of letters) {
  writeFileSync(join(outDir, `${name}.html`), letter.html);
  writeFileSync(join(outDir, `${name}.txt`), `${letter.subject}\n\n${letter.text}`);
  console.log(`${name}: ${letter.subject}`);
  if (sendTo) {
    const key = process.env.RESEND_API_KEY;
    if (!key) throw new Error("RESEND_API_KEY is not set");
    const id = await sendLetter(key, { to: sendTo, subject: `[образец] ${letter.subject}`, html: letter.html, text: letter.text, unsubscribeUrl: links.unsubscribeUrl("author") });
    console.log(`  sent ${id}`);
  }
}
