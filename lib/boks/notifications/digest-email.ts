/**
 * The daily letter: what happened around a person's boks and comments since
 * the last letter. One letter a day at most, none on a quiet day.
 *
 * Two parts, each switched by the person (`notification_preferences`):
 * - author: new comments and likes on the boks they wrote;
 * - reader: replies to their comments (the author's marked) and likes on them.
 * An account that is both gets one letter with both parts.
 *
 * The database gathers the facts (`boks_notification_digests`); this file only
 * words them. It runs in the digest job (scripts/notifications/digest-job.mts)
 * and in the sample sender, never in the browser. It is written in the
 * person's interface language (`user_profiles.ui_language`); Russian when it
 * is not known, as every letter was before.
 */
import { defineMessages, plural } from "@/lib/i18n/messages";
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
  quoteHtml,
  quoteText,
  ruleHtml,
  type LetterFooter,
} from "./email-layout";

/** Someone in the letter: their name when their profile has one, else their @handle. */
export type Person = { handle: string; name: string | null };

export const personLabel = (person: Person) => person.name?.trim() || `@${person.handle}`;

export type DigestComment = {
  by: Person;
  body: string;
  /** A reply under someone's comment: whose, or "you" for the letter's reader. */
  replyTo: Person | "you" | null;
};

export type AuthorBokActivity = {
  bokId: string;
  slug: string | null;
  title: string;
  likes: number;
  /** Up to three of the people who liked it, newest first. */
  likers: Person[];
  comments: number;
  /** Up to five of the new comments, oldest first, as a conversation reads. */
  latest: DigestComment[];
};

export type ReaderReply = {
  bokId: string;
  slug: string | null;
  title: string;
  /** The reader's own comment that was answered. */
  yours: string;
  by: Person;
  body: string;
  /** The bok's author answered. */
  fromAuthor: boolean;
};

export type ReaderCommentLikes = {
  bokId: string;
  slug: string | null;
  title: string;
  yours: string;
  likes: number;
  likers: Person[];
  /** The bok's author is among them. */
  authorLiked: boolean;
};

export type Digest = {
  author: AuthorBokActivity[];
  replies: ReaderReply[];
  /** Replies beyond those listed. */
  moreReplies: number;
  commentLikes: ReaderCommentLikes[];
};

export type DigestLinks = {
  siteUrl: string;
  settingsUrl: string;
  /** One click off the part of the letter named, no sign-in. */
  unsubscribeUrl: (part: "author" | "reader") => string;
  /** The date the letter covers, as the reader reads it. */
  day: Date;
  /** The person's interface language; Russian when not given. */
  language?: UiLanguage;
};

const ru = (count: number, one: string, few: string, many: string) => `${count} ${plural("ru", count, { one, few, many, other: few })}`;
const en = (count: number, one: string, other: string) => `${count} ${count === 1 ? one : other}`;

