import type { ArrivedBok } from "@/lib/boks/reader-arrival";
import { publicRpc, type RpcOptions } from "@/lib/boks/author-preview";
import { mapSupabaseReelToStory, publishedReelColumns, type SupabaseReelRow } from "@/lib/boks/supabase-reels";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * The bok a link names, whole, for the page to arrive with it on screen
 * (ADR 0021). The browser used to ask for it last: after the session, the
 * feed and the account, a second or more on the loading screen.
 *
 * What anybody may read: `published_boks`, the public totals and the music
 * credit. One try within `timeoutMs`; null leaves the bok to the browser,
 * which asks the way it always has and says so when there is no such bok.
 */
export async function loadArrivedBok(id: string, options: RpcOptions = {}): Promise<ArrivedBok | null> {
  const url = options.url ?? (import.meta.env.VITE_SUPABASE_URL as string | undefined);
  const key = options.key ?? (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined);
  if (!url || !key || !uuid.test(id)) return null;
  const bounded = { ...options, timeoutMs: options.timeoutMs ?? 1200 };
  const [row, reactions, credits] = await Promise.all([
    publishedRow(id, url, key, bounded),
    publicRpc<{ id: string; likes: number; comments: number }[]>("get_bok_reactions", { p_reel_ids: [id] }, bounded),
    publicRpc<unknown>("get_bok_music_credits", {}, bounded),
  ]);
  if (!row || !row.text?.trim()) return null;
  const totals = Array.isArray(reactions) ? reactions.find((entry) => entry.id === row.id) : null;
  const musicBy = creditFor(credits, row.id);
  return {
    story: mapSupabaseReelToStory({ ...row, likes_count: Number(totals?.likes) || 0, comments_count: Number(totals?.comments) || 0 }),
    slug: typeof row.slug === "string" && row.slug ? row.slug : null,
    ...(musicBy ? { musicBy } : {}),
  };
}

type ArrivalRow = SupabaseReelRow & { slug?: string | null };

async function publishedRow(id: string, url: string, key: string, options: RpcOptions & { timeoutMs: number }): Promise<ArrivalRow | null> {
  const restBase = options.url ? `${url}/rest/v1` : (globalThis.process?.env?.BOKS_INTERNAL_REST_URL || `${url}/rest/v1`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);
  try {
    const response = await (options.fetchImpl ?? fetch)(`${restBase}/published_boks?id=eq.${id.toLowerCase()}&select=${publishedReelColumns},slug&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const rows = (await response.json()) as ArrivalRow[];
    return Array.isArray(rows) ? rows[0] ?? null : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** `get_bok_music_credits` answers with an object of credits by bok id. */
function creditFor(credits: unknown, id: string): string | null {
  if (!credits || typeof credits !== "object") return null;
  const credit = (credits as Record<string, unknown>)[id];
  return typeof credit === "string" && credit.trim() ? credit : null;
}
