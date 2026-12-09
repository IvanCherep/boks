/**
 * Italics inside a bok's text.
 *
 * A bok's body is plain text, so an author's italics are kept as a mark in the
 * text itself: `*слово*`, an asterisk tight against the words on both sides,
 * inside one line. Renderers turn a marked run into `<em>`; everything that
 * treats the body as plain words (share pictures, letters, search, the
 * teleprompter, word counts) takes the marks out with `stripItalic`.
 *
 * Why the rule is this strict: the catalogue already uses the asterisk on its
 * own - `* * *` between parts, `К***`, a footnote star after a word. None of
 * those has an asterisk opening right before a letter AND a closing one right
 * after one on the same line, so none of them reads as italics (checked on the
 * whole catalogue, 2026-12-09: 8 texts with an asterisk, no pair).
 *
 * An opening asterisk may not follow a letter or digit, a closing one may not
 * be followed by one: `Билибина*` is a footnote, not the end of a phrase.
 */

export type InlineRun = { text: string; italic: boolean };

const italicRun = /(?<![\p{L}\p{N}*])\*([^\s*](?:[^*\n]*?[^\s*])?)\*(?![\p{L}\p{N}*])/gu;

/** The text cut into plain and italic runs, marks removed. Never empty for a non-empty text. */
export function italicRuns(text: string): InlineRun[] {
  const runs: InlineRun[] = [];
  let from = 0;
  for (const match of text.matchAll(italicRun)) {
    const at = match.index ?? 0;
    if (at > from) runs.push({ text: text.slice(from, at), italic: false });
    runs.push({ text: match[1], italic: true });
    from = at + match[0].length;
  }
  if (from < text.length || !runs.length) runs.push({ text: text.slice(from), italic: false });
  return runs;
}

/** Whether the text carries any italics at all. */
export function hasItalic(text: string): boolean {
  italicRun.lastIndex = 0;
  const found = italicRun.test(text);
  italicRun.lastIndex = 0;
  return found;
}

/** The text as plain words: every italic mark taken out, nothing else touched. */
export function stripItalic(text: string): string;
export function stripItalic(text: string | null | undefined): string | null | undefined;
export function stripItalic(text: string | null | undefined) {
  if (!text || !text.includes("*")) return text;
  return text.replace(italicRun, "$1");
}

/**
 * Marks a selection as italic in a plain-text field, or takes the mark off if it
 * is already there. Returns the new value and where the selection now sits.
 *
 * The selection is trimmed to its words first (a double-click in Safari takes
 * the space after a word too), and a selection over several lines is marked
 * line by line, because a mark never crosses a line.
 */
export function toggleItalic(value: string, start: number, end: number): { value: string; start: number; end: number } {
  let from = Math.min(start, end);
  let to = Math.max(start, end);
  while (from < to && /\s/.test(value[from])) from++;
  while (to > from && /\s/.test(value[to - 1])) to--;
  if (from === to) return { value, start, end };

  // Already marked: the asterisks sit just outside, or were selected too.
  if (value[from - 1] === "*" && value[to] === "*") {
    const next = value.slice(0, from - 1) + value.slice(from, to) + value.slice(to + 1);
    return { value: next, start: from - 1, end: to - 1 };
  }
  const picked = value.slice(from, to);
  if (/^\*[^*]/.test(picked) && /[^*]\*$/.test(picked) && !picked.includes("\n")) {
    const inner = picked.slice(1, -1);
    return { value: value.slice(0, from) + inner + value.slice(to), start: from, end: from + inner.length };
  }

  const marked = picked
    .split("\n")
    .map((line) => {
      const lead = line.match(/^\s*/)?.[0] ?? "";
      const tail = line.match(/\s*$/)?.[0] ?? "";
      const words = line.slice(lead.length, line.length - tail.length);
      return words ? `${lead}*${words}*${tail}` : line;
    })
    .join("\n");
  return { value: value.slice(0, from) + marked + value.slice(to), start: from, end: from + marked.length };
}

/**
 * Formatted runs written out as text with marks: `[{text: "от "}, {text: "его",
 * italic}]` -> `от *его*`. Neighbouring italic runs join; a stretch over a
 * line break is marked line by line; italics inside a word (`по*ка*`), which
 * a mark cannot hold, stay plain.
 */
export function markRuns(runs: InlineRun[]): string {
  const merged: InlineRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = merged.at(-1);
    if (last && last.italic === run.italic) last.text += run.text;
    else merged.push({ ...run });
  }
  const letter = /[\p{L}\p{N}]/u;
  let out = "";
  merged.forEach((run, index) => {
    const next = merged[index + 1]?.text ?? "";
    const wrapped = run.text.split("\n").map(markLine).join("\n");
    // A mark needs no letter right outside it, or it would not read as one.
    const opens = !(wrapped.startsWith("*") && letter.test(out.at(-1) ?? ""));
    const closes = !(wrapped.endsWith("*") && letter.test(next[0] ?? ""));
    out += run.italic && letter.test(run.text) && opens && closes ? wrapped : run.text;
  });
  return out;
}

