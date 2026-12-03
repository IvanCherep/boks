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
 * and in the sample sender, never in the browser.
 */
import { plural } from "@/lib/i18n/messages";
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
};

const ru = (count: number, one: string, few: string, many: string) => `${count} ${plural("ru", count, { one, few, many, other: few })}`;
export const countComments = (count: number) => ru(count, "комментарий", "комментария", "комментариев");
export const countNewComments = (count: number) => ru(count, "новый комментарий", "новых комментария", "новых комментариев");
export const countLikes = (count: number) => ru(count, "лайк", "лайка", "лайков");
export const countReplies = (count: number) => ru(count, "ответ", "ответа", "ответов");

export function bokCommentsUrl(siteUrl: string, bok: { bokId: string; slug: string | null }) {
  return `${siteUrl}/b/${encodeURIComponent(bok.slug ?? bok.bokId)}?comments=1&utm_source=email&utm_medium=digest`;
}

function names(people: Person[], total: number) {
  const shown = people.slice(0, 3).map(personLabel);
  const rest = total - shown.length;
  if (shown.length === 0) return "";
  if (rest <= 0) return shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(", ")} и ${shown.at(-1)}`;
  return `${shown.join(", ")} и ещё ${rest}`;
}

export function digestIsEmpty(digest: Digest) {
  return digest.author.length === 0 && digest.replies.length === 0 && digest.commentLikes.length === 0;
}

/** The subject says the one most personal thing in the letter. */
export function digestSubject(digest: Digest) {
  const authorReply = digest.replies.find((reply) => reply.fromAuthor);
  const authorComments = digest.author.reduce((sum, bok) => sum + bok.comments, 0);
  const authorLikes = digest.author.reduce((sum, bok) => sum + bok.likes, 0);
  const replyCount = digest.replies.length + digest.moreReplies;
  if (digest.author.length > 0) {
    const what = [authorComments && countNewComments(authorComments), authorLikes && countLikes(authorLikes)].filter(Boolean).join(" и ");
    const also = authorReply ? " · и автор ответил вам" : replyCount ? ` · и ${countReplies(replyCount)} вам` : "";
    if (digest.author.length === 1) return `«${digest.author[0].title}»: ${what}${also}`;
    return `${capitalise(what)} к вашим бокам${also}`;
  }
  if (authorReply) return `Вам ответил автор · «${authorReply.title}»`;
  if (replyCount === 1) return `Новый ответ на ваш комментарий от ${personLabel(digest.replies[0].by)}`;
  if (replyCount > 1) return `${capitalise(countReplies(replyCount))} на ваши комментарии`;
  const likes = digest.commentLikes.reduce((sum, item) => sum + item.likes, 0);
  if (digest.commentLikes.some((item) => item.authorLiked)) return "Автору понравился ваш комментарий";
  return `Ваши комментарии понравились: ${countLikes(likes)}`;
}

const capitalise = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

function dayLabel(day: Date) {
  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "Europe/Moscow" }).format(day);
}

const small = `font-family:${letterFonts.sans};font-size:13px;line-height:19px;color:${letterColors.muted}`;
const handleStyle = `font-family:${letterFonts.sans};font-size:13px;line-height:19px;font-weight:600;color:${letterColors.ink}`;
const authorMark = `<span style="display:inline-block;margin-left:6px;padding:1px 7px;border-radius:9px;background:${letterColors.band};font-family:${letterFonts.sans};font-size:11px;line-height:16px;font-weight:600;color:${letterColors.ink}">автор</span>`;

function commentHtml(comment: DigestComment) {
  const reply = comment.replyTo ? ` <span style="${small}">в ответ ${comment.replyTo === "you" ? "вам" : escapeHtml(personLabel(comment.replyTo))}</span>` : "";
  return `<tr><td style="padding:0 0 12px">