const words = defineMessages({
  comments: (count: number) => en(count, "comment", "comments"),
  newComments: (count: number) => en(count, "new comment", "new comments"),
  likes: (count: number) => en(count, "like", "likes"),
  replies: (count: number) => en(count, "reply", "replies"),
  and: "and",
  andMore: (rest: number) => `and ${rest} more`,
  alsoAuthorReplied: " · and the author replied to you",
  alsoReplies: (count: number) => ` · and ${en(count, "reply", "replies")} to you`,
  onBok: (title: string, what: string, also: string) => `“${title}”: ${what}${also}`,
  onBoks: (what: string, also: string) => `${what} on your boks${also}`,
  authorReplied: (title: string) => `The author replied to you · “${title}”`,
  newReplyFrom: (name: string) => `A new reply to your comment from ${name}`,
  repliesToComments: (count: number) => `${capitalise(en(count, "reply", "replies"))} to your comments`,
  authorLikedComment: "The author liked your comment",
  commentsLiked: (likes: string) => `People liked your comments: ${likes}`,
  locale: "en-US",
  authorMark: "author",
  inReplyTo: "in reply to",
  you: "you",
  moreComments: (count: number) => `and ${en(count, "more comment", "more comments")}`,
  reply: "Reply",
  openComments: "Open the comments",
  yours: "You",
  readersWrite: "Readers are writing to you",
  boksLoved: "Readers love your boks",
  authorRepliedTitle: "The author replied to you",
  repliedTitle: "People replied to you",
  commentsLikedTitle: "People liked your comments",
  moreReplies: (count: number) => `And ${en(count, "more reply is", "more replies are")} waiting in the comments.`,
  authorNote: "(author)",
  andAuthor: "(and the author)",
  summaryFor: (day: string) => `Your day on boks, ${day}`,
  reason: "This letter comes once a day at most, and only when there is something new.",
  stopReader: "Stop letters about my comments",
  stopAuthor: "Stop letters about my boks",
  preheader: "What happened around you on boks today",
  quote: (text: string) => `“${text}”`,
}, { ru: {
  comments: (count: number) => ru(count, "комментарий", "комментария", "комментариев"),
  newComments: (count: number) => ru(count, "новый комментарий", "новых комментария", "новых комментариев"),
  likes: (count: number) => ru(count, "лайк", "лайка", "лайков"),
  replies: (count: number) => ru(count, "ответ", "ответа", "ответов"),
  and: "и",
  andMore: (rest: number) => `и ещё ${rest}`,
  alsoAuthorReplied: " · и автор ответил вам",
  alsoReplies: (count: number) => ` · и ${ru(count, "ответ", "ответа", "ответов")} вам`,
  onBok: (title: string, what: string, also: string) => `«${title}»: ${what}${also}`,
  onBoks: (what: string, also: string) => `${capitalise(what)} к вашим бокам${also}`,
  authorReplied: (title: string) => `Вам ответил автор · «${title}»`,
  newReplyFrom: (name: string) => `Новый ответ на ваш комментарий от ${name}`,
  repliesToComments: (count: number) => `${capitalise(ru(count, "ответ", "ответа", "ответов"))} на ваши комментарии`,
  authorLikedComment: "Автору понравился ваш комментарий",
  commentsLiked: (likes: string) => `Ваши комментарии понравились: ${likes}`,
  locale: "ru-RU",
  authorMark: "автор",
  inReplyTo: "в ответ",
  you: "вам",
  moreComments: (count: number) => `и ещё ${ru(count, "комментарий", "комментария", "комментариев")}`,
  reply: "Ответить",
  openComments: "Открыть комментарии",
  yours: "Вы",
  readersWrite: "Вам пишут читатели",
  boksLoved: "Ваши боки любят",
  authorRepliedTitle: "Вам ответил автор",
  repliedTitle: "Вам ответили",
  commentsLikedTitle: "Ваши комментарии понравились",
  moreReplies: (count: number) => `И ещё ${ru(count, "ответ", "ответа", "ответов")} ждут в комментариях.`,
  authorNote: "(автор)",
  andAuthor: "(и автор)",
  summaryFor: (day: string) => `Сводка за ${day}`,
  reason: "Это письмо приходит раз в сутки и только когда есть что-то новое.",
  stopReader: "Не присылать о моих комментариях",
  stopAuthor: "Не присылать о моих боках",
  preheader: "Что произошло у вас на boks за сутки",
  quote: (text: string) => `«${text}»`,
} });

type Words = (typeof words)["en"];

export const countComments = (count: number, language: UiLanguage = "ru") => words[language].comments(count);
export const countNewComments = (count: number, language: UiLanguage = "ru") => words[language].newComments(count);
export const countLikes = (count: number, language: UiLanguage = "ru") => words[language].likes(count);
export const countReplies = (count: number, language: UiLanguage = "ru") => words[language].replies(count);

