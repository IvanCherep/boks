import { describe, expect, it } from "vitest";
import { loadArrivedBok } from "@/lib/boks/arrival-story";

const id = "cc7e3800-3567-42c1-ba08-8554a345e25c";
const row = {
  id, title: "коса", author_name: "Алексей Прохоров", author_handle: "prokhorov", author_user_id: "u1", text: "строка\nстрока",
  genre: "Poetry", mood: "calm", minutes: 1, word_count: 2, created_at: "2026-11-01", language: "ru", summary: "", cover_version: 3, slug: "kosa-prokhorov",
};

function answering(answers: { row?: unknown; reactions?: unknown; credits?: unknown; status?: number }) {
  const asked: string[] = [];
  const fetchImpl = (async (input: RequestInfo | URL) => {
    const address = String(input);
    asked.push(address);
    const body = address.includes("get_bok_reactions") ? answers.reactions : address.includes("get_bok_music_credits") ? answers.credits : answers.row;
    return new Response(JSON.stringify(body ?? null), { status: address.includes("/rpc/") && body === undefined ? 404 : answers.status ?? 200 });
  }) as typeof fetch;
  return { asked, options: { url: "https://example.test", key: "key", fetchImpl } };
}

describe("the bok a link brings with the page", () => {
  it("comes whole: text, totals, address and music", async () => {
    const { options, asked } = answering({ row: [row], reactions: [{ id, likes: 4, comments: 2 }], credits: { [id]: "Анна" } });
    const arrived = await loadArrivedBok(id, options);
    expect(arrived).toMatchObject({ slug: "kosa-prokhorov", musicBy: "Анна", story: { id, title: "коса", body: "строка\nстрока", likes: 4, commentsCount: 2, coverVersion: 3 } });
    expect(asked.find((address) => address.includes("published_boks"))).toContain(`id=eq.${id}`);
  });

  it("does without the totals and the credit", async () => {
    const arrived = await loadArrivedBok(id, answering({ row: [row] }).options);
    expect(arrived?.story.likes).toBe(0);
    expect(arrived).not.toHaveProperty("musicBy");
  });

  it("leaves the rest to the browser: no such bok, a refusal, a slug nothing has", async () => {
    expect(await loadArrivedBok(id, answering({ row: [] }).options)).toBeNull();
    expect(await loadArrivedBok(id, answering({ row: [row], status: 500 }).options)).toBeNull();
    const { options, asked } = answering({ row: [row] });
    expect(await loadArrivedBok("no-such-bok", options)).toBeNull();
    expect(asked).toEqual([]);
  });
});
