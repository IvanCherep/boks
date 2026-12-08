/**
 * From the facts the database gathers for one person
 * (`boks_notification_digest_batch`) to the daily letter's content
 * (`digest-email.ts`): grouped by bok, counted, the few lines worth quoting.
 */
import type { AuthorBokActivity, Digest, Person, ReaderCommentLikes, ReaderReply } from "./digest-email";

export type AuthorEvent = {
  type: "like" | "comment";
  bokId: string;
  slug: string | null;
  title: string;
  handle: string;
  name: string | null;
  body: string | null;
  replyToHandle: string | null;
  replyToName: string | null;
  replyToYou: boolean;
  at: string;
};

export type ReaderEvent = {
  type: "reply" | "comment_like";
  bokId: string;
  slug: string | null;
  title: string;
  yoursId: number;
  yours: string;
  handle: string;
  name: string | null;
  body: string | null;
  fromAuthor: boolean;
  at: string;
};

export type DigestRecipient = {
  userId: string;
  email: string;
  token: string;
  since: string;
  /** The interface language on their profile; the letter is written in it. */
  language?: string;
  author: AuthorEvent[];
  reader: ReaderEvent[];
};

const commentsShownPerBok = 5;
const repliesShown = 5;
const likedCommentsShown = 5;

const person = (event: { handle: string; name: string | null }): Person => ({ handle: event.handle, name: event.name });
const byTime = (a: { at: string }, b: { at: string }) => Date.parse(a.at) - Date.parse(b.at);

/** Distinct people, newest first. */
function newestPeople(events: { handle: string; name: string | null; at: string }[]) {
  const seen = new Set<string>();
  const people: Person[] = [];
  for (const event of [...events].sort(byTime).reverse()) {
    if (seen.has(event.handle)) continue;
    seen.add(event.handle);
    people.push(person(event));
  }
  return people;
}

export function buildDigest(recipient: Pick<DigestRecipient, "author" | "reader">): Digest {
  const boks = new Map<string, AuthorEvent[]>();
  for (const event of recipient.author) boks.set(event.bokId, [...(boks.get(event.bokId) ?? []), event]);
  const author: AuthorBokActivity[] = [...boks.values()].map((events) => {
    const likes = events.filter((event) => event.type === "like");
    const comments = events.filter((event) => event.type === "comment").sort(byTime);
    const likers = newestPeople(likes);
    return {
      bokId: events[0].bokId,
      slug: events[0].slug,
      title: events[0].title,
      // One like per person and bok; a like taken back and given again counts once.
      likes: likers.length,
      likers: likers.slice(0, 3),
      comments: comments.length,
      latest: comments.slice(-commentsShownPerBok).map((event) => ({
        by: person(event),
        body: event.body ?? "",
        replyTo: event.replyToYou ? "you" : event.replyToHandle ? { handle: event.replyToHandle, name: event.replyToName } : null,
      })),
    };
  });
  author.sort((a, b) => b.comments - a.comments || b.likes - a.likes);

  // The author's answers first, then the newest; shown oldest first among the chosen.
  const allReplies = recipient.reader.filter((event) => event.type === "reply");
  const chosen = [...allReplies]
    .sort((a, b) => Number(b.fromAuthor) - Number(a.fromAuthor) || Date.parse(b.at) - Date.parse(a.at))
    .slice(0, repliesShown);
  const replies: ReaderReply[] = chosen
    .sort((a, b) => Number(b.fromAuthor) - Number(a.fromAuthor) || byTime(a, b))
    .map((event) => ({ bokId: event.bokId, slug: event.slug, title: event.title, yours: event.yours, by: person(event), body: event.body ?? "", fromAuthor: event.fromAuthor }));

  const liked = new Map<number, ReaderEvent[]>();
  for (const event of recipient.reader) if (event.type === "comment_like") liked.set(event.yoursId, [...(liked.get(event.yoursId) ?? []), event]);
  const commentLikes: ReaderCommentLikes[] = [...liked.values()]
    .map((events) => {
      const likers = newestPeople(events);
      return {
        bokId: events[0].bokId,
        slug: events[0].slug,
        title: events[0].title,
        yours: events[0].yours,
        likes: likers.length,
        likers: likers.slice(0, 3),
        authorLiked: events.some((event) => event.fromAuthor),
      };
    })
    .sort((a, b) => Number(b.authorLiked) - Number(a.authorLiked) || b.likes - a.likes)
    .slice(0, likedCommentsShown);

  return { author, replies, moreReplies: allReplies.length - replies.length, commentLikes };
}