export function bokCommentsUrl(siteUrl: string, bok: { bokId: string; slug: string | null }) {
  return `${siteUrl}/b/${encodeURIComponent(bok.slug ?? bok.bokId)}?comments=1&utm_source=email&utm_medium=digest`;
}

function names(people: Person[], total: number, w: Words) {
  const shown = people.slice(0, 3).map(personLabel);
  const rest = total - shown.length;
  if (shown.length === 0) return "";
  if (rest <= 0) return shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(", ")} ${w.and} ${shown.at(-1)}`;
  return `${shown.join(", ")} ${w.andMore(rest)}`;
}

export function digestIsEmpty(digest: Digest) {
  return digest.author.length === 0 && digest.replies.length === 0 && digest.commentLikes.length === 0;
}

/** The subject says the one most personal thing in the letter. */
export function digestSubject(digest: Digest, language: UiLanguage = "ru") {
  const w = words[language];
  const authorReply = digest.replies.find((reply) => reply.fromAuthor);
  const authorComments = digest.author.reduce((sum, bok) => sum + bok.comments, 0);
  const authorLikes = digest.author.reduce((sum, bok) => sum + bok.likes, 0);
  const replyCount = digest.replies.length + digest.moreReplies;
  if (digest.author.length > 0) {
    const what = [authorComments && w.newComments(authorComments), authorLikes && w.likes(authorLikes)].filter(Boolean).join(` ${w.and} `);
    const also = authorReply ? w.alsoAuthorReplied : replyCount ? w.alsoReplies(replyCount) : "";
    if (digest.author.length === 1) return w.onBok(digest.author[0].title, what, also);
    return w.onBoks(language === "en" ? capitalise(what) : what, also);
  }
  if (authorReply) return w.authorReplied(authorReply.title);
  if (replyCount === 1) return w.newReplyFrom(personLabel(digest.replies[0].by));
  if (replyCount > 1) return w.repliesToComments(replyCount);
  const likes = digest.commentLikes.reduce((sum, item) => sum + item.likes, 0);
  if (digest.commentLikes.some((item) => item.authorLiked)) return w.authorLikedComment;
  return w.commentsLiked(w.likes(likes));
}

function capitalise(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function dayLabel(day: Date, w: Words) {
  return new Intl.DateTimeFormat(w.locale, { day: "numeric", month: "long", timeZone: "Europe/Moscow" }).format(day);
}

const small = `font-family:${letterFonts.sans};font-size:13px;line-height:19px;color:${letterColors.muted}`;
const handleStyle = `font-family:${letterFonts.sans};font-size:13px;line-height:19px;font-weight:600;color:${letterColors.ink}`;
const authorMark = (w: Words) => `<span style="display:inline-block;margin-left:6px;padding:1px 7px;border-radius:9px;background:${letterColors.band};font-family:${letterFonts.sans};font-size:11px;line-height:16px;font-weight:600;color:${letterColors.ink}">${w.authorMark}</span>`;

function commentHtml(comment: DigestComment, w: Words) {
  const reply = comment.replyTo ? ` <span style="${small}">${w.inReplyTo} ${comment.replyTo === "you" ? w.you : escapeHtml(personLabel(comment.replyTo))}</span>` : "";
  return `<tr><td style="padding:0 0 12px">