function markLine(line: string) {
  const lead = line.match(/^\s*/)?.[0] ?? "";
  const tail = line.match(/\s*$/)?.[0] ?? "";
  const words = line.slice(lead.length, line.length - tail.length);
  return words ? `${lead}*${words}*${tail}` : line;
}

/**
 * Text pasted from Word, Google Docs or a web page, with its italics kept as
 * marks. `plain` is the clipboard's `text/plain` - the text an ordinary paste
 * would give, so lines and stanzas come out exactly as they always have -
 * and `html` its `text/html`, read only for which words are italic. Returns
 * null when nothing italic was found, so the caller lets the paste happen.
 *
 * Runs in the browser (it needs DOMParser).
 */
export function withItalicFromHtml(plain: string, html: string): string | null {
  if (typeof DOMParser === "undefined" || !html || !plain) return null;
  const body = new DOMParser().parseFromString(html, "text/html").body;
  if (!body) return null;

  return overlayItalic(plain, htmlRuns(body));
}

/**
 * The pure half of `withItalicFromHtml`: `runs` are the formatted text's words
 * in order with their italic flag; they are found one after another in
 * `plain` and the italic ones marked. A run that cannot be found is skipped.
 */
export function overlayItalic(plain: string, runs: InlineRun[]): string | null {
  if (!runs.some((run) => run.italic)) return null;

  const text = plain.replace(/\r\n?/g, "\n");
  const ranges: [number, number][] = [];
  let cursor = 0;
  for (const run of runs) {
    const words = run.text.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const pattern = new RegExp(words.map(escapeRegExp).join("\\s+"), "gu");
    pattern.lastIndex = cursor;
    const found = pattern.exec(text);
    if (!found) continue;
    const start = found.index;
    const end = start + found[0].length;
    cursor = end;
    if (!run.italic || !/[\p{L}\p{N}]/u.test(found[0])) continue;
    // Italic inside a word (`по*ка*`) cannot be marked: leave it plain.
    if (/[\p{L}\p{N}]/u.test(text[start - 1] ?? "") || /[\p{L}\p{N}]/u.test(text[end] ?? "")) continue;
    const last = ranges.at(-1);
    if (last && /^[ \t]*$/.test(text.slice(last[1], start))) last[1] = end;
    else ranges.push([start, end]);
  }
  if (!ranges.length) return null;

  let out = text;
  for (const [start, end] of ranges.reverse()) {
    const marked = out
      .slice(start, end)
      .split("\n")
      .map((line) => {
        const lead = line.match(/^\s*/)?.[0] ?? "";
        const tail = line.match(/\s*$/)?.[0] ?? "";
        const words = line.slice(lead.length, line.length - tail.length);
        return words ? `${lead}*${words}*${tail}` : line;
      })
      .join("\n");
    out = out.slice(0, start) + marked + out.slice(end);
  }
  return out;
}

function htmlRuns(root: Element): InlineRun[] {
  const runs: InlineRun[] = [];
  const isItalic = (element: Element, inherited: boolean) => {
    const tag = element.tagName.toLowerCase();
    const style = (element.getAttribute("style") ?? "").toLowerCase().replace(/\s+/g, "");
    // `(^|;)`: Word writes `mso-bidi-font-style:normal` on its own italics.
    if (/(^|;)font-style:normal/.test(style)) return false;
    if (tag === "i" || tag === "em" || /(^|;)font-style:(italic|oblique)/.test(style)) return true;
    return inherited;
  };
  const walk = (node: Node, italic: boolean) => {
    if (node.nodeType === 3) {
      const value = (node.textContent ?? "").replace(/\s+/g, " ");
      const last = runs.at(-1);
      if (!value.trim()) {
        if (last && value) last.text += " ";
        return;
      }
      if (last && last.italic === italic) last.text += value;
      else runs.push({ text: value, italic });
      return;
    }
    if (node.nodeType !== 1) return;
    const element = node as Element;
    if (/^(style|script|head|title|meta)$/i.test(element.tagName)) return;
    const here = isItalic(element, italic);
    for (const child of element.childNodes) walk(child, here);
    // A block or a line break ends a word, even where the HTML has no space.
    if (/^(p|div|li|h[1-6]|blockquote|br|tr|td)$/i.test(element.tagName)) {
      const last = runs.at(-1);
      if (last) last.text += " ";
    }
  };
  walk(root, false);
  return runs;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
