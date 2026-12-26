/**
 * Materials an author posts about their own work (`docs/story-kit.md`):
 * vertical pictures for stories and posts in the boks look - the picture
 * full bleed, the yellow ribbon with the word boks and its red knob coming in
 * from the left edge (no curtain since 2026-12-01: it hid the picture) - drawn in
 * the author's browser from what their page already shows. Nothing is drawn
 * on the server: a frame of a Series is WebP, which the image renderer there
 * cannot read, and a picture made here can go straight to the phone's share
 * sheet (Instagram, VK, Telegram stories) without a round trip.
 *
 * Every word on a card is the author's own: a title, a byline, lines of the
 * text (for a Series, only lines its recording reads), and the page's address.
 */
import { wrapPosterText } from "@/components/boks/share-card-export";

export type KitFormat = "story" | "post";

/** Stories (Instagram, VK, Telegram) are 9:16; a feed post is 4:5. */
export const kitSize: Record<KitFormat, { width: number; height: number }> = {
  story: { width: 1080, height: 1920 },
  post: { width: 1080, height: 1350 },
};

type Common = {
  format: KitFormat;
  /** The page's address as printed, `tryboks.com/@name`. */
  link: string;
};

type WorkCommon = {
  /** The small line that invites: "Read on boks". */
  invite: string;
};

/** A work as the page cards show it. */
export type PageWork = { title: string; cover: string | null; focus?: string };

export type KitCard = Common &
  (
    | (WorkCommon & {
        /** The cover full bleed, the ribbon above, the title below: a poster. */
        style: "poster";
        image: string | null;
        focus?: string;
        title: string;
        byline: string | null;
        /** A word above the title ("boks series"), or nothing. */
        kicker?: string | null;
      })
    | (WorkCommon & {
        /** A picture of the Series with the words it carries. */
        style: "frame";
        image: string;
        focus?: string;
        lines: string[];
        title: string;
        byline: string | null;
      })
    | (WorkCommon & {
        /** Lines of the text, set on paper. */
        style: "lines";
        image: string | null;
        focus?: string;
        lines: string[];
        title: string;
        byline: string | null;
      })
    | {
        /** The author's page as a portrait: their photo black and white, the name set as on the page. */
        style: "portrait";
        photo: string;
        focus?: string;
        name: string;
      }
    | {
        /** The author's page as a collection: one cover across the top, the name, three works numbered. */
        style: "shelf";
        name: string;
        items: PageWork[];
      }
    | {
        /** The author's page as covers on paper: the photo small, the name, three covers with their titles. */
        style: "author";
        photo: string | null;
        focus?: string;
        name: string;
        items: PageWork[];
      }
  );

const ink = "#f7f6ef";
const ground = "#1c242a";
const paper = "#f3ede2";
const paperInk = "#1f2b31";

const fontFiles = [
  ["KitTitle", "/share/fonts/boks-preview-serif-450.ttf"],
  ["KitSans", "/share/fonts/noto-sans.ttf"],
  ["KitItalic", "/share/fonts/source-serif-4-italic.ttf"],
] as const;

const stage = {
  word: "/share/curtain/stage/boks-ink.webp",
  puck: "/share/curtain/stage/puck.webp",
  paper: "/card/cotton-paper.png",
} as const;

let fontsReady: Promise<void> | undefined;

function loadFonts() {
  fontsReady ??= Promise.all(
    fontFiles.map(async ([family, url]) => {
      const face = new FontFace(family, `url(${url})`);
      document.fonts.add(await face.load());
    })
  )
    .then(() => undefined)
    .catch((error) => {
      fontsReady = undefined;
      throw error;
    });
  return fontsReady;
}

const images = new Map<string, Promise<HTMLImageElement | null>>();

/** An image of this origin, or null if it does not load: a card is drawn without it. */
export function loadKitImage(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  let pending = images.get(src);
  if (!pending) {
    pending = new Promise((resolve) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = src;
    });
    images.set(src, pending);
    // A failure is not remembered: the next card tries again.
    void pending.then((image) => { if (!image) images.delete(src); });
  }
  return pending;
}

type Stage = { word: HTMLImageElement | null; puck: HTMLImageElement | null };

