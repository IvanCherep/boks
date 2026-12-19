import { useSyncExternalStore } from "react";
import { linkOnlyCover, linkOnlyFilePath } from "@/lib/boks/link-only";
import { authorPhotoPath } from "@/lib/boks/author/photo-path";
import { seriesSnapshot } from "@/components/boks/series/registry-snapshot";
import { readLatinNames, type LatinNames } from "@/lib/i18n/latin-name";

/**
 * Authors' own Series sections, read from the database (`get_boks_series_shelf_authors`,
 * 20261118170000) rather than registered in code.
 *
 * A page the team marked for the shelf puts its Series there the moment its
 * owner publishes them, in the owner's page order, above the sections in
 * `series-catalogue.ts`. Hiding a work takes it off at once. Pieces registered
 * in code win: this only adds what the code does not know.
 *
 * One small request per page view, made by the feed and the shelf; until it
 * answers (or when it fails) the site is exactly what the code registers.
 * Kept free of the catalogue's imports: `poems.ts` and `series-catalogue.ts`
 * both read it.
 */

export type LiveSeriesPiece = {
  storyId: string;
  format: "poem";
  language: string;
  title: string;
  author: string;
  cover: string;
  coverFocus: string;
  durationSeconds: number;
  scenes: number;
  moments: number;
  premieredOn: string;
  /** The link-only folder of its manifest. */
  token: string;
};

export type LiveSeriesSection = {
  /** `author-<handle>`: never one of the sections in code. */
  id: string;
  handle: string;
  name: string;
  photo: string | null;
  pieces: LiveSeriesPiece[];
};

type Row = {
  handle?: string;
  name?: string;
  photoVersion?: number | null;
  pieces?: {
    bokId?: string;
    title?: string;
    author?: string;
    language?: string;
    token?: string;
    publishedOn?: string;
    card?: { seconds?: number; scenes?: number; moments?: number; focus?: string };
  }[];
}[];

const tokenShape = /^[A-Za-z0-9_-]{22,64}$/;
const handleShape = /^[a-z][a-z0-9_]{2,23}$/i;

/** The answer, checked: nothing from it reaches a URL unless it has the expected shape. */
export function readLiveSeries(rows: unknown): LiveSeriesSection[] {
  if (!Array.isArray(rows)) return [];
  const sections: LiveSeriesSection[] = [];
  for (const row of rows as Row) {
    const handle = String(row?.handle ?? "");
    if (!handleShape.test(handle)) continue;
    const name = String(row?.name ?? "").trim() || `@${handle}`;
    const pieces: LiveSeriesPiece[] = [];
    for (const item of row?.pieces ?? []) {
      const storyId = String(item?.bokId ?? "");
      const token = String(item?.token ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(storyId) || !tokenShape.test(token)) continue;
      const card = item?.card ?? {};
      const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : 0);
      pieces.push({
        storyId,
        format: "poem",
        language: String(item?.language || "ru"),
        title: String(item?.title ?? ""),
        author: String(item?.author ?? name),
        cover: linkOnlyCover(token),
        coverFocus: typeof card.focus === "string" && /^[0-9. %a-z-]{1,40}$/i.test(card.focus) ? card.focus : "50% 40%",
        durationSeconds: count(card.seconds),
        scenes: count(card.scenes),
        moments: count(card.moments),
        premieredOn: /^\d{4}-\d{2}-\d{2}$/.test(String(item?.publishedOn ?? "")) ? String(item!.publishedOn) : "2000-01-01",
        token,
      });
    }
    if (pieces.length === 0) continue;
    const version = Number(row?.photoVersion);
    sections.push({
      id: `author-${handle.toLowerCase().replace(/_/g, "-")}`,
      handle,
      name,
      photo: Number.isInteger(version) && version > 0 ? authorPhotoPath(handle, version, "s") : null,
      pieces,
    });
  }
  return sections;
}

// ------------------------------------------------------- the Series registry

/**
 * A Series as the registry offers it (`get_boks_series_registry`,
 * 20261202100000): on the shelf today, with its card and its manifest. The
 * same shape as a piece in `series-catalogue.ts`, plus where its manifest is.
 */
export type RegistryPiece = {
  storyId: string;
  format: "poem" | "cinema";
  language: string;
  title: string;
  author: string;
  cover: string;
  coverFocus: string;
  durationSeconds: number;
  scenes: number;
  moments: number;
  premieredOn: string;
  /** A poem's manifest; none for cinema, which is still opened from code. */
  manifest: string | null;
};

/**
 * A section drawn above the shelf (`series_shelf_sections`): made by hand
 * with its own pieces and days (Halloween; a poet's section), or an author's
 * own section, placed. `position` orders the shelf from the top.
 */
export type RegistrySection = {
  id: string;
  title?: string;
  author?: { handle: string; name: string; photo: string | null };
  storyIds?: readonly string[];
  from: string;
  until?: string;
  position: number | null;
};

