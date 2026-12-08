import { describe, expect, it } from "vitest";
import { buildDigest, type AuthorEvent, type ReaderEvent } from "./digest";
import { digestIsEmpty, digestSubject, personLabel, renderDigestEmail } from "./digest-email";
import { notificationLinks } from "./links";

const bok = { bokId: "b1", slug: "neznakomka", title: "Незнакомка" };
const at = (minute: number) => new Date(Date.UTC(2026, 11, 3, 8, minute)).toISOString();
const like = (handle: string, minute: number, name: string | null = null): AuthorEvent => ({ type: "like", ...bok, handle, name, body: null, replyToHandle: null, replyToName: null, replyToYou: false, at: at(minute) });
const comment = (handle: string, minute: number, body: string, extra: Partial<AuthorEvent> = {}): AuthorEvent => ({ type: "comment", ...bok, handle, name: null, body, replyToHandle: null, replyToName: null, replyToYou: false, at: at(minute), ...extra });
const reply = (handle: string, minute: number, fromAuthor = false): ReaderEvent => ({ type: "reply", ...bok, yoursId: 1, yours: "Мой комментарий", handle, name: null, body: `ответ ${handle}`, fromAuthor, at: at(minute) });
const commentLike = (handle: string, minute: number, yoursId = 1, fromAuthor = false): ReaderEvent => ({ type: "comment_like", ...bok, yoursId, yours: `Мой ${yoursId}`, handle, name: null, body: null, fromAuthor, at: at(minute) });
const links = { ...notificationLinks("https://tryboks.com", "00000000-0000-4000-8000-000000000000"), day: new Date(at(0)) };

describe("the daily letter", () => {
  it("is empty on a quiet day", () => {
    expect(digestIsEmpty(buildDigest({ author: [], reader: [] }))).toBe(true);
  });

  it("counts likes per person and quotes the last five comments, oldest first", () => {
    const digest = buildDigest({
      author: [like("a", 1), like("b", 2), like("a", 3), ...[1, 2, 3, 4, 5, 6, 7].map((n) => comment(`c${n}`, 10 + n, `текст ${n}`))],
      reader: [],
    });
    expect(digest.author).toHaveLength(1);
    expect(digest.author[0].likes).toBe(2);
    expect(digest.author[0].likers.map((p) => p.handle)).toEqual(["a", "b"]);
    expect(digest.author[0].comments).toBe(7);
    expect(digest.author[0].latest.map((c) => c.by.handle)).toEqual(["c3", "c4", "c5", "c6", "c7"]);
  });

  it("puts the author's reply first and counts the rest beyond five", () => {
    const digest = buildDigest({ author: [], reader: [1, 2, 3, 4, 5, 6].map((n) => reply(`r${n}`, n)).concat(reply("writer", 30, true)) });
    expect(digest.replies[0].by.handle).toBe("writer");
    expect(digest.replies).toHaveLength(5);
    expect(digest.moreReplies).toBe(2);
    expect(digestSubject(digest)).toBe("Вам ответил автор · «Незнакомка»");
  });

  it("groups likes by the liked comment and marks the author's", () => {
    const digest = buildDigest({ author: [], reader: [commentLike("x", 1), commentLike("y", 2, 1, true), commentLike("z", 3, 2)] });
    expect(digest.commentLikes).toHaveLength(2);
    expect(digest.commentLikes[0]).toMatchObject({ yours: "Мой 1", likes: 2, authorLiked: true });
  });

  it("names people by their name when they have one, else by @handle", () => {
    expect(personLabel({ handle: "marina_k", name: "Марина Ковалёва" })).toBe("Марина Ковалёва");
    expect(personLabel({ handle: "marina_k", name: null })).toBe("@marina_k");
    const letter = renderDigestEmail(buildDigest({ author: [like("marina_k", 1, "Марина Ковалёва")], reader: [] }), links);
    expect(letter.html).toContain("Марина Ковалёва");
    expect(letter.html).not.toContain("@marina_k");
  });

  it("says «в ответ вам» when someone answers the author under their own bok", () => {
    const letter = renderDigestEmail(buildDigest({ author: [comment("a", 1, "спасибо", { replyToYou: true })], reader: [] }), links);
    expect(letter.text).toContain("(в ответ вам)");
  });

  it("titles several replies plainly, even when the author is among them", () => {
    const letter = renderDigestEmail(buildDigest({ author: [], reader: [reply("writer", 1, true), reply("b", 2)] }), links);
    expect(letter.html).toContain("Вам ответили");
    expect(letter.html).not.toContain("и автор тоже");
  });

  it("escapes what readers wrote and links to the bok's comments", () => {
    const letter = renderDigestEmail(buildDigest({ author: [comment("a", 1, "<script>alert(1)</script>")], reader: [] }), links);
    expect(letter.html).not.toContain("<script>");
    expect(letter.html).toContain("https://tryboks.com/b/neznakomka?comments=1");
    expect(letter.html).toContain("/api/notifications/unsubscribe?t=00000000-0000-4000-8000-000000000000&amp;k=author");
  });

  it("is written in English for a reader whose interface is English, and in Russian otherwise", () => {
    const digest = buildDigest({ author: [like("a", 1), comment("b", 2, "thanks", { replyToYou: true })], reader: [] });
    const english = renderDigestEmail(digest, { ...links, language: "en" });
    expect(english.subject).toBe("“Незнакомка”: 1 new comment and 1 like");
    expect(english.html).toContain('<html lang="en">');
    expect(english.html).toContain("Readers are writing to you");
    expect(english.html).toContain("Notification settings");
    expect(english.text).toContain("(in reply to you)");
    expect(english.html + english.text).not.toMatch(/Ответить|Настроить|комментар|лайк|Сводка/);
    const russian = renderDigestEmail(digest, links);
    expect(russian.subject).toBe("«Незнакомка»: 1 новый комментарий и 1 лайк");
    expect(russian.html).toContain('<html lang="ru">');
  });

  it("counts English replies with English plurals", () => {
    const digest = buildDigest({ author: [], reader: [1, 2, 3].map((n) => reply(`r${n}`, n)) });
    expect(digestSubject(digest, "en")).toBe("3 replies to your comments");
  });
});