<div style="${handleStyle}">${escapeHtml(personLabel(comment.by))}${reply}</div>
<div style="margin-top:3px;font-family:${letterFonts.serif};font-size:16px;line-height:24px;color:${letterColors.ink}">${quoteHtml(comment.body)}</div>
</td></tr>`;
}

function authorBokHtml(bok: AuthorBokActivity, links: DigestLinks, w: Words) {
  const counts = [bok.comments && w.newComments(bok.comments), bok.likes && w.likes(bok.likes)].filter(Boolean).join(" · ");
  const likedBy = bok.likes ? `<p style="margin:6px 0 0;${small}">♥ ${escapeHtml(names(bok.likers, bok.likes, w))}</p>` : "";
  const shown = bok.latest.length;
  const more = bok.comments > shown ? `<p style="margin:0;${small}">${escapeHtml(w.moreComments(bok.comments - shown))}</p>` : "";
  const list = shown ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;border-left:3px solid ${letterColors.band};padding-left:14px">${bok.latest.map((comment) => commentHtml(comment, w)).join("")}</table>${more}` : "";
  return `<div>
<a href="${escapeHtml(bokCommentsUrl(links.siteUrl, bok))}" style="font-family:${letterFonts.serif};font-size:21px;line-height:27px;color:${letterColors.ink};text-decoration:none">${escapeHtml(bok.title)}</a>
<p style="margin:4px 0 0;font-family:${letterFonts.sans};font-size:13px;line-height:19px;color:${letterColors.ink}">${escapeHtml(counts)}</p>
${likedBy}
${list}
${bok.comments ? buttonHtml(bok.comments === 1 ? w.reply : w.openComments, bokCommentsUrl(links.siteUrl, bok)) : ""}
</div>`;
}