export type SeriesRegistry = {
  pieces: ReadonlyMap<string, RegistryPiece>;
  /** Boks whose Series the team hid: read as ordinary texts. */
  hidden: ReadonlySet<string>;
  sections: readonly RegistrySection[];
  /** Authors' names in Latin letters chosen by the team, for the English interface (`authorNameIn`). */
  latin?: LatinNames;
  /** A hidden Series' picture, still the bok's cover (`hiddenSeriesCoverFor`). */
  hiddenCovers?: ReadonlyMap<string, { cover: string; coverFocus: string }>;
};

const uuidShape = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const manifestShape = /^\/(?:l\/[A-Za-z0-9_-]{22,64}\/f|poetry\/[a-z0-9-]+)\/manifest\.json$/;
const coverShape = /^\/[A-Za-z0-9_./-]{3,160}$/;

const emptyRegistry: SeriesRegistry = { pieces: new Map(), hidden: new Set(), sections: [], latin: new Map() };
const dayShape = /^\d{4}-\d{2}-\d{2}$/;
const sectionShape = /^[a-z0-9-]{2,60}$/;

/** The answer, checked: nothing reaches a URL unless it has the expected shape. */
export function readSeriesRegistry(answer: unknown): SeriesRegistry {
  if (!answer || typeof answer !== "object") return emptyRegistry;
  const raw = answer as { pieces?: unknown; hidden?: unknown };
  const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : 0);
  const pieces = new Map<string, RegistryPiece>();
  for (const item of Array.isArray(raw.pieces) ? (raw.pieces as Record<string, unknown>[]) : []) {
    const storyId = String(item?.bokId ?? "");
    const format = item?.format === "cinema" ? "cinema" : item?.format === "poem" ? "poem" : null;
    const manifest = typeof item?.manifest === "string" && manifestShape.test(item.manifest) ? item.manifest : null;
    if (!uuidShape.test(storyId) || !format || (format === "poem" && !manifest)) continue;
    const cover = typeof item.cover === "string" && coverShape.test(item.cover) ? item.cover
      : manifest ? manifest.replace(/manifest\.json$/, "cover.webp") : "";
    pieces.set(storyId, {
      storyId,
      format,
      language: typeof item.language === "string" && /^[a-z]{2,3}$/.test(item.language) ? item.language : "ru",
      title: String(item.title ?? ""),
      author: String(item.author ?? ""),
      cover,
      coverFocus: typeof item.coverFocus === "string" && /^[0-9. %a-z-]{1,40}$/i.test(item.coverFocus) ? item.coverFocus : "50% 40%",
      durationSeconds: count(item.seconds),
      scenes: count(item.scenes),
      moments: count(item.moments),
      premieredOn: /^\d{4}-\d{2}-\d{2}$/.test(String(item.premieredOn ?? "")) ? String(item.premieredOn) : "2000-01-01",
      manifest,
    });
  }
  const hidden = new Set((Array.isArray(raw.hidden) ? raw.hidden : []).map(String).filter((id) => uuidShape.test(id)));
  for (const id of hidden) pieces.delete(id);
  const sections: RegistrySection[] = [];
  for (const item of Array.isArray((raw as { sections?: unknown }).sections) ? ((raw as { sections: Record<string, unknown>[] }).sections) : []) {
    const id = String(item?.id ?? "");
    if (!sectionShape.test(id)) continue;
    const author = item.author as { handle?: unknown; name?: unknown; photo?: unknown } | null | undefined;
    const handle = typeof author?.handle === "string" && handleShape.test(author.handle) ? author.handle : null;
    sections.push({
      id,
      title: typeof item.title === "string" && item.title.trim() ? item.title.trim() : undefined,
      author: handle ? {
        handle,
        name: typeof author?.name === "string" && author.name.trim() ? author.name.trim() : `@${handle}`,
        photo: typeof author?.photo === "string" && coverShape.test(author.photo) ? author.photo : null,
      } : undefined,
      storyIds: Array.isArray(item.storyIds) ? item.storyIds.map(String).filter((story) => uuidShape.test(story)) : undefined,
      from: dayShape.test(String(item.from ?? "")) ? String(item.from) : "2000-01-01",
      until: dayShape.test(String(item.until ?? "")) ? String(item.until) : undefined,
      position: typeof item.position === "number" && Number.isInteger(item.position) && item.position >= 0 ? item.position : null,
    });
  }
  const hiddenCovers = new Map<string, { cover: string; coverFocus: string }>();
  const kept = (raw as { hiddenCovers?: unknown }).hiddenCovers;
  if (kept && typeof kept === "object" && !Array.isArray(kept)) {
    for (const [storyId, value] of Object.entries(kept as Record<string, { cover?: unknown; coverFocus?: unknown } | null>)) {
      if (!hidden.has(storyId) || typeof value?.cover !== "string" || !coverShape.test(value.cover)) continue;
      const focus = typeof value.coverFocus === "string" && /^[0-9. %a-z-]{1,40}$/i.test(value.coverFocus) ? value.coverFocus : "50% 40%";
      hiddenCovers.set(storyId, { cover: value.cover, coverFocus: focus });
    }
  }
  return { pieces, hidden, sections, latin: readLatinNames((raw as { latin?: unknown }).latin), hiddenCovers };
}

