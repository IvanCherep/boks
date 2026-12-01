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
  /** The small line that invites: "Read on boks". */
  invite: string;
};

export type KitCard = Common &
  (
    | {
        /** The cover full bleed, the ribbon above, the title below: a poster. */
        style: "poster";
        image: string | null;
        focus?: string;
        title: string;
        byline: string | null;
        /** A word above the title ("boks series"), or nothing. */
        kicker?: string | null;
      }
    | {
        /** A picture of the Series with the words it carries. */
        style: "frame";
        image: string;
        focus?: string;
        lines: string[];
        title: string;
        byline: string | null;
      }
    | {
        /** Lines of the text, set on paper. */
        style: "lines";
        image: string | null;
        focus?: string;
        lines: string[];
        title: string;
        byline: string | null;
      }
    | {
        /** The author's page as a portrait: their photo full bleed, the name set as on the page, a strip of covers. */
        style: "portrait";
        photo: string;
        focus?: string;
        name: string;
        covers: string[];
        note?: string | null;
      }
    | {
        /** The author's page as a table of contents: the name, then the works numbered, each with its cover. */
        style: "shelf";
        photo: string | null;
        name: string;
        note?: string | null;
        items: { title: string; cover: string | null; kind: string }[];
        /** How many works the page has, of which `items` are the first. */
        total: number;
        /** "and # more": said under the rows when not every work fits. */
        more: string;
      }
    | {
        /** The author's page: their photo, name and covers. */
        style: "author";
        photo: string | null;
        name: string;
        covers: string[];
        /** "6 texts · 4 Series", or nothing. */
        note?: string | null;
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

type Stage = { word: HTMLImageElement | null };

async function loadStage(): Promise<Stage> {
  return { word: await loadKitImage(stage.word) };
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

/**
 * A picture blurred into a backdrop: drawn tiny, then stretched back with
 * smoothing - the same in every browser, unlike `context.filter`.
 */
function blurred(context: Ctx, image: CanvasImageSource & { width: number; height: number }, width: number, height: number) {
  const small = document.createElement("canvas");
  small.width = 27;
  small.height = Math.max(1, Math.round((27 * height) / width));
  const piece = small.getContext("2d");
  if (!piece) return;
  cover(piece, image, 0, 0, small.width, small.height);
  context.save();
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(small, 0, 0, width, height);
  context.restore();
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
function fitText(context: Ctx, text: string, font: (size: number) => string, width: number, max: number, min: number, maxLines: number): Fitted {
  let size = max;
  let lines: string[] = [];
  for (; size >= min; size -= 2) {
    context.font = font(size);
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
function footer(context: Ctx, card: Common, width: number, y: number, color: string, muted: string, align: CanvasTextAlign = "left", left = 96) {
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

async function drawAuthor(context: Ctx, card: Extract<KitCard, { style: "author" }>, width: number, height: number, parts: Stage) {
  const story = card.format === "story";
  const [photo, ...covers] = await Promise.all([loadKitImage(card.photo), ...card.covers.slice(0, 3).map(loadKitImage)]);
  fill(context, ground, 0, 0, width, height);
  // The first cover, blurred into a backdrop in its own colours; a spotlight from above.
  const backdrop = covers.find((image): image is HTMLImageElement => Boolean(image));
  if (backdrop) blurred(context, backdrop, width, height);
  const spotY = story ? 520 : 300;
  const light = context.createRadialGradient(width / 2, spotY, 40, width / 2, spotY, story ? 900 : 700);
  light.addColorStop(0, "rgba(255,240,220,.10)");
  light.addColorStop(0.45, "rgba(0,0,0,.35)");
  light.addColorStop(1, "rgba(0,0,0,.78)");
  fill(context, light, 0, 0, width, height);
  fill(context, vertical(context, 0, height, [[0, "rgba(0,0,0,0)"], [0.6, "rgba(0,0,0,0)"], [1, "rgba(5,3,3,.78)"]]), 0, 0, width, height);

  const center = width / 2;
  const radius = story ? 200 : 130;
  const photoY = story ? 500 : 250;
  context.save();
  context.shadowColor = "rgba(0,0,0,.6)";
  context.shadowBlur = 50;
  context.shadowOffsetY = 18;
  context.beginPath();
  context.arc(center, photoY, radius + 10, 0, Math.PI * 2);
  context.fillStyle = "#ffd60a";
  context.fill();
  context.restore();
  context.save();
  context.beginPath();
  context.arc(center, photoY, radius, 0, Math.PI * 2);
  context.clip();
  const grey = photo ? housePhoto(photo) : null;
  if (grey) cover(context, grey, center - radius, photoY - radius, radius * 2, radius * 2, "50% 30%");
  else {
    fill(context, ground, center - radius, photoY - radius, radius * 2, radius * 2);
    context.fillStyle = ink;
    context.font = `${Math.round(radius * 1.1)}px KitTitle, Georgia, serif`;
    context.textAlign = "center";
    context.fillText(card.name.replace(/^@/, "").charAt(0).toUpperCase(), center, photoY + radius * 0.38);
    context.textAlign = "left";
  }
  context.restore();

  const name = fitText(context, card.name, (size) => `${size}px KitTitle, Georgia, serif`, width - 160, story ? 104 : 84, 52, 2);
  context.font = `${name.size}px KitTitle, Georgia, serif`;
  context.fillStyle = ink;
  context.textAlign = "center";
  shadowed(context, 16);
  let y = photoY + radius + (story ? 60 : 40) + name.size * 0.8;
  name.lines.forEach((line, index) => context.fillText(line, center, y + index * name.size * 1.02));
  y += (name.lines.length - 1) * name.size * 1.02;
  if (card.note) {
    y += story ? 66 : 54;
    context.font = "38px KitSans, Arial, sans-serif";
    context.fillStyle = "rgba(247,246,239,.84)";
    context.fillText(card.note, center, y);
  }
  plain(context);
  context.textAlign = "left";

  const foot = footerY(story, height);
  const ribbonHeight = story ? 96 : 84;
  const ribbonY = foot - (story ? 130 : 110);
  // Up to three covers fanned out between the name and the ribbon, as books on a table.
  const shown = covers.filter((image): image is HTMLImageElement => Boolean(image));
  if (shown.length) {
    const room = ribbonY - ribbonHeight / 2 - (story ? 70 : 40) - (y + (story ? 90 : 60));
    const coverHeight = Math.min(story ? 470 : 340, room);
    const coverWidth = Math.round((coverHeight * 9) / 16);
    const middle = y + (story ? 90 : 60) + room / 2;
    const step = coverWidth * 1.02;
    const angles = shown.length === 1 ? [0] : shown.length === 2 ? [-5, 5] : [-8, 0, 8];
    const offsets = shown.length === 1 ? [0] : shown.length === 2 ? [-step / 2, step / 2] : [-step, 0, step];
    const order = shown.length === 3 ? [0, 2, 1] : shown.map((_, index) => index);
    for (const index of order) {
      context.save();
      context.translate(center + offsets[index], middle + (shown.length === 3 && index !== 1 ? coverHeight * 0.06 : 0));
      context.rotate((angles[index] * Math.PI) / 180);
      context.shadowColor = "rgba(0,0,0,.6)";
      context.shadowBlur = 40;
      context.shadowOffsetY = 18;
      fill(context, "#111", -coverWidth / 2, -coverHeight / 2, coverWidth, coverHeight);
      plain(context);
      cover(context, shown[index], -coverWidth / 2, -coverHeight / 2, coverWidth, coverHeight);
      context.restore();
    }
  }
  ribbon(context, parts, ribbonY, story ? 400 : 360, ribbonHeight);
  footer(context, card, width, foot, ink, "rgba(247,246,239,.74)", "left", 96);
}

/** A name as the author's page sets it: the given names small above, the family name large. */
function splitName(name: string) {
  const words = name.replace(/^@/, "").trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { given: "", family: words[0] ?? "" };
  return { given: words.slice(0, -1).join(" "), family: words[words.length - 1] };
}

const dot = "#e65436";

/**
 * The family name as large as fits `room` on one line, closed by the page's
 * red full stop. Returns the size used; draws with its baseline at `y`.
 */
function familyLine(context: Ctx, family: string, x: number, y: number, room: number, max: number, min: number, color: string) {
  let size = max;
  for (; size > min; size -= 4) {
    context.font = `${size}px KitTitle, Georgia, serif`;
    if (context.measureText(`${family}.`).width <= room) break;
  }
  context.font = `${size}px KitTitle, Georgia, serif`;
  context.fillStyle = color;
  context.fillText(family, x, y);
  context.fillStyle = dot;
  context.fillText(".", x + context.measureText(family).width, y);
  return size;
}

async function drawPortrait(context: Ctx, card: Extract<KitCard, { style: "portrait" }>, width: number, height: number, parts: Stage) {
  const story = card.format === "story";
  const [photo, ...covers] = await Promise.all([loadKitImage(card.photo), ...card.covers.slice(0, 4).map(loadKitImage)]);
  fill(context, "#0b0b0d", 0, 0, width, height);
  // The photo fills the top of the card and sinks into night, so the name below never lies across a face.
  const photoHeight = Math.round(height * (story ? 0.66 : 0.62));
  const grey = photo ? housePhoto(photo) : null;
  if (grey) cover(context, grey, 0, 0, width, photoHeight, card.focus ?? "50% 30%");
  fill(context, vertical(context, 0, photoHeight, [[0, "rgba(11,11,13,.45)"], [0.22, "rgba(11,11,13,.04)"], [0.6, "rgba(11,11,13,.1)"], [0.86, "rgba(11,11,13,.7)"], [1, "rgba(11,11,13,1)"]]), 0, 0, width, photoHeight);
  const side = context.createRadialGradient(width / 2, height * 0.36, width * 0.3, width / 2, height * 0.36, width * 1.05);
  side.addColorStop(0, "rgba(0,0,0,0)");
  side.addColorStop(1, "rgba(0,0,0,.5)");
  fill(context, side, 0, 0, width, height);
  const top = topRibbon(story);
  ribbon(context, parts, top.y, top.length, top.height);

  const left = 80;
  const room = width - left * 2;
  const foot = footerY(story, height);
  // From the foot up: covers, the note, the family name, the given names.
  const shown = covers.filter((image): image is HTMLImageElement => Boolean(image));
  const coverHeight = story ? 250 : 170;
  const coverWidth = Math.round((coverHeight * 9) / 16);
  let y = foot - (story ? 110 : 96);
  if (shown.length) {
    const coverTop = y - coverHeight;
    shown.forEach((image, index) => {
      const x = left + index * (coverWidth + 18);
      context.save();
      context.shadowColor = "rgba(0,0,0,.55)";
      context.shadowBlur = 26;
      context.shadowOffsetY = 10;
      fill(context, "#111", x, coverTop, coverWidth, coverHeight);
      context.restore();
      cover(context, image, x, coverTop, coverWidth, coverHeight);
      context.strokeStyle = "rgba(247,246,239,.28)";
      context.lineWidth = 2;
      context.strokeRect(x + 1, coverTop + 1, coverWidth - 2, coverHeight - 2);
    });
    y = coverTop - (story ? 70 : 50);
  }
  const { given, family } = splitName(card.name);
  shadowed(context, 18, 0.75);
  if (card.note) {
    context.font = "36px KitSans, Arial, sans-serif";
    context.fillStyle = "rgba(247,246,239,.8)";
    context.fillText(card.note, left, y);
    y -= story ? 92 : 74;
  }
  const familySize = familyLine(context, family, left - 6, y, room, story ? 230 : 180, 80, ink);
  y -= familySize * 0.86;
  if (given) {
    const givenSize = Math.round(Math.min(story ? 84 : 66, familySize * 0.42));
    context.font = `${givenSize}px KitTitle, Georgia, serif`;
    context.fillStyle = "rgba(247,246,239,.9)";
    const fitted = fitText(context, given, (size) => `${size}px KitTitle, Georgia, serif`, room, givenSize, 40, 1);
    context.font = `${fitted.size}px KitTitle, Georgia, serif`;
    context.fillText(fitted.lines[0], left, y);
  }
  plain(context);
  footer(context, card, width, foot, ink, "rgba(247,246,239,.72)", "left", left);
}

async function drawShelf(context: Ctx, card: Extract<KitCard, { style: "shelf" }>, width: number, height: number, parts: Stage) {
  const story = card.format === "story";
  const [photo, ...thumbs] = await Promise.all([loadKitImage(card.photo), ...card.items.map((item) => loadKitImage(item.cover))]);
  fill(context, paper, 0, 0, width, height);
  const top = topRibbon(story);
  ribbon(context, parts, top.y, top.length, top.height);
  const left = 96;
  const room = width - left * 2;

  // The photo, small and round, level with the ribbon on the right.
  const grey = photo ? housePhoto(photo) : null;
  if (grey) {
    const radius = story ? 92 : 70;
    const cx = width - 96 - radius;
    const cy = top.y;
    // Flat on the paper, as the ribbon beside it: the band's yellow as a ring, no shadow.
    context.beginPath();
    context.arc(cx, cy, radius + 6, 0, Math.PI * 2);
    context.fillStyle = ribbonColors.band;
    context.fill();
    context.save();
    context.beginPath();
    context.arc(cx, cy, radius, 0, Math.PI * 2);
    context.clip();
    cover(context, grey, cx - radius, cy - radius, radius * 2, radius * 2, "50% 30%");
    context.restore();
  }

  const { given, family } = splitName(card.name);
  let y = top.y + top.height / 2 + (story ? 170 : 120);
  if (given) {
    context.font = `${story ? 56 : 46}px KitTitle, Georgia, serif`;
    context.fillStyle = "rgba(31,43,49,.78)";
    const fitted = fitText(context, given, (size) => `${size}px KitTitle, Georgia, serif`, room, story ? 56 : 46, 34, 1);
    context.font = `${fitted.size}px KitTitle, Georgia, serif`;
    context.fillText(fitted.lines[0], left, y);
    y += story ? 140 : 110;
  } else y += story ? 80 : 60;
  const familySize = familyLine(context, family, left - 5, y, room, story ? 150 : 120, 64, paperInk);
  y += Math.round(familySize * 0.36) + 30;
  if (card.note) {
    context.font = "34px KitSans, Arial, sans-serif";
    context.fillStyle = "rgba(31,43,49,.62)";
    context.fillText(card.note, left, y);
    y += story ? 40 : 30;
  }
  y += story ? 34 : 24;
  fill(context, "rgba(31,43,49,.82)", left, y, room, 3);
  y += story ? 26 : 18;

  // The contents: as many rows as fit above the footer, then "and N more".
  const foot = footerY(story, height);
  const bottom = foot - (story ? 96 : 80);
  const rowHeight = story ? 156 : 120;
  const thumbHeight = rowHeight - (story ? 30 : 24);
  const thumbWidth = Math.round((thumbHeight * 3) / 4);
  // "and N more" takes a line of its own, so it is asked for only when some work is left out.
  const total = Math.max(card.total, card.items.length);
  const whole = Math.max(1, Math.floor((bottom - y) / rowHeight));
  const fits = total > whole ? Math.max(1, Math.floor((bottom - y - (story ? 56 : 44)) / rowHeight)) : whole;
  const rows = card.items.slice(0, fits);
  const hidden = total - rows.length;
  rows.forEach((item, index) => {
    const rowTop = y + index * rowHeight;
    const middle = rowTop + rowHeight / 2;
    context.font = `600 ${story ? 30 : 26}px KitSans, Arial, sans-serif`;
    context.fillStyle = dot;
    context.fillText(String(index + 1).padStart(2, "0"), left, middle + 10);
    const thumbX = left + (story ? 70 : 60);
    const image = thumbs[index];
    if (image) {
      context.save();
      context.shadowColor = "rgba(20,14,10,.28)";
      context.shadowBlur = 14;
      context.shadowOffsetY = 6;
      fill(context, "#fff", thumbX, middle - thumbHeight / 2, thumbWidth, thumbHeight);
      context.restore();
      cover(context, image, thumbX, middle - thumbHeight / 2, thumbWidth, thumbHeight);
    } else fill(context, "rgba(31,43,49,.1)", thumbX, middle - thumbHeight / 2, thumbWidth, thumbHeight);
    const textX = thumbX + thumbWidth + (story ? 34 : 26);
    const title = fitText(context, item.title, (size) => `${size}px KitTitle, Georgia, serif`, width - 96 - textX, story ? 50 : 40, 32, 2);
    const leading = title.size * 1.06;
    const kindSize = story ? 28 : 24;
    const blockHeight = title.lines.length * leading + kindSize + 14;
    let ty = middle - blockHeight / 2 + title.size * 0.82;
    context.font = `${title.size}px KitTitle, Georgia, serif`;
    context.fillStyle = paperInk;
    title.lines.forEach((line, lineIndex) => context.fillText(line, textX, ty + lineIndex * leading));
    ty += (title.lines.length - 1) * leading + kindSize + 18;
    context.font = `${kindSize}px KitSans, Arial, sans-serif`;
    context.fillStyle = "rgba(31,43,49,.58)";
    context.fillText(item.kind, textX, ty);
    if (index < rows.length - 1) fill(context, "rgba(31,43,49,.14)", textX, rowTop + rowHeight - 1, width - 96 - textX, 2);
  });
  if (hidden > 0) {
    context.font = `italic ${story ? 40 : 34}px KitItalic, Georgia, serif`;
    context.fillStyle = "rgba(31,43,49,.62)";
    context.fillText(card.more.replace("#", String(hidden)), left, y + rows.length * rowHeight + (story ? 44 : 34));
  }
  footer(context, card, width, foot, paperInk, "rgba(31,43,49,.6)", "left", left);
}

/** Draws one card at full size. */
export async function drawKitCard(card: KitCard): Promise<HTMLCanvasElement> {
  await loadFonts().catch(() => undefined); // fallback fonts still make a card
  const parts = await loadStage();
  const { width, height } = kitSize[card.format];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image export is unavailable in this browser.");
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