<div style="${handleStyle}">${escapeHtml(personLabel(comment.by))}${reply}</div>
<div style="margin-top:3px;font-family:${letterFonts.serif};font-size:16px;line-height:24px;color:${letterColors.ink}">${quoteHtml(comment.body)}</div>
</td></tr>`;
}

function authorBokHtml(bok: AuthorBokActivity, links: DigestLinks) {
  const counts = [bok.comments && countNewComments(bok.comments), bok.likes && countLikes(bok.likes)].filter(Boolean).join(" · ");
  const likedBy = bok.likes ? `<p style="margin:6px 0 0;${small}">♥ ${escapeHtml(names(bok.likers, bok.likes))}</p>` : "";
  const shown = bok.latest.length;
  const more = bok.comments > shown ? `<p style="margin:0;${small}">и ещё ${escapeHtml(countComments(bok.comments - shown))}</p>` : "";
  const list = shown ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;border-left:3px solid ${letterColors.band};padding-left:14px">${bok.latest.map(commentHtml).join("")}</table>${more}` : "";
  return `<div>
<a href="${escapeHtml(bokCommentsUrl(links.siteUrl, bok))}" style="font-family:${letterFonts.serif};font-size:21px;line-height:27px;color:${letterColors.ink};text-decoration:none">${escapeHtml(bok.title)}</a>
<p style="margin:4px 0 0;font-family:${letterFonts.sans};font-size:13px;line-height:19px;color:${letterColors.ink}">${escapeHtml(counts)}</p>
${likedBy}
${list}
${bok.comments ? buttonHtml(bok.comments === 1 ? "Ответить" : "Открыть комментарии", bokCommentsUrl(links.siteUrl, bok)) : ""}
</div>`;
}

function yoursHtml(text: string) {
  return `<div style="margin:0 0 10px;padding:10px 14px;border-radius:12px;background:${letterColors.quote};${small}">Вы: ${/^[«"]/.test(text.trim()) ? quoteHtml(text, 160) : `«${quoteHtml(text, 160)}»`}</div>`;
}

function replyHtml(reply: ReaderReply, links: DigestLinks) {
  return `<div>
<p style="margin:0 0 8px;${small}">«<a href="${escapeHtml(bokCommentsUrl(links.siteUrl, reply))}" style="color:${letterColors.muted}">${escapeHtml(reply.title)}</a>»</p>
${yoursHtml(reply.yours)}
<div style="${handleStyle}">${escapeHtml(personLabel(reply.by))}${reply.fromAuthor ? authorMark : ""}</div>
<div style="margin-top:3px;font-family:${letterFonts.serif};font-size:17px;line-height:25px;color:${letterColors.ink}">${quoteHtml(reply.body, 600)}</div>
${buttonHtml("Ответить", bokCommentsUrl(links.siteUrl, reply))}
</div>`;
}

function commentLikesHtml(item: ReaderCommentLikes, links: DigestLinks) {
  const who = escapeHtml(names(item.likers, item.likes));
  const author = item.authorLiked ? ` ${authorMark}` : "";
  return `<div>
<p style="margin:0 0 8px;${small}">«<a href="${escapeHtml(bokCommentsUrl(links.siteUrl, item))}" style="color:${letterColors.muted}">${escapeHtml(item.title)}</a>»</p>
${yoursHtml(item.yours)}
<p style="margin:0;font-family:${letterFonts.sans};font-size:14px;line-height:20px;color:${letterColors.ink}">♥ ${escapeHtml(countLikes(item.likes))} · ${who}${author}</p>
</div>`;
}

function joinBlocks(blocks: string[]) {
  return blocks.join(ruleHtml());
}