/** What this build knew: the snapshot, until the live answer replaces it. */
const builtRegistry: SeriesRegistry = readSeriesRegistry(seriesSnapshot);
let registry: SeriesRegistry = builtRegistry;

/** Replaces what is known of the registry (the loader, and tests). Notifies with the next `setLiveSeries`. */
export function setSeriesRegistry(next: SeriesRegistry) {
  registry = next;
}

/** The whole registry as last answered: empty until then, and when it fails - the site is then what the code says. */
export function seriesRegistry(): SeriesRegistry {
  return registry;
}

/** Did the team hide this bok's Series? Then it opens, and is listed, as an ordinary text. */
export function isSeriesHidden(storyId: string | null | undefined): boolean {
  return Boolean(storyId && registry.hidden.has(storyId));
}

/** The picture of a Series the team hid: the bok reads as a text but keeps its cover. */
export function hiddenSeriesCoverFor(storyId: string | null | undefined): { cover: string; coverFocus: string } | null {
  return storyId ? (registry.hiddenCovers?.get(storyId) ?? null) : null;
}

export function registryPieceFor(storyId: string | null | undefined): RegistryPiece | null {
  return storyId ? (registry.pieces.get(storyId) ?? null) : null;
}

export function registryManifestFor(storyId: string): string | null {
  return registry.pieces.get(storyId)?.manifest ?? null;
}

// ------------------------------------------------------------------ the store

let sections: readonly LiveSeriesSection[] = [];
let byStory = new Map<string, LiveSeriesPiece>();
let status: "idle" | "loading" | "ready" | "failed" = "idle";
let request: Promise<readonly LiveSeriesSection[]> | null = null;
const listeners = new Set<() => void>();

/** Replaces what is known (the loader, and tests). */
export function setLiveSeries(next: readonly LiveSeriesSection[]) {
  sections = next;
  byStory = new Map(next.flatMap((section) => section.pieces.map((piece) => [piece.storyId, piece] as const)));
  status = "ready";
  for (const listener of listeners) listener();
}

export function liveSeriesSections(): readonly LiveSeriesSection[] {
  return sections;
}

export function liveSeriesPieceFor(storyId: string | null | undefined): LiveSeriesPiece | null {
  return storyId ? (byStory.get(storyId) ?? null) : null;
}

export function liveSeriesManifestFor(storyId: string): string | null {
  const piece = byStory.get(storyId);
  return piece ? linkOnlyFilePath(piece.token, "manifest.json") : null;
}

/** An author's portrait by @handle, when the shelf knows one: no request of its own. */
export function authorPortraitFor(handle: string | null | undefined): string | null {
  const wanted = handle?.replace(/^@/, "").toLowerCase();
  if (!wanted) return null;
  return sections.find((section) => section.handle.toLowerCase() === wanted)?.photo
    ?? registry.sections.find((section) => section.author?.handle.toLowerCase() === wanted)?.author?.photo
    ?? null;
}

/** Asks once per page view; a failure is retried by the next caller. */
export function loadLiveSeries(): Promise<readonly LiveSeriesSection[]> {
  if (status === "ready") return Promise.resolve(sections);
  request ??= (async () => {
    status = "loading";
    try {
      const { supabase } = await import("@/lib/boks/supabase-client");
      if (!supabase) {
        setLiveSeries([]);
        return sections;
      }
      // Both at once. The registry is an addition: if it does not answer, the
      // site is what the code and the authors' sections say, as before it.
      const [answer, offered] = await Promise.all([
        supabase.rpc("get_boks_series_shelf_authors"),
        supabase.rpc("get_boks_series_registry").then(
          (result) => result,
          () => ({ data: null, error: true })
        ),
      ]);
      if (answer.error) throw answer.error;
      // No answer: what this build knew stands.
      if (!offered.error) setSeriesRegistry(readSeriesRegistry(offered.data));
      setLiveSeries(readLiveSeries(answer.data));
      return sections;
    } catch {
      status = "failed";
      request = null;
      for (const listener of listeners) listener();
      return sections;
    }
  })();
  return request;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-renders when the sections arrive; `ready` is false until then. */
export function useLiveSeries(): { sections: readonly LiveSeriesSection[]; registry: SeriesRegistry; ready: boolean } {
  const current = useSyncExternalStore(subscribe, () => sections, () => sections);
  const offered = useSyncExternalStore(subscribe, () => registry, () => builtRegistry);
  const done = useSyncExternalStore(subscribe, () => status === "ready" || status === "failed", () => false);
  return { sections: current, registry: offered, ready: done };
}
