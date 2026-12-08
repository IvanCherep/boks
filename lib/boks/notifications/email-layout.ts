/**
 * The frame every boks letter shares: paper, the yellow ribbon, a footer that
 * says why the letter came and how to stop it.
 *
 * Mail clients are old browsers: tables, inline styles, no web fonts, no
 * images the letter depends on. The ribbon is drawn with table cells, not a
 * picture, so it shows even where images are blocked (docs/brand/README.md
 * for its colours).
 */
import type { UiLanguage } from "@/lib/i18n/ui-language";

export const letterColors = {
  paper: "#F4EFE4",
  card: "#FFFDF8",
  ink: "#202A23",
  muted: "#6B6F68",
  rule: "#E6DFD0",
  band: "#FFE43B",
  knob: "#E44730",
  quote: "#F6F1E6",
} as const;

const serif = "Georgia, 'Times New Roman', serif";
const sans = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
export const letterFonts = { serif, sans } as const;

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** One paragraph of a reader's words, shortened at a word, line breaks kept. */
export function quoteText(value: string, limit = 280) {
  const text = value.replace(/\s+\n/g, "\n").trim();
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const space = cut.lastIndexOf(" ");
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:!?—-]+$/, "")}…`;
}

export function quoteHtml(value: string, limit?: number) {
  return escapeHtml(quoteText(value, limit)).replace(/\n/g, "<br>");
}

const ribbon = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate">
<tr><td style="background:${letterColors.band};border-radius:0 22px 22px 0;padding:0 8px 0 28px;height:44px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="font-family:${serif};font-size:24px;line-height:44px;font-weight:bold;color:${letterColors.ink};letter-spacing:-0.5px;padding-right:14px">boks</td>
<td style="width:30px"><div style="width:30px;height:30px;border-radius:15px;background:${letterColors.knob}"></div></td>
</tr></table>
</td></tr></table>`;

export type LetterFooter = {
  /** Why this letter came, in one sentence. */
  reason: string;
  /** Where the reader chooses which letters come. */
  settingsUrl: string;
  /** One click off this kind of letter, no sign-in. */
  unsubscribeUrl: string;
  unsubscribeLabel: string;
  /** The language of the letter; Russian when not given. */
  language?: UiLanguage;
};

export const footerWords = {
  ru: { settings: "Настроить уведомления", tagline: "короткая литература целиком" },
  en: { settings: "Notification settings", tagline: "complete short literature" },
} satisfies Record<UiLanguage, { settings: string; tagline: string }>;

/** A whole letter around `body` (already HTML). `preheader` is the grey line inboxes show after the subject. */
export function letterHtml({ title, preheader, body, footer }: { title: string; preheader: string; body: string; footer: LetterFooter }) {
  const link = `color:${letterColors.muted};text-decoration:underline`;
  const language = footer.language ?? "ru";
  const words = footerWords[language];
  return `<!DOCTYPE html>
<html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:${letterColors.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${letterColors.paper}">${escapeHtml(preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${letterColors.paper}">
<tr><td align="center" style="padding:28px 12px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td style="padding:0 0 20px">${ribbon}</td></tr>
<tr><td style="background:${letterColors.card};border-radius:18px;padding:32px 28px 28px;color:${letterColors.ink};font-family:${serif}">
${body}
</td></tr>
<tr><td style="padding:22px 8px 0;font-family:${sans};font-size:12px;line-height:18px;color:${letterColors.muted}">
${escapeHtml(footer.reason)}<br>
<a href="${escapeHtml(footer.settingsUrl)}" style="${link}">${words.settings}</a> &nbsp;·&nbsp; <a href="${escapeHtml(footer.unsubscribeUrl)}" style="${link}">${escapeHtml(footer.unsubscribeLabel)}</a><br><br>
boks · ${words.tagline} · <a href="https://tryboks.com" style="${link}">tryboks.com</a>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

export function eyebrowHtml(text: string) {
  return `<p style="margin:0 0 10px;font-family:${sans};font-size:12px;line-height:16px;letter-spacing:1.2px;text-transform:uppercase;color:${letterColors.muted}">${escapeHtml(text)}</p>`;
}

export function headingHtml(text: string) {
  return `<h1 style="margin:0 0 22px;font-family:${serif};font-size:28px;line-height:34px;font-weight:normal;color:${letterColors.ink}">${escapeHtml(text)}</h1>`;
}

export function buttonHtml(label: string, href: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 4px"><tr><td style="background:${letterColors.ink};border-radius:22px">
<a href="${escapeHtml(href)}" style="display:inline-block;padding:11px 22px;font-family:${sans};font-size:14px;line-height:18px;font-weight:600;color:#FFFDF8;text-decoration:none">${escapeHtml(label)}</a>
</td></tr></table>`;
}

export function ruleHtml() {
  return `<div style="height:1px;background:${letterColors.rule};margin:26px 0"></div>`;
}

/** The same letter as plain text, for clients that show no HTML and for spam filters that read both. */
export function letterText(lines: string[], footer: LetterFooter) {
  const words = footerWords[footer.language ?? "ru"];
  return [...lines, "", "* * *", footer.reason, `${words.settings}: ${footer.settingsUrl}`, `${footer.unsubscribeLabel}: ${footer.unsubscribeUrl}`].join("\n");
}
