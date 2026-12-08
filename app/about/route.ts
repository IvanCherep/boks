/**
 * «О проекте»: the team's one-page story (mission, story, team, a panorama of
 * authors and Series covers), at /about, linked from «О boks» in settings and
 * from the letter to authors.
 *
 * The page is a self-contained HTML file (fonts and pictures inline, no
 * scripts) that is not in this repository: it carries living authors' covers
 * and the repository is public (`docs/link-only-pieces.md`). It lives on the
 * server in the link-only store, `/opt/boks/link-only/site/boks-o-proekte.html`,
 * and is read through Caddy's internal port like the link-only pieces. To
 * replace it, copy a new file over that one; no release is needed.
 *
 * The English page (`site/boks-about-en.html`, the same page translated) is
 * served to an English interface; while it is missing, the Russian one is.
 */
import { uiLanguageFromRequest } from "@/lib/i18n/ui-language";

const files = { ru: "site/boks-o-proekte.html", en: "site/boks-about-en.html" } as const;

function plain(status: number, text: string) {
  return new Response(text, { status, headers: { "Cache-Control": "no-store" } });
}

async function read(base: string, file: string) {
  return fetch(`${base.replace(/\/+$/, "")}/${file}`, { signal: AbortSignal.timeout(10_000) });
}

export async function GET(request: Request) {
  const base = process.env.BOKS_LINK_ONLY_BASE_URL;
  if (!base) return plain(404, "Not found");
  const language = uiLanguageFromRequest(request.headers.get("cookie"), request.headers.get("accept-language"));

  let upstream: Response;
  try {
    upstream = await read(base, files[language]);
    if (upstream.status === 404 && language !== "ru") upstream = await read(base, files.ru);
  } catch {
    return plain(502, "Unavailable");
  }
  if (upstream.status === 404) return plain(404, "Not found");
  if (!upstream.ok) return plain(502, "Unavailable");

  const headers = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    // One address, two languages: a shared cache must not hand one reader's page to another.
    "Cache-Control": "private, max-age=600",
    Vary: "Cookie, Accept-Language",
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of ["Content-Length", "ETag", "Last-Modified"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(upstream.body, { status: 200, headers });
}
