import type { AuthorPageIdentity, Story } from "@/components/boks/client-types";

/**
 * What an address asks the reader to open, known on the server and drawn from
 * the first paint (2026-12-19, `docs/adr/0020-addresses-open-their-own-page.md`).
 *
 * `/@handle`, `/r/<handle>` and `/b/<slug>` used to be pages of their own that
 * sent the browser on to `/?author=…`: a "Opening…" page, then the home page
 * or somebody else's bok, then what was asked for. Now each renders the reader
 * with its arrival, and the old `/?author=`, `/?reader=` and `/?bok=` links
 * name the same thing.
 */
export type ReaderArrival =
  /** `arrived`: the bok itself, read on the server; without it the browser asks for it. */
  | { kind: "bok"; id: string; arrived?: ArrivedBok }
  /** `page`: the author's name and photo, read on the server, so the page opens dressed. */
  | { kind: "author"; handle: string; page?: AuthorPageIdentity | null }
  | { kind: "reader"; handle: string }
  /** A letter's link into You or the reader's own page: what opens depends on who is asking. */
  | { kind: "account" }
  /** `/start`: the introduction to boks over the home page (docs/onboarding.md). */
  | { kind: "introduction" };

/** A bok that came with the page (`lib/boks/arrival-story.ts`). */
export type ArrivedBok = { story: Story; slug: string | null; musicBy?: string };

type SearchParams = Record<string, string | string[] | undefined>;

/** The same, from the address of the home page: links sent before, and the letters'. */
export function arrivalFromSearch(params: SearchParams): ReaderArrival | null {
  const value = (key: string) => {
    const raw = params[key];
    return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
  };
  const bare = (key: string) => value(key).replace(/^@+/, "").toLowerCase();
  if (value("bok")) return { kind: "bok", id: value("bok") };
  if (bare("author")) return { kind: "author", handle: bare("author") };
  if (bare("reader")) return { kind: "reader", handle: bare("reader") };
  if (value("settings") === "notifications" || value("cabinet") === "me") return { kind: "account" };
  return null;
}
