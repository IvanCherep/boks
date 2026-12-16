import type { CardNetwork } from "./model";

/**
 * "Paste a list" in the визитка editor: a list of links as authors keep it
 * (a bibliography with dates and outlets, a "Соцсети:" block, bare links one
 * per line, Markdown) read into channels and materials. The designer's
 * `link-intake.js` (Boks-Author-Desk-2026-12-16), typed. Nothing is saved
 * from here: the editor shows the rows for the author to check first.
 */

export type ParsedLink = {
  url: string;
  title: string;
  destination: "channel" | "material";
  network: CardNetwork;
  source: string;
  date?: string;
  person?: string;
  description?: string;
};

const platforms: Record<string, Exclude<CardNetwork, "web">> = {
  "t.me": "telegram",
  "telegram.me": "telegram",
  "max.ru": "max",
  "instagram.com": "instagram",
  "facebook.com": "facebook",
  "fb.com": "facebook",
  "threads.net": "threads",
  "threads.com": "threads",
  "vk.com": "vk",
  "vk.ru": "vk",
};

export const networkNames: Record<Exclude<CardNetwork, "web">, { ru: string; en: string }> = {
  telegram: { ru: "Telegram", en: "Telegram" },
  instagram: { ru: "Instagram", en: "Instagram" },
  facebook: { ru: "Facebook", en: "Facebook" },
  threads: { ru: "Threads", en: "Threads" },
  max: { ru: "MAX", en: "MAX" },
  vk: { ru: "ВКонтакте", en: "VK" },
};

const reserved: Record<Exclude<CardNetwork, "web">, string> = {
  telegram: "share proxy socks iv s c addstickers addemoji addlist setlanguage confirmphone login invoice gift premium boost contact bg",
  max: "join share help legal settings",
  instagram: "p reels reel tv stories explore accounts direct about developer developers directory api challenge share",
  facebook:
    "share sharer sharer.php sh story.php permalink.php photo.php photo photos watch reels reel groups events market marketplace pages posts help login settings gaming videos",
  threads: "explore search login activity settings media intent",
  vk: "feed login join share share.php away away.php im friends search music video clips groups apps settings write",
};