async function loadStage(): Promise<Stage> {
  const [word, puck] = await Promise.all([stage.word, stage.puck].map(loadKitImage));
  return { word, puck };
}

type Ctx = CanvasRenderingContext2D;

function focusOf(focus: string | undefined) {
  const [x, y] = (focus ?? "50% 50%").split(/\s+/).map((part) => {
    const value = Number.parseFloat(part);
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value / 100)) : 0.5;
  });
  return { x: x ?? 0.5, y: y ?? 0.5 };
}

/**
 * An author's photo in the house black and white, as everywhere else on
 * boks (`filter: grayscale(1)` in the CSS): even a colour photo the author
 * uploaded goes onto a card in grey. Done by hand on the pixels, because
 * `context.filter` is missing in older Safari, where many authors make their
 * cards. A photo that cannot be read back (another origin) is left out
 * rather than drawn in colour.
 */
function housePhoto(image: HTMLImageElement): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || !canvas.width || !canvas.height) return null;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  try {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const grey = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      data[i] = data[i + 1] = data[i + 2] = grey;
    }
    context.putImageData(pixels, 0, 0);
    return canvas;
  } catch {
    return null;
  }
}

/** Draws an image to cover a box, moved within the room it has by `focus` (CSS object-position). */
function cover(context: Ctx, image: CanvasImageSource & { width: number; height: number }, x: number, y: number, width: number, height: number, focus?: string) {
  const scale = Math.max(width / image.width, height / image.height);
  const drawnWidth = image.width * scale;
  const drawnHeight = image.height * scale;
  const at = focusOf(focus);
  context.save();
  context.beginPath();
  context.rect(x, y, width, height);
  context.clip();
  context.drawImage(image, x - (drawnWidth - width) * at.x, y - (drawnHeight - height) * at.y, drawnWidth, drawnHeight);
  context.restore();
}

function fill(context: Ctx, style: string | CanvasGradient, x: number, y: number, width: number, height: number) {
  context.fillStyle = style;
  context.fillRect(x, y, width, height);
}

