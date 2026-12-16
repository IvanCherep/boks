/**
 * An author's визитка (business card), `docs/author-card.md`: what the
 * database answers (`20261217100000_boks_author_cards.sql`), read into plain
 * values, and the rules the card page, the materials page, the link card and
 * the editor share. Nothing here talks to the network.
 */

export const cardNetworks = ["telegram", "instagram", "vk", "max", "threads", "facebook", "web"] as const;
export type CardNetwork = (typeof cardNetworks)[number];

export type CardChannel = {
  id: string;
  network: CardNetwork;
  url: string;
  label: string | null;
  version: number;
};

export type CardLink = { url: string; label: string | null };

export type CardMaterial = {
  id: string;
  title: string;
  url: string;
  label: string | null;
  description: string | null;
  source: string | null;
  person: string | null;
  /** `YYYY-MM-DD`. */
  date: string | null;
  /** Where else the same piece is. */
  links: CardLink[];
  onCard: boolean;
  /** The cover's version, or null when there is none. */
  cover: number | null;
  version: number;
};

/** The card as readers see it (`get_boks_author_card`). */
export type AuthorCard = {
  handle: string;
  name: string | null;
  photoVersion: number | null;
  channels: Omit<CardChannel, "id" | "version">[];
  picks: CardMaterial[];
  /** How many materials there are in all. */
  materials: number;
};

/** Every material, for the materials page (`get_boks_author_card_materials`). */
export type AuthorCardMaterials = {
  handle: string;
  name: string | null;
  photoVersion: number | null;
  materials: CardMaterial[];
};

/** At most this many materials show on the card itself (the database says so too). */
export const cardPicksLimit = 3;
export const cardChannelsLimit = 12;
export const cardMaterialsLimit = 300;
/** Materials drawn at a time on the materials page and in the editor. */
export const cardPageSize = 50;

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);
const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

export function channelFrom(value: unknown): CardChannel | null {
  const raw = record(value);
  if (!raw) return null;
  const network = raw.network as CardNetwork;
  const url = text(raw.url);
  if (!cardNetworks.includes(network) || !url || !webAddress(url)) return null;
  return { id: typeof raw.id === "string" ? raw.id : "", network, url, label: text(raw.label), version: count(raw.version) ?? 0 };
}

export function materialFrom(value: unknown): CardMaterial | null {
  const raw = record(value);
  if (!raw) return null;
  const id = typeof raw.id === "string" && uuid.test(raw.id) ? raw.id : null;
  const title = text(raw.title);
  const url = text(raw.url);
  if (!id || !title || !url || !webAddress(url)) return null;
  const date = typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : null;
  return {
    id,
    title,
    url,
    label: text(raw.label),
    description: text(raw.description),
    source: text(raw.source),
    person: text(raw.person),
    date,
    links: (Array.isArray(raw.links) ? raw.links : [])
      .map((link) => record(link))
      .filter((link): link is Record<string, unknown> => Boolean(link && typeof link.url === "string" && webAddress(link.url)))
      .map((link) => ({ url: link.url as string, label: text(link.label) })),
    onCard: raw.onCard === true,
    cover: count(raw.cover),
    version: count(raw.version) ?? 0,
  };
}

const list = <T>(value: unknown, read: (item: unknown) => T | null) =>
  (Array.isArray(value) ? value : []).map(read).filter((item): item is T => item !== null);

export function authorCardFrom(value: unknown): AuthorCard | null {
  const raw = record(value);
  const handle = raw && text(raw.handle);
  if (!raw || !handle) return null;
  return {
    handle,
    name: text(raw.name),
    photoVersion: count(raw.photoVersion),
    channels: list(raw.channels, channelFrom).map(({ network, url, label }) => ({ network, url, label })),
    picks: list(raw.picks, materialFrom).slice(0, cardPicksLimit),
    materials: count(raw.materials) ?? 0,
  };
}