function cleanPaste(text: string) {
  return String(text ?? "")
    .replace(/\\([.:/()_&?=#-])/g, "$1")
    .replace(/\\(?=\s*$)/gm, "")
    .replace(/\r\n?/g, "\n")
    .replace(/(https?:\/\/[^\s/?#]+\.)[ \t]*\n\s*(?=[a-zа-яё]{2,24}\/)/gi, "$1")
    .replace(/([,;])(?=https?:\/\/)/gi, "$1 ")
    .trim();
}

function stripDelimiters(value: string) {
  let raw = value.replace(/^[<(]+|[>"».,;!]+$/g, "");
  for (const [open, close] of [
    ["(", ")"],
    ["[", "]"],
  ]) {
    while (raw.endsWith(close) && raw.split(close).length > raw.split(open).length) raw = raw.slice(0, -1);
  }
  return raw;
}

function webUrl(value: string): URL | null {
  const raw = stripDelimiters(cleanPaste(value));
  if (!raw || /[\s\\<>"\u0000-\u001f]/.test(raw)) return null;
  if (!/^https?:\/\//i.test(raw) && !/^(?:[\p{L}\d-]+\.)+[\p{L}][\p{L}\d-]+(?::\d+)?(?:[/?#]|$)/u.test(raw)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!url.hostname.includes(".") || url.username || url.password || !/^https?:$/.test(url.protocol)) return null;
    return url;
  } catch {
    return null;
  }
}

const hostOf = (url: URL) => url.hostname.toLowerCase().replace(/^www\./, "");

function networkOfUrl(url: URL): Exclude<CardNetwork, "web"> | "" {
  const host = hostOf(url);
  return platforms[host] || (/^m\.(vk\.com|vk\.ru|facebook\.com)$/i.test(host) ? platforms[host.slice(2)] : "") || "";
}

/** Whether an address is a profile (a channel) rather than one post on the network. */
function profilePath(url: URL, network: Exclude<CardNetwork, "web"> | "") {
  const parts = url.pathname.split("/").filter(Boolean);
  if (!network || !parts.length) return false;
  const [first, second] = parts;
  const key = first.toLowerCase();
  if (network === "telegram") {
    if ((first === "joinchat" && parts.length === 2) || (/^\+[\w-]+$/.test(first) && parts.length === 1)) return true;
    if (url.searchParams.has("start") || url.searchParams.has("startapp") || url.searchParams.has("post")) return false;
  }
  if (network === "max" && first === "join" && parts.length === 2) return /^[\w-]+$/.test(second);
  if (network === "facebook" && first === "profile.php") return parts.length === 1 && /^\d+$/.test(url.searchParams.get("id") || "");
  if (network === "threads") return parts.length === 1 && /^@[\w.]+$/.test(first);
  if (parts.length !== 1 || reserved[network].split(" ").includes(key)) return false;
  if (network === "vk" && (/^(wall|video|photo|album|clip|audio|topic|market|story|poll|doc)-?\d/i.test(first) || url.searchParams.has("w") || url.searchParams.has("z")))
    return false;
  return /^@?[\w.-]+$/.test(first) && !/\.php$/i.test(first);
}

/** A title made from a readable address tail (`/o-chyom-mogut-rasskazat-veshhi`). */
function humanSlug(url: URL) {
  const tail = url.pathname.split("/").filter(Boolean).pop() || "";
  let slug: string;
  try {
    slug = decodeURIComponent(tail);
  } catch {
    return "";
  }
  if (/\.(php|aspx?)$/i.test(slug)) return "";
  slug = slug.replace(/\.html?$/i, "");
  if (/[-_]/.test(slug) && /^[\p{L}\p{N}][\p{L}\p{N}\s_–-]+$/u.test(slug) && !/^\w*-?\d+[_-]\d+/i.test(slug)) {
    const words = slug.replace(/[-_]+/g, " ").trim();
    if (words.length > 5 && words.length < 130) return words.charAt(0).toLocaleUpperCase() + words.slice(1);
  }
  return "";
}

/** One address read: where it goes (a channel or a material), its network and a first title. */
export function inferLink(value: string, language: "ru" | "en" = "ru"): ParsedLink | null {
  const url = webUrl(value);
  if (!url) return null;
  const network = networkOfUrl(url);
  const channel = profilePath(url, network);
  const source = network ? networkNames[network][language] : hostOf(url);
  const title = channel ? source : humanSlug(url) || source;
  return { url: url.href, title, destination: channel ? "channel" : "material", network: network || "web", source };
}

const tokenPattern =
  /(?<![\p{L}\p{N}_@./-])(?:https?:\/\/[^\s<>"«»]+|(?:[\p{L}\p{N}-]+\.)+(?:[\p{L}]{2,24}|xn--[a-z\d-]+)(?::\d+)?(?:[/?#][^\s<>"«»]*)?)(?![\p{L}\p{N}_@-])/giu;
const datePattern = /^(?:(\d{1,2})[./-](\d{1,2})[./-](\d{4})|(\d{4})-(\d{2})-(\d{2}))$/;
const quotes = /^[«“„"].+[»”"](?:[.,!?…])?$/u;
const genreStart = (text: string) =>
  /^(рецензия|репортаж|подборка|интервью|новость|очерк|анонс|биография|творческая биография|публикация|презентация|список|видео|аудио|фоторепортаж|пост-релиз)(?=$|[\s:.,–—-])/iu.test(
    text
  );

function readDate(line: string): string | null {
  const match = datePattern.exec(line);
  if (!match) return null;
  const y = Number(match[3] || match[4]);
  const m = Number(match[2] || match[5]);
  const d = Number(match[1] || match[6]);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (y < 1000 || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return "";
  return date.toISOString().slice(0, 10);
}

type Metadata = { date?: string; source?: string; person?: string; title?: string; description?: string };

function extractMetadata(lines: string[], date: string): Metadata {
  const copy = lines.filter(Boolean).slice();
  let source: string | undefined;
  let person: string | undefined;
  if (date && copy.length > 1 && !genreStart(copy[0]) && !quotes.test(copy[0])) {
    if (copy.length >= 3 || genreStart(copy[1]) || quotes.test(copy[1])) source = copy.shift();
    const second = copy[0]?.replace(/^\((.+)\)$/, "$1");
    if (source && copy.length >= 2 && /^[\p{Lu}][\p{Ll}-]+(?: [\p{Lu}][\p{Ll}-]+){1,2}$/u.test(second) && !genreStart(second)) person = copy.shift();
  }
  const titleIndex = copy.findIndex((line) => quotes.test(line));
  const title = titleIndex >= 0 ? copy.splice(titleIndex, 1)[0] : copy.shift();
  const found: Metadata = { date, source, person, title, description: copy.join(" · ") };
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value)) as Metadata;
}

function cleanLabel(line: string) {
  return line
    .trim()
    .replace(/^[-*•]\s+|^\d+\)\s+/, "")
    .replace(/^\[(.*)\]\($/, "$1")
    .replace(/^[,;|)\s]+|[\s:|–—(]+$/gu, "")
    .trim();
}

/** Every link in a pasted text, in order, with what the lines around it say about it. */
export function parseLinkList(text: string, language: "ru" | "en" = "ru"): ParsedLink[] {
  const lines = cleanPaste(text).split("\n");
  const result: ParsedLink[] = [];
  let context: string[] = [];
  let date = "";
  let scope = "";
  let previous: Metadata | null = null;
  let timecode = "";
  for (const textLine of lines) {
    const line = textLine.trim();
    if (!line) continue;
    if (/^\d{1,2}:\d{2}$/.test(line)) {
      timecode = line;
      continue;
    }
    const nextDate = readDate(line);
    if (nextDate !== null) {
      date = nextDate;
      context = [];
      previous = null;
      timecode = "";
      scope = "bibliography";
      continue;
    }
    if (/^(соцсети|социальные сети|мои каналы|socials|social media|channels)\s*:?$/i.test(line)) {
      scope = "channels";
      date = "";
      context = [];
      previous = null;
      continue;
    }
    if (/^(публикации|материалы|publications|materials)\s*:?$/i.test(line)) {
      scope = "bibliography";
      date = "";
      context = [];
      previous = null;
      continue;
    }
    const matches = Array.from(line.matchAll(tokenPattern)).filter((match) => {
      // A publisher's printed name (e.g. «Ревизор.ру») can look like a bare web address.
      if (date && /^[\p{Lu}][\p{L}\p{N}.-]+$/u.test(match[0])) return false;
      return !/(?:javascript:|mailto:|ftp:|data:|\/\/)$/i.test(line.slice(0, match.index));
    });
    if (!matches.length) {
      if (previous) {
        previous = null;
        context = [];
        date = "";
      }
      const label = cleanLabel(line);
      if (label) context.push(label);
      continue;
    }
    const metadata = extractMetadata(context, date);
    let cursor = 0;
    for (const match of matches) {
      const item = inferLink(match[0], language);
      let inline = cleanLabel(line.slice(cursor, match.index));
      cursor = (match.index ?? 0) + match[0].length;
      // "12.03.2026 Title https://…": a date at the start of the link's own line is its date.
      let inlineDate = "";
      const lead = /^(\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{4}-\d{2}-\d{2})(?:[\s,:–—-]+|$)/u.exec(inline);
      if (lead && readDate(lead[1])) {
        inlineDate = readDate(lead[1]) ?? "";
        inline = inline.slice(lead[0].length).trim();
      }
      if (!item) continue;
      // A profile listed as a source for an article is not necessarily the author's own profile.
      const incidental = item.destination === "channel" && scope === "bibliography";
      if (incidental) item.destination = "material";
      if (scope === "channels") item.destination = "channel";
      const inherited: Metadata = context.length || !previous ? metadata : incidental ? {} : previous;
      const note = timecode ? [inherited.description, timecode].filter(Boolean).join(" · ") : "";
      result.push({
        ...item,
        ...inherited,
        ...(inline ? { title: inline } : {}),
        ...(inlineDate ? { date: inlineDate } : {}),
        ...(note ? { description: note } : {}),
      } as ParsedLink);
      timecode = "";
    }
    previous = date ? (context.length || !previous ? metadata : previous) : null;
    context = [];
  }
  return result;
}
