/**
 * One click off a letter from its footer, no sign-in (docs/notifications.md).
 *
 * GET shows a page with one button: mail scanners open every link in a letter,
 * and a GET that unsubscribed would switch letters off nobody asked to stop.
 * POST switches the letter off: the button, and mail clients' own
 * "Unsubscribe" (RFC 8058, `List-Unsubscribe-Post`).
 */
import { escapeHtml } from "@/lib/boks/notifications/email-layout";
import { unsubscribePage, unsubscribeParts, type UnsubscribePart } from "@/lib/boks/notifications/unsubscribe";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseApiKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const restBase = () => globalThis.process?.env?.BOKS_INTERNAL_REST_URL || `${supabaseUrl}/rest/v1`;

const tokenPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function read(request: Request) {
  const query = new URL(request.url).searchParams;
  const token = query.get("t") ?? "";
  const part = (query.get("k") ?? "all") as UnsubscribePart;
  if (!tokenPattern.test(token) || !unsubscribeParts.includes(part)) return null;
  return { token, part };
}

function html(status: number, body: string) {
  return new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

export async function GET(request: Request) {
  const asked = read(request);
  if (!asked) return html(400, unsubscribePage({ state: "invalid" }));
  const action = `/api/notifications/unsubscribe?t=${escapeHtml(asked.token)}&k=${asked.part}`;
  return html(200, unsubscribePage({ state: "ask", part: asked.part, action }));
}

export async function POST(request: Request) {
  const asked = read(request);
  if (!asked) return html(400, unsubscribePage({ state: "invalid" }));
  if (!supabaseUrl || !supabaseApiKey) return html(503, unsubscribePage({ state: "failed" }));
  try {
    const response = await fetch(`${restBase()}/rpc/boks_unsubscribe_letter`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: supabaseApiKey, Authorization: `Bearer ${supabaseApiKey}` },
      body: JSON.stringify({ p_token: asked.token, p_kind: asked.part }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return html(502, unsubscribePage({ state: "failed" }));
    const done = (await response.json()) === true;
    return html(done ? 200 : 404, unsubscribePage({ state: done ? "done" : "invalid", part: asked.part }));
  } catch {
    return html(502, unsubscribePage({ state: "failed" }));
  }
}