export function authorCardMaterialsFrom(value: unknown): AuthorCardMaterials | null {
  const raw = record(value);
  const handle = raw && text(raw.handle);
  if (!raw || !handle) return null;
  return { handle, name: text(raw.name), photoVersion: count(raw.photoVersion), materials: list(raw.materials, materialFrom) };
}

// ------------------------------------------------------------------ addresses

const bare = (handle: string) => encodeURIComponent(handle.replace(/^@+/, ""));
/** `/@prokhorov/card`: the визитка. */
export const cardPath = (handle: string) => `/@${bare(handle)}/card`;
/** `/@prokhorov/card/materials`: every material. */
export const cardMaterialsPath = (handle: string) => `/@${bare(handle)}/card/materials`;
/** A material's cover; the version in the address lets it be kept for good. */
export const cardCoverPath = (material: Pick<CardMaterial, "id" | "cover">) =>
  material.cover && uuid.test(material.id) ? `/card-covers/${material.id}?v=${material.cover}` : null;
/** Bump with any change to how the link picture is drawn (`card-image.tsx`): part of its address, so messengers fetch it again. */
export const cardImageTemplate = "card-3";
/**
 * The card's link picture (`card-image.tsx`), 1200 x 630, in the page's
 * language; served by the app itself (the `/@` address has no files). One
 * parameter, `v=<key>-<language>`: the link-preview worker escapes an `&` in
 * og:image a second time.
 */
export const cardImagePath = (handle: string, key: string, language: "ru" | "en") =>
  `/a/${bare(handle)}/card/card.jpg?v=${encodeURIComponent(`${key}-${language}`)}`;

/** The language a link picture's address asks for (`cardImagePath`; `l=en` from the first release too). */
export function cardImageLanguage(search: URLSearchParams): "ru" | "en" {
  return search.get("l") === "en" || (search.get("v") ?? "").endsWith("-en") ? "en" : "ru";
}

/** What the card page prints under the name: the author page's address, without the scheme. */
export const cardAddress = (handle: string) => `tryboks.com/@${handle.replace(/^@+/, "")}`;

/** A web address a reader may open: http or https, a host, no credentials. */
export function webAddress(value: string): URL | null {
  if (!/^https?:\/\//i.test(value)) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || !url.hostname.includes(".")) return null;
    return url;
  } catch {
    return null;
  }
}

const networkHosts: Record<Exclude<CardNetwork, "web">, string[]> = {
  telegram: ["t.me", "telegram.me"],
  instagram: ["instagram.com"],
  vk: ["vk.com", "vk.ru"],
  max: ["max.ru"],
  threads: ["threads.com", "threads.net"],
  facebook: ["facebook.com", "fb.com"],
};

const hostOf = (url: URL) => url.hostname.toLowerCase().replace(/^(?:www|m)\./, "");

/** The network an address belongs to, by its host; `web` for any other site. */
export function networkOf(value: string): CardNetwork {
  const url = webAddress(value);
  if (!url) return "web";
  const host = hostOf(url);
  for (const [network, hosts] of Object.entries(networkHosts)) if (hosts.includes(host)) return network as CardNetwork;
  return "web";
}

/**
 * The address a channel opens, or null when it is not safe to open: a
 * network's link must be https on that network's own host, and not a share
 * dialog; a site may be http or https.
 */
export function channelHref(channel: Pick<CardChannel, "network" | "url">): string | null {
  const url = webAddress(channel.url);
  if (!url) return null;
  if (channel.network === "web") return url.href;
  const path = url.pathname.replace(/\/+$/, "");
  if (url.protocol !== "https:" || !networkHosts[channel.network].includes(hostOf(url)) || !path) return null;
  if (/^\/(share(?:\.php|\/|$)|sharer(?:\/|$))/.test(path)) return null;
  return url.href;
}