export function renderDigestEmail(digest: Digest, links: DigestLinks) {
  const subject = digestSubject(digest);
  const hasAuthor = digest.author.length > 0;
  const hasReader = digest.replies.length > 0 || digest.commentLikes.length > 0;
  const sections: string[] = [];
  const text: string[] = [];

  if (hasAuthor) {
    const comments = digest.author.reduce((sum, bok) => sum + bok.comments, 0);
    const likes = digest.author.reduce((sum, bok) => sum + bok.likes, 0);
    const title = comments ? "Вам пишут читатели" : "Ваши боки любят";
    sections.push(`${headingHtml(title)}${joinBlocks(digest.author.map((bok) => authorBokHtml(bok, links)))}`);
    text.push(title.toUpperCase(), [comments && countNewComments(comments), likes && countLikes(likes)].filter(Boolean).join(", "), "");
    for (const bok of digest.author) {
      text.push(`«${bok.title}»: ${[bok.comments && countNewComments(bok.comments), bok.likes && countLikes(bok.likes)].filter(Boolean).join(", ")}`);
      if (bok.likes) text.push(`  ♥ ${names(bok.likers, bok.likes)}`);
      for (const comment of bok.latest) text.push(`  ${personLabel(comment.by)}${comment.replyTo ? ` (в ответ ${comment.replyTo === "you" ? "вам" : personLabel(comment.replyTo)})` : ""}: ${quoteText(comment.body)}`);
      if (bok.comments > bok.latest.length) text.push(`  и ещё ${countComments(bok.comments - bok.latest.length)}`);
      text.push(`  ${bokCommentsUrl(links.siteUrl, bok)}`, "");
    }
  }

  if (hasReader) {
    const replyCount = digest.replies.length + digest.moreReplies;
    const fromAuthor = digest.replies.some((reply) => reply.fromAuthor);
    const title = replyCount ? (fromAuthor && replyCount === 1 ? "Вам ответил автор" : "Вам ответили") : "Ваши комментарии понравились";
    const blocks = [...digest.replies.map((reply) => replyHtml(reply, links)), ...digest.commentLikes.map((item) => commentLikesHtml(item, links))];
    const more = digest.moreReplies ? `<p style="margin:18px 0 0;${small}">И ещё ${escapeHtml(countReplies(digest.moreReplies))} ждут в комментариях.</p>` : "";
    sections.push(`${headingHtml(title)}${joinBlocks(blocks)}${more}`);
    text.push(title.toUpperCase(), "");
    for (const reply of digest.replies) {
      text.push(`«${reply.title}»`, `  Вы: «${quoteText(reply.yours, 160)}»`, `  ${personLabel(reply.by)}${reply.fromAuthor ? " (автор)" : ""}: ${quoteText(reply.body, 600)}`, `  ${bokCommentsUrl(links.siteUrl, reply)}`, "");
    }
    for (const item of digest.commentLikes) {
      text.push(`«${item.title}»`, `  Вы: «${quoteText(item.yours, 160)}»`, `  ♥ ${countLikes(item.likes)}: ${names(item.likers, item.likes)}${item.authorLiked ? " (и автор)" : ""}`, `  ${bokCommentsUrl(links.siteUrl, item)}`, "");
    }
    if (digest.moreReplies) text.push(`И ещё ${countReplies(digest.moreReplies)} ждут в комментариях.`, "");
  }

  const eyebrow = `Сводка за ${dayLabel(links.day)}`;
  const body = `${eyebrowHtml(eyebrow)}${sections.join(`<div style="height:2px;background:${letterColors.band};margin:34px 0 30px"></div>`)}`;
  const onlyPart = hasAuthor && !hasReader ? "author" : !hasAuthor && hasReader ? "reader" : null;
  const footer: LetterFooter = {
    reason: "Это письмо приходит раз в сутки и только когда есть что-то новое.",
    settingsUrl: links.settingsUrl,
    unsubscribeUrl: links.unsubscribeUrl(onlyPart ?? "author"),
    unsubscribeLabel: onlyPart === "reader" ? "Не присылать о моих комментариях" : "Не присылать о моих боках",
  };
  return {
    subject,
    html: letterHtml({ title: subject, preheader: preheader(digest), body, footer }),
    text: letterText([eyebrow, "", ...text], footer),
  };
}

/** The line an inbox shows after the subject: the first words someone wrote. */
function preheader(digest: Digest) {
  const first = digest.replies[0]?.body ?? digest.author.find((bok) => bok.latest.length)?.latest[0]?.body;
  if (first) return quoteText(first, 110);
  return "Что произошло у вас на boks за сутки";
}
