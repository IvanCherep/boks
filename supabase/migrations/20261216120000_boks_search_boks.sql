-- Search across published boks by title, author or a line of the text
-- (the reader's Search page, redesign v130, 2026-12-16).
--
-- Additive: one new function, nothing existing changes. Bounded like
-- `search_boks_authors`: at most 30 rows a call, a query of at most 100
-- characters, and nothing under two letters. Only `published_boks`, the same
-- set a shared link can open, so a result never names a draft.
--
-- Matching folds case and ё/е and treats any run of spaces, line breaks and
-- punctuation as one gap, so «мороз и солнце» finds «Мороз и солнце; день
-- чудесный!» across a line break. The line shown is the author's own text
-- around the match, one per bok.

-- The words around a match in one paragraph of a text, as the author wrote
-- them (line breaks become spaces, italics markers go): up to 40 characters
-- before it, 60 after, never more than 160 in all, cut at word boundaries.
create or replace function public.boks_search_excerpt(p_text text, p_pattern text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_flat text;
  v_key text;
  v_at integer;
  v_stop integer;
  v_from integer;
  v_to integer;
  v_length integer;
  v_chunk text;
  v_space integer;
begin
  select regexp_replace(btrim(replace(l.line, '*', '')), '\s+', ' ', 'g')
    into v_flat
    from regexp_split_to_table(coalesce(p_text, ''), E'\n\\s*\n') with ordinality as l(line, n)
    where translate(lower(regexp_replace(l.line, '\s+', ' ', 'g')), 'ё', 'е') ~ p_pattern
    order by l.n
    limit 1;
  if v_flat is null then return null; end if;
  v_key := translate(lower(v_flat), 'ё', 'е');
  v_length := char_length(v_flat);
  v_at := regexp_instr(v_key, p_pattern);
  if v_at = 0 or char_length(v_key) <> v_length then return left(v_flat, 160); end if;
  v_stop := regexp_instr(v_key, p_pattern, 1, 1, 1);
  v_from := greatest(1, v_at - 40);
  -- Start on a word: step forward past the partial one.
  if v_from > 1 and substr(v_flat, v_from - 1, 1) <> ' ' then
    v_from := coalesce(nullif(strpos(substr(v_flat, v_from, v_at - v_from), ' '), 0) + v_from, v_at);
  end if;
  v_to := least(v_length, v_stop + 59, v_from + 159);
  if v_to < v_length then
    -- End on a word: drop the partial one, unless that would cut the match.
    v_chunk := substr(v_flat, v_from, v_to - v_from + 1);
    v_space := strpos(reverse(v_chunk), ' ');
    if v_space > 0 and v_to - v_space >= v_stop - 1 then v_to := v_to - v_space; end if;
  end if;
  return case when v_from > 1 then '…' else '' end
    || btrim(substr(v_flat, v_from, v_to - v_from + 1))
    || case when v_to < v_length then '…' else '' end;
end;
$$;

revoke all on function public.boks_search_excerpt(text, text) from public, anon, authenticated;

create or replace function public.search_boks(
  p_query text default '',
  p_limit integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 30);
  v_words text[];
  v_pattern text;
  v_rows jsonb;
  v_count integer;
begin
  -- Letters and digits only: nothing a reader types reaches the pattern as syntax.
  select coalesce(array_agg(m[1]), array[]::text[])
    into v_words
    from regexp_matches(translate(lower(left(coalesce(p_query, ''), 100)), 'ё', 'е'), '([[:alnum:]]+)', 'g') as m;
  if char_length(array_to_string(v_words, '')) < 2 then
    return jsonb_build_object('results', '[]'::jsonb, 'hasMore', false);
  end if;
  v_pattern := array_to_string(v_words, '[^[:alnum:]]+');

  with keyed as (
    select b.id, b.slug, b.title, b.author_name, b.author_handle, b.cover_version, b.created_at, b.text,
      translate(lower(coalesce(b.title, '')), 'ё', 'е') as title_key,
      translate(lower(coalesce(b.author_name, '') || ' ' || coalesce(b.author_handle, '')), 'ё', 'е') as author_key,
      translate(lower(coalesce(b.text, '')), 'ё', 'е') as text_key
    from public.published_boks b
  ),
  matched as (
    select k.*,
      case
        when k.title_key ~ ('(^|[^[:alnum:]])' || v_pattern) then 0
        when k.author_key ~ ('(^|[^[:alnum:]])' || v_pattern) then 1
        when k.title_key ~ v_pattern then 2
        when k.text_key ~ ('(^|[^[:alnum:]])' || v_pattern || '($|[^[:alnum:]])') then 3
        else 4
      end as rank,
      not (k.title_key ~ v_pattern or k.author_key ~ v_pattern) as by_line
    from keyed k
    where k.title_key ~ v_pattern or k.author_key ~ v_pattern or k.text_key ~ v_pattern
  ),
  page as (
    select m.* from matched m
    order by m.rank, m.created_at desc, m.id
    limit v_limit + 1
  ),
  shown as (
    select p.*,
      case when p.by_line then public.boks_search_excerpt(p.text, v_pattern) end as line
    from page p
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id,
      'slug', s.slug,
      'title', s.title,
      'authorName', s.author_name,
      'authorHandle', s.author_handle,
      'coverVersion', s.cover_version,
      'line', s.line
    ) order by s.rank, s.created_at desc, s.id), '[]'::jsonb),
    count(*)::integer
  into v_rows, v_count
  from shown s;

  if v_count > v_limit then
    v_rows := v_rows - v_limit;
  end if;

  return jsonb_build_object('results', v_rows, 'hasMore', v_count > v_limit);
end;
$$;

revoke all on function public.search_boks(text, integer) from public, anon, authenticated;
grant execute on function public.search_boks(text, integer) to anon, authenticated;