function quoted(text: string, w: Words) {
  return /^[«"]/.test(text.trim()) ? quoteHtml(text, 160) : escapeHtml(w.quote(quoteText(text, 160))).replace(/\n/g, "<br>");
}

function yoursHtml(text: string, w: Words) {
  return `<div style="margin:0 0 10px;padding:10px 14px;border-radius:12px;background:${letterColors.quote};${small}">${w.yours}: ${quoted(text, w)}</div>`;
}

function replyHtml(reply: ReaderReply, links: DigestLinks, w: Words) {
  return `<div>
<p style="margin:0 0 8px;${small}">${w.quote(`<a href="${escapeHtml(bokCommentsUrl(links.siteUrl, reply))}" style="color:${letterColors.muted}">${escapeHtml(reply.title)}</a>`)}</p>
${yoursHtml(reply.yours, w)}
<div style="${handleStyle}">${escapeHtml(personLabel(reply.by))}${reply.fromAuthor ? authorMark(w) : ""}</div>
<div style="margin-top:3px;font-family:${letterFonts.serif};font-size:17px;line-height:25px;color:${letterColors.ink}">${quoteHtml(reply.body, 600)}</div>
${buttonHtml(w.reply, bokCommentsUrl(links.siteUrl, reply))}
</div>`;
}

function commentLikesHtml(item: ReaderCommentLikes, links: DigestLinks, w: Words) {
  const who = escapeHtml(names(item.likers, item.likes, w));
  const author = item.authorLiked ? ` ${authorMark(w)}` : "";
  return `<div>
<p style="margin:0 0 8px;${small}">${w.quote(`<a href="${escapeHtml(bokCommentsUrl(links.siteUrl, item))}" style="color:${letterColors.muted}">${escapeHtml(item.title)}</a>`)}</p>
${yoursHtml(item.yours, w)}
<p style="margin:0;font-family:${letterFonts.sans};font-size:14px;line-height:20px;color:${letterColors.ink}">♥ ${escapeHtml(w.likes(item.likes))} · ${who}${author}</p>
</div>`;
}

function joinBlocks(blocks: string[]) {
  return blocks.join(ruleHtml());
}

export function renderDigestEmail(digest: Digest, links: DigestLinks) {
  const language = links.language ?? "ru";
  const w = words[language];
  const subject = digestSubject(digest, language);
  const hasAuthor = digest.author.length > 0;
  const hasReader = digest.replies.length > 0 || digest.commentLikes.length > 0;
  const sections: string[] = [];
  const text: string[] = [];

  if (hasAuthor) {
    const comments = digest.author.reduce((sum, bok) => sum + bok.comments, 0);
    const likes = digest.author.reduce((sum, bok) => sum + bok.likes, 0);
    const title = comments ? w.readersWrite : w.boksLoved;
    sections.push(`${headingHtml(title)}${joinBlocks(digest.author.map((bok) => authorBokHtml(bok, links, w)))}`);
    text.push(title.toUpperCase(), [comments && w.newComments(comments), likes && w.likes(likes)].filter(Boolean).join(", "), "");
    for (const bok of digest.author) {
      text.push(`${w.quote(bok.title)}: ${[bok.comments && w.newComments(bok.comments), bok.likes && w.likes(bok.likes)].filter(Boolean).join(", ")}`);
      if (bok.likes) text.push(`  ♥ ${names(bok.likers, bok.likes, w)}`);
      for (const comment of bok.latest) text.push(`  ${personLabel(comment.by)}${comment.replyTo ? ` (${w.inReplyTo} ${comment.replyTo === "you" ? w.you : personLabel(comment.replyTo)})` : ""}: ${quoteText(comment.body)}`);
      if (bok.comments > bok.latest.length) text.push(`  ${w.moreComments(bok.comments - bok.latest.length)}`);
      text.push(`  ${bokCommentsUrl(links.siteUrl, bok)}`, "");
    }
  }

  if (hasReader) {
    const replyCount = digest.replies.length + digest.moreReplies;
    const fromAuthor = digest.replies.some((reply) => reply.fromAuthor);
    const title = replyCount ? (fromAuthor && replyCount === 1 ? w.authorRepliedTitle : w.repliedTitle) : w.commentsLikedTitle;
    const blocks = [...digest.replies.map((reply) => replyHtml(reply, links, w)), ...digest.commentLikes.map((item) => commentLikesHtml(item, links, w))];
    const more = digest.moreReplies ? `<p style="margin:18px 0 0;${small}">${escapeHtml(w.moreReplies(digest.moreReplies))}</p>` : "";
    sections.push(`${headingHtml(title)}${joinBlocks(blocks)}${more}`);
    text.push(title.toUpperCase(), "");
    for (const reply of digest.replies) {
      text.push(w.quote(reply.title), `  ${w.yours}: ${w.quote(quoteText(reply.yours, 160))}`, `  ${personLabel(reply.by)}${reply.fromAuthor ? ` ${w.authorNote}` : ""}: ${quoteText(reply.body, 600)}`, `  ${bokCommentsUrl(links.siteUrl, reply)}`, "");
    }
    for (const item of digest.commentLikes) {
      text.push(w.quote(item.title), `  ${w.yours}: ${w.quote(quoteText(item.yours, 160))}`, `  ♥ ${w.likes(item.likes)}: ${names(item.likers, item.likes, w)}${item.authorLiked ? ` ${w.andAuthor}` : ""}`, `  ${bokCommentsUrl(links.siteUrl, item)}`, "");
    }
    if (digest.moreReplies) text.push(w.moreReplies(digest.moreReplies), "");
  }

  const eyebrow = w.summaryFor(dayLabel(links.day, w));
  const body = `${eyebrowHtml(eyebrow)}${sections.join(`<div style="height:2px;background:${letterColors.band};margin:34px 0 30px"></div>`)}`;
  const onlyPart = hasAuthor && !hasReader ? "author" : !hasAuthor && hasReader ? "reader" : null;
  const footer: LetterFooter = {
    reason: w.reason,
    settingsUrl: links.settingsUrl,
    unsubscribeUrl: links.unsubscribeUrl(onlyPart ?? "author"),
    unsubscribeLabel: onlyPart === "reader" ? w.stopReader : w.stopAuthor,
    language,
  };
  return {
    subject,
    html: letterHtml({ title: subject, preheader: preheader(digest, w), body, footer }),
    text: letterText([eyebrow, "", ...text], footer),
  };
}

/** The line an inbox shows after the subject: the first words someone wrote. */
function preheader(digest: Digest, w: Words) {
  const first = digest.replies[0]?.body ?? digest.author.find((bok) => bok.latest.length)?.latest[0]?.body;
  if (first) return quoteText(first, 110);
  return w.preheader;
}
