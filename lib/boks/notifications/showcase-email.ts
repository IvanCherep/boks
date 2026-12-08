/**
 * The team's big announcements: a dark letter in the reader cabinet's colours,
 * gold on night, wide pictures between the words. For a launch worth a
 * "wow"; the everyday letters keep the paper frame (`email-layout.ts`).
 *
 * Every picture is decoration over real text: with images blocked the letter
 * still says everything. Pictures are absolute URLs (`/m/<file>`, see
 * app/m/[file]/route.ts), 1200 px wide for sharp phones.
 */
import { footerWords, escapeHtml, letterFonts, letterText, type LetterFooter } from "./email-layout";

export const showcaseColors = {
  night: "#0F0D18",
  card: "#17142A",
  ink: "#F3EAD8",
  muted: "#B7AD9C",
  gold: "#E9C46A",
  goldDeep: "#C99A3B",
  rule: "#2C2740",
  band: "#FFE43B",
  knob: "#E44730",
} as const;

export type ShowcaseBlock =
  | { kind: "image"; src: string; alt: string; href?: string }
  | { kind: "eyebrow"; text: string }
  | { kind: "heading"; text: string; size?: "hero" | "section" }
  | { kind: "text"; text: string }
  | { kind: "button"; label: string; href: string }
  | { kind: "callout"; text: string }
  | { kind: "space"; height: number }
  | { kind: "signoff"; text: string };

export type ShowcaseLetter = { subject: string; preheader: string; blocks: ShowcaseBlock[] };

const c = showcaseColors;
const { serif, sans } = letterFonts;
const pad = "padding:0 32px";

function paragraphs(text: string) {
  return text
    .split(/\n\s*\n/)
    .map((part) => `<p style="margin:0 0 16px;font-family:${serif};font-size:18px;line-height:28px;color:${c.ink}">${escapeHtml(part.trim()).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function blockHtml(block: ShowcaseBlock) {
  switch (block.kind) {
    case "image": {
      const img = `<img src="${escapeHtml(block.src)}" width="600" alt="${escapeHtml(block.alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;outline:none;background:${c.card};color:${c.muted};font-family:${sans};font-size:13px">`;
      return `<tr><td>${block.href ? `<a href="${escapeHtml(block.href)}" style="text-decoration:none">${img}</a>` : img}</td></tr>`;
    }
    case "eyebrow":
      return `<tr><td style="${pad}"><p style="margin:0 0 12px;font-family:${sans};font-size:12px;line-height:16px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:${c.gold}">${escapeHtml(block.text)}</p></td></tr>`;
    case "heading": {
      const hero = block.size === "hero";
      return `<tr><td style="${pad}"><h1 style="margin:0 0 18px;font-family:${serif};font-size:${hero ? 36 : 30}px;line-height:${hero ? 42 : 36}px;font-weight:normal;color:${c.ink}">${escapeHtml(block.text)}</h1></td></tr>`;
    }
    case "text":
      return `<tr><td style="${pad}">${paragraphs(block.text)}</td></tr>`;
    case "button":
      return `<tr><td style="${pad};padding-bottom:8px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:${c.gold};border-radius:26px;background-image:linear-gradient(180deg,#F3D27A,${c.goldDeep})">
<a href="${escapeHtml(block.href)}" style="display:inline-block;padding:15px 28px;font-family:${sans};font-size:16px;line-height:20px;font-weight:700;color:#1A1424;text-decoration:none">${escapeHtml(block.label)}</a></td></tr></table></td></tr>`;
    case "callout":
      return `<tr><td style="${pad}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:20px 22px;border-radius:16px;background:${c.card};border:1px solid ${c.rule};border-left:4px solid ${c.gold}">
<p style="margin:0;font-family:${serif};font-size:20px;line-height:29px;font-style:italic;color:${c.ink}">${escapeHtml(block.text)}</p></td></tr></table></td></tr>`;
    case "space":
      return `<tr><td style="height:${block.height}px;line-height:${block.height}px;font-size:0">&nbsp;</td></tr>`;
    case "signoff":
      return `<tr><td style="${pad}"><p style="margin:0;font-family:${serif};font-size:19px;line-height:28px;color:${c.gold}">${escapeHtml(block.text).replace(/\n/g, "<br>")}</p></td></tr>`;
  }
}

function blockText(block: ShowcaseBlock) {
  switch (block.kind) {
    case "image":
    case "space":
      return null;
    case "eyebrow":
      return block.text.toUpperCase();
    case "heading":
      return `${block.text}\n`;
    case "button":
      return `${block.label}: ${block.href}\n`;
    default:
      return `${block.text}\n`;
  }
}

export function renderShowcaseEmail(letter: ShowcaseLetter, footer: LetterFooter) {
  const link = `color:${c.muted};text-decoration:underline`;
  const language = footer.language ?? "ru";
  const words = footerWords[language];
  const html = `<!DOCTYPE html>
<html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${escapeHtml(letter.subject)}</title></head>
<body style="margin:0;padding:0;background:${c.night}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${c.night}">${escapeHtml(letter.preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${c.night}" bgcolor="${c.night}">
<tr><td align="center" style="padding:0 0 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:${c.night}" bgcolor="${c.night}">
${letter.blocks.map(blockHtml).join("\n")}
<tr><td style="padding:40px 32px 0">
<div style="height:1px;background:${c.rule};margin:0 0 20px"></div>
<p style="margin:0;font-family:${sans};font-size:12px;line-height:19px;color:${c.muted}">${escapeHtml(footer.reason)}<br>
<a href="${escapeHtml(footer.settingsUrl)}" style="${link}">${words.settings}</a> &nbsp;·&nbsp; <a href="${escapeHtml(footer.unsubscribeUrl)}" style="${link}">${escapeHtml(footer.unsubscribeLabel)}</a><br><br>
<span style="display:inline-block;padding:2px 10px 2px 12px;border-radius:0 10px 10px 0;background:${c.band};color:#202A23;font-family:${serif};font-weight:bold">boks</span> &nbsp;${words.tagline} · <a href="https://tryboks.com" style="${link}">tryboks.com</a></p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = letterText(letter.blocks.map(blockText).filter((line): line is string => line !== null), footer);
  return { subject: letter.subject, html, text };
}