function vertical(context: Ctx, y0: number, y1: number, stops: [number, string][]) {
  const gradient = context.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

/** Where the ribbon sits at the top: below a story's progress bars and name, so nothing covers it. */
function topRibbon(story: boolean) {
  return { y: story ? 300 : 150, height: story ? 104 : 88, length: story ? 430 : 380 };
}

/**
 * The yellow ribbon from the left edge, flat, as the brand reference draws it
 * (`docs/brand/boks-ribbon.png`, `docs/brand/README.md`): a yellow band with a
 * rounded end, the word boks set right beside the red knob at that end. No
 * shadow: it lies on the picture, it does not stand on it. `height` is the
 * ribbon's; returns where it ends.
 */
export const ribbonColors = { band: "#ffe43b", knob: "#e44730", rim: "#c63a28", word: "#202a23" } as const;

function ribbon(context: Ctx, parts: Stage, y: number, length: number, height: number) {
  const top = y - height / 2;
  const radius = height / 2;
  context.save();
  context.fillStyle = ribbonColors.band;
  context.beginPath();
  // From beyond the left edge, so only the right end shows its rounding.
  context.moveTo(-radius, top);
  context.lineTo(length - radius, top);
  context.arc(length - radius, y, radius, -Math.PI / 2, Math.PI / 2);
  context.lineTo(-radius, top + height);
  context.closePath();
  context.fill();

  // The knob: 0.76 of the band's height, centred in its round end, with a thin darker rim.
  const knobRadius = height * 0.38;
  const knobX = length - radius;
  const rim = Math.max(1, height * 0.028);
  context.beginPath();
  context.arc(knobX, y, knobRadius - rim / 2, 0, Math.PI * 2);
  context.fillStyle = ribbonColors.knob;
  context.fill();
  context.lineWidth = rim;
  context.strokeStyle = ribbonColors.rim;
  context.stroke();

  // The word, 0.585 of the band's height, a third of the height short of the knob.
  const wordHeight = height * 0.585;
  const wordRight = knobX - knobRadius - height * 0.333;
  const wordTop = top + height * 0.167;
  if (parts.word) {
    const wordWidth = (parts.word.width / parts.word.height) * wordHeight;
    context.drawImage(tinted(parts.word, ribbonColors.word), wordRight - wordWidth, wordTop, wordWidth, wordHeight);
  } else {
    context.fillStyle = ribbonColors.word;
    context.font = `italic ${Math.round(height * 0.62)}px KitTitle, Georgia, serif`;
    context.textAlign = "right";
    context.textBaseline = "middle";
    context.fillText("boks", wordRight, y);
    context.textAlign = "left";
    context.textBaseline = "alphabetic";
  }
  context.restore();
  return length;
}

/** The wordmark in one ink: its shape, filled with `color`. */
function tinted(image: HTMLImageElement, color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const piece = canvas.getContext("2d");
  if (!piece) return image;
  piece.drawImage(image, 0, 0);
  piece.globalCompositeOperation = "source-in";
  piece.fillStyle = color;
  piece.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

type Fitted = { size: number; lines: string[] };

/** The largest size from `max` to `min` at which the text wraps into at most `maxLines` lines of `width`. */
export function fitText(context: Pick<Ctx, "font" | "measureText">, text: string, font: (size: number) => string, width: number, max: number, min: number, maxLines: number): Fitted {
  let size = max;
  let lines: string[] = [];
  // A size counts only if every word fits whole: «Киноискусство» at the largest
  // size came out as «Киноискусств / о». Cutting a word stays a last resort, at min.
  const words = text.split(/\s+/).filter(Boolean);
  for (; size >= min; size -= 2) {
    context.font = font(size);
    if (!words.every((word) => context.measureText(word).width <= width)) continue;
    lines = wrapPosterText(context, text, width);
    if (lines.length <= maxLines) return { size, lines };
  }
  context.font = font(min);
  lines = wrapPosterText(context, text, width);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[\s,.;:—–-]+$/u, "")}…`;
  }
  return { size: min, lines };
}

/**
 * Verse keeps its lines: each wraps on its own, and the size comes down until
 * the whole passage fits the box.
 */
function fitVerse(context: Ctx, verse: string[], font: (size: number) => string, width: number, height: number, max: number, min: number, leading: number) {
  // A line of verse broken in two reads as two lines: first look for a size that keeps every line whole.
  for (let size = max; size >= Math.max(min, Math.round(max * 0.62)); size -= 2) {
    context.font = font(size);
    if (verse.every((line) => context.measureText(line).width <= width) && verse.length * size * leading <= height) return { size, lines: verse.map((line) => line.trim()) };
  }
  for (let size = max; size >= min; size -= 2) {
    context.font = font(size);
    const lines = verse.flatMap((line) => (line.trim() ? wrapPosterText(context, line, width) : [""]));
    if (lines.length * size * leading <= height) return { size, lines };
  }
  context.font = font(min);
  const lines = verse.flatMap((line) => (line.trim() ? wrapPosterText(context, line, width) : [""]));
  const fits = Math.max(1, Math.floor(height / (min * leading)));
  if (lines.length > fits) {
    const kept = lines.slice(0, fits);
    kept[fits - 1] = `${kept[fits - 1].replace(/[\s,.;:—–-]+$/u, "")}…`;
    return { size: min, lines: kept };
  }
  return { size: min, lines };
}

function shadowed(context: Ctx, blur: number, alpha = 0.7) {
  context.shadowColor = `rgba(8,6,5,${alpha})`;
  context.shadowBlur = blur;
  context.shadowOffsetY = Math.round(blur / 3);
}

function plain(context: Ctx) {
  context.shadowColor = "transparent";
  context.shadowBlur = 0;
  context.shadowOffsetX = 0;
  context.shadowOffsetY = 0;
}

/** The invitation and the address at the foot of a card. */
function footer(context: Ctx, card: Common & WorkCommon, width: number, y: number, color: string, muted: string, align: CanvasTextAlign = "left", left = 96) {
  context.textAlign = align;
  const x = align === "center" ? width / 2 : left;
  context.fillStyle = muted;
  context.font = "34px KitSans, Arial, sans-serif";
  context.fillText(card.invite, x, y);
  context.fillStyle = color;
  context.font = "44px KitSans, Arial, sans-serif";
  context.fillText(card.link, x, y + 58);
  context.textAlign = "left";
}

/**
 * The words at the foot of a card, laid out from the bottom up so a long
 * title grows upward instead of running into the address: the address, then
 * the byline, then the title, then the kicker. Returns where the block starts.
 */
type FootBlock = { top: number; draw: () => void };

function titleBlock(
  context: Ctx,
  options: { title: string; byline: string | null; kicker?: string | null; left: number; room: number; bottom: number; titleMax: number; titleMin: number; maxLines: number; bylineSize: number; color: string; bylineColor: string; shadow: boolean },
): FootBlock {
  const font = (size: number) => `${size}px KitTitle, Georgia, serif`;
  const title = fitText(context, options.title, font, options.room, options.titleMax, options.titleMin, options.maxLines);
  const leading = title.size * 1.04;
  const bylineBaseline = options.bottom;
  const lastTitle = options.byline ? bylineBaseline - options.bylineSize - 34 : bylineBaseline;
  const firstTitle = lastTitle - (title.lines.length - 1) * leading;
  const kickerBaseline = firstTitle - title.size * 0.82 - 30;
  const top = options.kicker ? kickerBaseline - 34 : firstTitle - title.size * 0.82;
  return {
    top,
    draw() {
      if (options.shadow) shadowed(context, 14);
      if (options.kicker) {
        context.fillStyle = "#ffd60a";
        context.font = "600 32px KitSans, Arial, sans-serif";
        context.fillText(options.kicker.toUpperCase().split("").join(" "), options.left, kickerBaseline);
      }
      context.fillStyle = options.color;
      context.font = font(title.size);
      title.lines.forEach((line, index) => context.fillText(line, options.left - 3, firstTitle + index * leading));
      if (options.byline) {
        context.fillStyle = options.bylineColor;
        const byline = fitText(context, options.byline, (size) => `${size}px KitSans, Arial, sans-serif`, options.room, options.bylineSize, 28, 1);
        context.font = `${byline.size}px KitSans, Arial, sans-serif`;
        context.fillText(byline.lines[0], options.left, bylineBaseline);
      }
      plain(context);
    },
  };
}

/** Where the invitation's baseline sits: above the reply bar and link sticker of a story. */
function footerY(story: boolean, height: number) {
  return story ? height - 290 : height - 140;
}

async function drawPoster(context: Ctx, card: Extract<KitCard, { style: "poster" }>, width: number, height: number, parts: Stage) {
  const story = card.format === "story";
  const art = await loadKitImage(card.image);
  fill(context, ground, 0, 0, width, height);
  if (art) cover(context, art, 0, 0, width, height, card.focus);
  else {
    // No cover: the title's first letter, large and quiet, as the reader shows it.
    context.fillStyle = "rgba(247,246,239,.08)";
    context.font = `${Math.round(height * 0.62)}px KitTitle, Georgia, serif`;
    context.fillText(card.title.trim().charAt(0), width * 0.2, height * 0.62);
  }
  const left = 80;
  const foot = footerY(story, height);
  const block = titleBlock(context, { title: card.title, byline: card.byline, kicker: card.kicker, left, room: width - left * 2, bottom: foot - 96, titleMax: story ? 120 : 96, titleMin: 56, maxLines: 3, bylineSize: 44, color: ink, bylineColor: ink, shadow: true });
  // The picture stays the picture: dark only from a little above the title down.
  const shadeFrom = Math.max(0.3, (block.top - height * 0.14) / height);
  fill(context, vertical(context, 0, height, [[0, "rgba(10,10,12,.18)"], [0.12, "rgba(10,10,12,0)"], [shadeFrom, "rgba(10,10,12,0)"], [Math.min(0.97, shadeFrom + 0.22), "rgba(10,10,12,.66)"], [1, "rgba(10,10,12,.92)"]]), 0, 0, width, height);
  const top = topRibbon(story);
  ribbon(context, parts, top.y, top.length, top.height);
  block.draw();
  footer(context, card, width, foot, ink, "rgba(247,246,239,.72)", "left", left);
}

async function drawFrame(context: Ctx, card: Extract<KitCard, { style: "frame" }>, width: number, height: number, parts: Stage) {
  const story = card.format === "story";
  const art = await loadKitImage(card.image);
  fill(context, ground, 0, 0, width, height);
  if (art) cover(context, art, 0, 0, width, height, card.focus);
  // Darker behind the words and at the foot, as the Series' own veil is.
  fill(context, vertical(context, 0, height, [[0, "rgba(10,10,12,.42)"], [0.16, "rgba(10,10,12,.08)"], [0.36, "rgba(10,10,12,.22)"], [0.62, "rgba(10,10,12,.42)"], [1, "rgba(10,10,12,.92)"]]), 0, 0, width, height);

  const top = topRibbon(story);
  const ribbonY = top.y;
  ribbon(context, parts, ribbonY, top.length, top.height);

  const left = 96;
  const room = width - left * 2;
  const foot = footerY(story, height);
  const block = titleBlock(context, { title: card.title, byline: card.byline, left, room, bottom: foot - 92, titleMax: story ? 60 : 50, titleMin: 38, maxLines: 2, bylineSize: 36, color: ink, bylineColor: "rgba(247,246,239,.86)", shadow: true });

  const boxTop = ribbonY + (story ? 130 : 90);
  const boxHeight = block.top - (story ? 110 : 60) - boxTop;
  const leading = 1.24;
  const verse = fitVerse(context, card.lines, (size) => `${size}px KitItalic, Georgia, serif`, room, boxHeight, story ? 84 : 70, 40, leading);
  const blockHeight = verse.lines.length * verse.size * leading;
  const startY = boxTop + (boxHeight - blockHeight) / 2;
  // A soft shade under the words, so they hold on a busy picture, as the Series' veil does.
  const veil = Math.max(140, blockHeight * 0.9);
  fill(context, vertical(context, startY - veil * 0.5, startY + blockHeight + veil * 0.5, [[0, "rgba(10,10,12,0)"], [0.3, "rgba(10,10,12,.42)"], [0.7, "rgba(10,10,12,.42)"], [1, "rgba(10,10,12,0)"]]), 0, startY - veil * 0.5, width, blockHeight + veil);
  context.font = `${verse.size}px KitItalic, Georgia, serif`;
  context.fillStyle = ink;
  shadowed(context, 20, 0.9);
  verse.lines.forEach((line, index) => context.fillText(line, left, startY + verse.size * 0.9 + index * verse.size * leading));
  plain(context);
  block.draw();
  footer(context, card, width, foot, ink, "rgba(247,246,239,.72)", "left", left);
}

async function drawLines(context: Ctx, card: Extract<KitCard, { style: "lines" }>, width: number, height: number, parts: Stage) {
  const story = card.format === "story";
  const art = await loadKitImage(card.image);
  fill(context, paper, 0, 0, width, height);
  const top = topRibbon(story);
  ribbon(context, parts, top.y, top.length, top.height);
  const left = 110;
  let room = width - left * 2;
  if (art) {
    // The cover itself, small, as on a shelf, level with the ribbon.
    const coverWidth = story ? 220 : 150;
    const coverHeight = Math.round((coverWidth * 16) / 9);
    const x = width - 96 - coverWidth;
    const y = top.y - top.height / 2;
    context.save();
    context.shadowColor = "rgba(20,14,10,.38)";
    context.shadowBlur = 30;
    context.shadowOffsetY = 14;
    fill(context, "#fff", x, y, coverWidth, coverHeight);
    context.restore();
    cover(context, art, x, y, coverWidth, coverHeight, card.focus);
    if (!story) room = width - left - 96 - coverWidth - 40;
  }

  const foot = footerY(story, height);
  const regionTop = story ? 820 : 470;
  const regionBottom = foot - 110;
  const leading = 1.28;
  const gap = story ? 80 : 56;
  const signature = gap + 52 + (card.byline ? 56 : 0);
  const verse = fitVerse(context, card.lines, (size) => `${size}px KitItalic, Georgia, serif`, story ? width - left * 2 : room, regionBottom - regionTop - signature, story ? 72 : 58, 34, leading);
  // The passage and its signature as one group, in the middle of the paper.
  const groupHeight = verse.lines.length * verse.size * leading + signature;
  const boxTop = regionTop + Math.max(0, (regionBottom - regionTop - groupHeight) / 2);
  // The opening guillemet, in the knob's red.
  context.fillStyle = "#c8242a";
  context.font = `${story ? 190 : 140}px KitTitle, Georgia, serif`;
  context.fillText("«", left - 12, boxTop - (story ? 40 : 30));
  context.font = `${verse.size}px KitItalic, Georgia, serif`;
  context.fillStyle = paperInk;
  verse.lines.forEach((line, index) => context.fillText(line, left, boxTop + verse.size * 0.9 + index * verse.size * leading));
  let y = boxTop + verse.lines.length * verse.size * leading + gap;
  fill(context, "#c8242a", left, y - 10, 64, 4);
  y += 52;
  if (card.byline) {
    context.fillStyle = paperInk;
    context.font = "40px KitSans, Arial, sans-serif";
    context.fillText(card.byline, left, y);
    y += 56;
  }
  context.fillStyle = "rgba(31,43,49,.72)";
  const title = fitText(context, `«${card.title}»`, (size) => `${size}px KitTitle, Georgia, serif`, width - left * 2, 42, 30, 1);
  context.font = `${title.size}px KitTitle, Georgia, serif`;
  context.fillText(title.lines[0], left, y);
  footer(context, card, width, foot, paperInk, "rgba(31,43,49,.6)", "left", left);
}

/*
 * The author's page as three cards (design v157, 2026-12-23): the portrait, the covers, the
 * collection. Story viewers put controls at both ends of the picture: the type keeps clear of them.
 */
const serif = (n: number) => `${n}px KitTitle, Georgia, serif`;
const italic = (n: number) => `${n}px KitItalic, Georgia, serif`;
const sans = (n: number) => `${n}px KitSans, Arial, sans-serif`;
const accent = "#ed492e";
const yellow = "#ffe53a";
const margin = 76;
const pageInk = "#fffcf1";
const pagePaper = "#faf5eb";

type PageCard = Extract<KitCard, { style: "author" | "portrait" | "shelf" }>;

function text(c: Ctx, value: string, x: number, baseline: number, font: string,
  color: string, room: number, align: CanvasTextAlign = "left") {
  c.font = font;
  c.textAlign = align;
  c.fillStyle = color;
  c.fillText(value, x, baseline, room);
}

function block(c: Ctx, fit: Fitted, x: number, top: number, font: (n: number) => string,
  color: string, room: number, leading: number, align: CanvasTextAlign = "left") {
  const { size, lines } = fit;
  lines.forEach((line, i) => text(c, line, x, top + size * (.8 + i * leading), font(size), color, room, align));
  return top + lines.length * leading * size;
}

function dot(c: Ctx, x: number, y: number, radius: number, color: string) {
  c.beginPath();
  c.arc(x, y, radius, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
}

function flag(c: Ctx, parts: Stage, y: number) {
  const height = 94;
  const end = 273;
  c.save();
  c.fillStyle = vertical(c, y, y + height, [[0, yellow], [1, "#ffcf00"]]);
  c.shadowColor = "#1b0d0033";
  c.shadowBlur = 7 * c.getTransform().a;
  c.shadowOffsetY = 4 * c.getTransform().d;
  c.beginPath();
  c.moveTo(0, y);
  c.arc(end, y + height / 2, height / 2, -Math.PI / 2, Math.PI / 2);
  c.lineTo(0, y + height);
  c.fill();
  c.shadowColor = "transparent";
  mark(c, parts, 52, y + 15, 142, "#1f2832");
  if (parts.puck) c.drawImage(parts.puck, end - 47, y, 94, 94);
  else dot(c, end, y + height / 2, 38, accent);
  c.restore();
}

function mark(c: Ctx, parts: Stage, x: number, y: number, width: number, color: string) {
  if (!parts.word) return text(c, "boks", x, y + width * .45, italic(width * .55), color, width);
  const logo = tinted(parts.word, color);
  c.drawImage(logo, x, y, width, width * logo.height / logo.width);
}

function paperTexture(c: Ctx, texture: HTMLImageElement | null, w: number, h: number, opacity: number) {
  if (!texture) return;
  c.save();
  c.globalAlpha = opacity;
  const grain = c.createPattern(texture, "repeat");
  if (grain) { c.fillStyle = grain; c.fillRect(0, 0, w, h); }
  c.restore();
}

function badge(c: Ctx, card: Extract<KitCard, { style: "author" }>, photo: HTMLImageElement | null, x: number, y: number, radius: number) {
  const grey = photo && housePhoto(photo);
  c.save();
  dot(c, x, y, radius, "#c6321b");
  c.clip();
  if (grey) cover(c, grey, x - radius, y - radius, radius * 2, radius * 2, card.focus ?? "50% 35%");
  else text(c, card.name.replace(/^@/, "").charAt(0), x, y + radius * .39, italic(radius * 1.4), pageInk, radius * 1.7, "center");
  c.restore();
}

/** Split the name on its last space. Keep a pen name intact, including long names. */
function signature(c: Ctx, name: string, w: number, baseline: number, color: string, centered = false) {
  const names = name.trim().split(/\s+/);
  const last = names.pop() || "";
  const room = w - margin * 2 - 40;
  const size = fitText(c, last, serif, room, centered ? 133 : 174, 48, 1).size;
  const before = names.join(" ");
  if (before) {
    const first = fitText(c, before, italic, room, Math.min(centered ? 83 : 104, Math.round(size * .85)), 40, 1).size;
    text(c, before, centered ? w / 2 : margin, baseline - size * .79 - 34, italic(first), color,
      room, centered ? "center" : "left");
  }
  c.font = serif(size);
  const width = Math.min(room, c.measureText(last).width);
  const r = size * .079;
  const left = centered ? (w - width) / 2 - r * 1.35 : margin;
  text(c, last, left, baseline, serif(size), color, room);
  if (!/[.!?…]$/u.test(last)) dot(c, left + width + r * 1.55, baseline - r, r, "#ff4025");
}

function address(c: Ctx, card: PageCard, parts: Stage, w: number, h: number, light = false) {
  const y = h - (card.format === "story" ? 285 : 108);
  mark(c, parts, margin, y - 36, 154, light ? "#c13920" : pageInk);
  text(c, card.link, w - margin, y + 16, sans(42), light ? paperInk : pageInk, w - 365, "right");
}

async function drawPortrait(c: Ctx, card: Extract<KitCard, { style: "portrait" }>, w: number, h: number, parts: Stage) {
  const photo = await loadKitImage(card.photo);
  const grey = photo && housePhoto(photo);
  if (!grey) throw new Error("Portrait unavailable");

  // Use the same square crop in both formats. Keep the top of the head out of the story controls.
  const story = card.format === "story";
  const black = "#0e0d0e";
  const y = story ? 150 : 0;
  const bottom = y + w;
  fill(c, black, 0, 0, w, h);
  cover(c, grey, 0, y, w, w, card.focus ?? "50% 35%");
  if (story) fill(c, vertical(c, y, y + 205, [[0, black], [1, "#0e0d0e00"]]), 0, y, w, 205);
  fill(c, vertical(c, bottom - 530, bottom, [[0, "#0e0d0e00"], [.56, "#0e0d0e70"], [1, black]]), 0, bottom - 530, w, 530);

  // Keep the engraved lines on the dark lower part of the portrait.
  c.save();
  c.lineWidth = 1.5;
  c.strokeStyle = "#fff9f01c";
  for (let i = 0; i < 54; i++) {
    const y = h - (story ? 535 : 285) + i * 11;
    c.beginPath();
    c.moveTo(-5, y + 120);
    c.bezierCurveTo(470, y + 180 - 5 * i, 725, y - 735 + 9 * i, w + 5, y - 510 + 3 * i);
    c.stroke();
  }
  c.restore();
  signature(c, card.name, w, h - (story ? 500 : 264), pageInk);
  const line = h - (story ? 279 : 102);
  flag(c, parts, line - 48);
  text(c, card.link, w - margin, line + 15, sans(41), pageInk, w - 426, "right");
}

async function drawAuthor(c: Ctx, card: Extract<KitCard, { style: "author" }>, w: number, h: number, parts: Stage) {
  const works = card.items.filter(item => item.cover).slice(0, 3);
  const [photo, stock, ...covers] = await Promise.all([card.photo, stage.paper, ...works.map(item => item.cover)].map(loadKitImage));
  const shown = works.flatMap((item, index) => {
    const image = covers[index];
    return image ? [{ ...item, image }] : [];
  });
  const story = card.format === "story";
  fill(c, pagePaper, 0, 0, w, h);
  paperTexture(c, stock, w, h, .2);
  const radius = shown.length ? (story ? 136 : 100) : w * .235;
  const y = shown.length ? (story ? 336 : 162) : h * .36;
  badge(c, card, photo, w / 2, y, radius);
  signature(c, card.name, w, y + radius + (/\s/u.test(card.name.trim()) ? (story ? 254 : 235) : 150), paperInk, true);

  // Each cover keeps its own title and focus point, even if a neighbour failed to load.
  const gutter = 23;
  const width = Math.min(412, (w - 104 - gutter * (shown.length - 1)) / Math.max(1, shown.length));
  const height = story ? 552 : 456;
  const start = (w - width * shown.length - gutter * (shown.length - 1)) / 2;
  const top = story ? 832 : 566;
  const scale = c.getTransform().a;
  shown.forEach(({image, title, focus}, i) => {
    const x = start + (width + gutter) * i;
    c.save();
    c.shadowColor = "#28160238";
    c.shadowBlur = 24 * scale;
    c.shadowOffsetY = 14 * scale;
    fill(c, "#fefaf0", x, top, width, height);
    c.restore();
    cover(c, image, x, top, width, height, focus);
    const label = fitText(c, title, serif, width - 8, 44, 32, 3);
    block(c, label, x + width / 2, top + height + 33, serif, paperInk, width - 8, 1.05, "center");
  });
  address(c, card, parts, w, h, true);
}

async function drawShelf(c: Ctx, card: Extract<KitCard, { style: "shelf" }>, w: number, h: number, parts: Stage) {
  const story = card.format === "story";
  const shown = card.items.slice(0, 3);
  const top = story ? 1044 : 698;
  const end = h - (story ? 403 : 202);
  const row = (end - top) / shown.length;
  const room = w - 2 * margin;
  // One full-width illustration leads the contents, as on a collected edition.
  const black = "#161210";
  fill(c, black, 0, 0, w, h);
  for (const item of shown) {
    const image = await loadKitImage(item.cover);
    if (!image) continue;
    cover(c, image, 0, 0, w, top, item.focus);
    fill(c, vertical(c, top * .29, top, [[0, "#16121000"], [.56, "#16121099"], [1, black]]), 0, 0, w, top);
    break;
  }
  signature(c, card.name, w, top - (story ? 110 : 78), pageInk);
  for (let i = 0; i <= shown.length; i++) {
    const y = Math.round(top + i * row);
    fill(c, "#fff0db52", margin, y, room, 2);
    if (i === shown.length) break;
    const title = fitText(c, shown[i].title, serif, room - 107, story ? 63 : 58, 39, 2);
    const center = y + row / 2;
    text(c, String(i + 1).padStart(2, "0"), margin, center + 16, italic(49), "#ffa87c", 80);
    block(c, title, margin + 107, center - title.size * title.lines.length * .52, serif, pageInk, room - 107, 1.04);
  }
  address(c, card, parts, w, h);
}

/** Draws one card: at full size, or smaller for a sample, in the same layout coordinates. */
export async function drawKitCard(card: KitCard, targetWidth = kitSize[card.format].width): Promise<HTMLCanvasElement> {
  await loadFonts().catch(() => undefined); // fallback fonts still make a card
  const parts = await loadStage();
  const { width, height } = kitSize[card.format];
  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = Math.round((height * targetWidth) / width);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image export is unavailable in this browser.");
  context.scale(canvas.width / width, canvas.height / height);
  context.imageSmoothingQuality = "high";
  context.textBaseline = "alphabetic";
  if (card.style === "poster") await drawPoster(context, card, width, height, parts);
  else if (card.style === "frame") await drawFrame(context, card, width, height, parts);
  else if (card.style === "lines") await drawLines(context, card, width, height, parts);
  else if (card.style === "portrait") await drawPortrait(context, card, width, height, parts);
  else if (card.style === "shelf") await drawShelf(context, card, width, height, parts);
  else await drawAuthor(context, card, width, height, parts);
  return canvas;
}

/** The card as a JPEG: what stories and posts take everywhere, a third of a PNG's size. */
export async function renderKitCard(card: KitCard): Promise<Blob> {
  const canvas = await drawKitCard(card);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not create the card."))), "image/jpeg", 0.92));
}
