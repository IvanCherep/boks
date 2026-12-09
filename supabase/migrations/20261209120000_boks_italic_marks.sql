-- Italics in a bok's text (docs/italics.md).
--
-- An author's italics are kept in the text itself as `*слово*`: an asterisk
-- tight against the words on both sides, within one line. The site draws them;
-- everything here that reads the text as plain words takes them out first, so
-- marking a word italic is not a change of words:
--
--   * a recording stays current (boks_voice_fingerprint);
--   * a line a reader marks still matches the text (boks_passage_key);
--   * an untitled bok is not named «*Слово* …» (boks_title_from_text);
--   * the letter of the day quotes plain words (boks_editorial_line).
--
-- For a text without italics every function returns exactly what it did, so
-- no stored fingerprint, title or passage changes. The rule is the one in
-- lib/boks/italic.ts (scripts/local-supabase/checks.sql holds both to it).

create or replace function public.boks_strip_italic(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  -- `[^*\n]*` cannot pass an asterisk, so greedy is as short as it gets.
  -- Letters are named as well as [:alnum:]: the class follows the locale.
  select regexp_replace(
    coalesce(p_text, ''),
    '(?<![[:alnum:]А-яЁё*])\*([^[:space:]*](?:[^*\n]*[^[:space:]*])?)\*(?![[:alnum:]А-яЁё*])',
    '\1',
    'g'
  );
$$;
revoke all on function public.boks_strip_italic(text) from public, anon, authenticated;

create or replace function public.boks_voice_fingerprint(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(encode(sha256(convert_to(btrim(regexp_replace(public.boks_strip_italic(p_text), '[ \t\r\n]+', ' ', 'g'), ' '), 'UTF8')), 'hex'), 16);
$$;
revoke all on function public.boks_voice_fingerprint(text) from public, anon, authenticated;

create or replace function public.boks_passage_key(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(lower(btrim(regexp_replace(
    translate(public.boks_strip_italic(p_text), U&'\00A0\202F\2007\2009\200A', '     '),
    '\s+', ' ', 'g'))), 'ё', 'е');
$$;
revoke all on function public.boks_passage_key(text) from public, anon, authenticated;

-- The title and the letter's line: the existing functions keep their bodies
-- under a new name and are given plain text, or have their answer made plain.
alter function public.boks_title_from_text(text) rename to boks_title_from_plain_text;

create function public.boks_title_from_text(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select public.boks_title_from_plain_text(public.boks_strip_italic(p_text));
$$;

alter function public.boks_editorial_line(uuid, date, text[]) rename to boks_editorial_line_marked;

create function public.boks_editorial_line(p_user_id uuid, p_date date, p_languages text[], out bok_id uuid, out passage text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.bok_id, nullif(public.boks_strip_italic(m.passage), '')
  from public.boks_editorial_line_marked(p_user_id, p_date, p_languages) m;
$$;
revoke all on function public.boks_editorial_line(uuid, date, text[]) from public, anon, authenticated;
revoke all on function public.boks_editorial_line_marked(uuid, date, text[]) from public, anon, authenticated;