/**
 * An address as compared for duplicates: the way the author would call two
 * links "the same" (no scheme, no www, no trailing slash or tracking tail).
 * Kept close to `boks_card_url_key`, which has the last word.
 */
export function linkKey(value: string): string {
  const url = webAddress(value.trim());
  if (!url) return value.trim().toLowerCase();
  const params = new URLSearchParams(url.search);
  for (const key of [...params.keys()]) if (/^(utm_.+|fbclid|gclid|yclid|igshid|igsh)$/i.test(key)) params.delete(key);
  const query = params.toString();
  const path = url.pathname.replace(/\/+$/, "");
  return `${url.hostname.replace(/^(?:www|m)\./i, "")}${url.port ? `:${url.port}` : ""}${path}${query ? `?${query}` : ""}${url.hash}`.toLowerCase();
}

// ------------------------------------------------------------------ the printed name

/**
 * The name as printed on the card: two balanced lines (a long name of three
 * words or more flows as one), and its size in container units, so the
 * longest line fills the card's width (the designer's `renderName`).
 */
export function cardNameLayout(name: string): { lines: string[]; size: number } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { lines: [], size: 11.9 };
  const longest = (at: number) => Math.max(words.slice(0, at).join(" ").length, words.slice(at).join(" ").length);
  let split = 1;
  for (let index = 2; index < words.length; index += 1) if (longest(index) < longest(split)) split = index;
  const flowing = name.length > 32 && words.length > 2;
  const lines = flowing ? [words.join(" ")] : [words.slice(0, split).join(" "), words.slice(split).join(" ")].filter(Boolean);
  const longestLine = Math.max(...lines.map((line) => [...line].length));
  const size = flowing ? Math.max(5, Math.min(8.5, 320 / name.length)) : Math.max(5, Math.min(11.9, 143 / longestLine));
  return { lines, size: Math.round(size * 1000) / 1000 };
}

// ------------------------------------------------------------------ a material in a list

/** The site a material comes from, when the author named none: its host. */
export function materialSource(material: Pick<CardMaterial, "source" | "url">) {
  return material.source || webAddress(material.url)?.hostname.replace(/^www\./, "") || "";
}

/** What a list row shows besides the title: the label and date line, the credit, and a placeholder cover's letters and tone. */
export function materialDisplay(material: Pick<CardMaterial, "label" | "date" | "person" | "source" | "url" | "title">, language: string) {
  const date = material.date ? new Date(`${material.date}T12:00:00Z`) : null;
  const dateLabel =
    date && Number.isFinite(date.getTime())
      ? new Intl.DateTimeFormat(language, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date)
      : "";
  const source = materialSource(material);
  const coverText = material.source || material.label || material.title || "";
  const words = coverText.match(/[\p{L}\p{N}]+/gu) ?? [];
  let hash = 0;
  for (const character of coverText) hash += character.codePointAt(0) ?? 0;
  return {
    dateLabel,
    meta: [material.label, dateLabel].filter(Boolean).join(" · "),
    credit: [material.person, source].filter(Boolean).join(" · "),
    initials: (words.slice(0, 2).map((word) => [...word][0]).join("") || "·").toUpperCase(),
    tone: hash % 5,
  };
}

/** Search text for a material: every field a reader might type, ё as е. */
export function materialSearchText(material: CardMaterial) {
  return normalizeSearch(
    [material.title, material.description, material.label, material.person, materialSource(material), ...material.links.map((link) => link.label)].filter(Boolean).join(" ")
  );
}

export const normalizeSearch = (value: string) => value.trim().toLowerCase().replaceAll("ё", "е");

/** The card's version for its link picture's address: changes with anything drawn on it. */
export function cardImageKey(card: { handle: string; name: string | null }) {
  let hash = 5381;
  for (const character of `${cardImageTemplate}\n${card.handle}\n${card.name ?? ""}`) hash = ((hash << 5) + hash + (character.codePointAt(0) ?? 0)) >>> 0;
  return hash.toString(36);
}
