# Italics in a bok's text

An author's italics carry meaning: a pronoun set in italics says it is not the
plain word. A bok's text is plain text, so italics are kept in the text itself
as a mark, and every surface decides whether to draw it or take it out.

## The mark

`*слово*`, `*два слова*`: an asterisk tight against the words on both sides,
inside one line. An opening asterisk may not follow a letter or digit, a
closing one may not be followed by one. That is strict on purpose: the
catalogue already uses the asterisk on its own (`* * *` between parts, `К***`,
a footnote star after a word), and none of those reads as italics. Checked on
the whole catalogue on 2026-12-09: 8 texts with an asterisk, no pair.

The rule lives in `lib/boks/italic.ts` and is repeated in two places that
cannot import it: `lib/boks/poetry/build-manifest.mjs` (plain node) and
`boks_strip_italic` in `supabase/migrations/20261209120000_boks_italic_marks.sql`.
Tests hold all three to the same answers (`lib/boks/italic.test.ts`,
`lib/boks/poetry/build-manifest-italic.test.ts`, `scripts/local-supabase/checks.sql`).

## Where it is drawn

`components/boks/italic-text.tsx` (`ItalicText`) turns a line into `<em>`:
the reader, study reader, the author game, the composer and publishing
previews, Studio moderation and the bok inspector, the author-page preview and
the Workshop's voice step. A passage mark from a letter is placed on the plain
text and keeps the italics inside it.

In a Series a token carries `italic: true` and is drawn in the display font's
italic face (`.poem__word--italic`; Playfair Display italic is loaded only
when a page draws one). The builder reads the marks from the lines it is given
and aligns the plain words; the Series worker sends ElevenLabs the text without
marks. The stanza fit measures italic words with the upright widths. Playfair's
Cyrillic italic is narrower (a prose text: 0.978 of the upright at weight 400,
0.996 at 600; «его» 0.85-0.89; measured 2026-12-09), so the fit stays on the
safe side.

## Where it is taken out

Everything that treats the text as plain words calls `stripItalic`: share
descriptions and story-kit lines, titles from the first line, excerpts,
cover prompts, the teleprompters, the cinema narrator. In the database the
voice fingerprint, the passage key, `boks_title_from_text` and the letter of
the day's line read the text without marks, so marking a word italic does not
make an author's recording old, and a text without italics gets exactly the
values it had before.

## Making italics

Every field where an author or the team writes a bok's text has a «Курсив»
button with a one-line hint (`components/boks/italic-editing.tsx`): select
words and press it; pressing it again takes the mark off. On a computer ⌘I
(Mac) or Ctrl+I does the same. The hint never names a key, because authors
write from phones too; the shortcut is only in the button's tooltip, in the
computer's own words. A
paste from Word, Google Docs or a web page keeps the document's italics: the
plain-text paste is kept as it is (lines and stanzas exactly as before) and the
italic words found in the HTML are marked. An uploaded `.docx` keeps them too
(`docxXmlToText`). Italics inside a word (`по*ка*`) cannot be marked and stay
plain.
