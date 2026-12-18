-- Feed covers: a bok whose Series the team hid keeps that Series' picture.
--
-- `get_boks_series_registry` lists a hidden Series only by its bok id, so the
-- browser had no picture for it and the 32 poems hidden on 2026-12-03 (synthetic
-- voice) showed a letter on a colour field in the feed. The function is the one
-- live since 20261208150000 plus `hiddenCovers` ({bokId: {cover, coverFocus}});
-- older scripts ignore the new key.
create or replace function public.get_boks_series_registry()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'pieces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'bokId', r.bok_id::text,
        'format', r.format,
        'formatVersion', r.format_version,
        'manifest', case when r.format = 'poem' then public.series_manifest_path(r.storage, r.storage_key) end,
        'language', r.language,
        'title', r.title,
        'author', r.author_name,
        'cover', r.cover,
        'coverFocus', r.cover_focus,
        'seconds', r.duration_seconds,
        'scenes', r.scenes,
        'moments', r.moments,
        'premieredOn', to_char(r.premiered_on, 'YYYY-MM-DD')
      ) order by r.premiered_on desc nulls last, r.shelf_rank nulls last, r.created_at, r.bok_id)
      from public.series r
      join public.published_boks b on b.id = r.bok_id
      where r.state = 'published'
        and (
          r.author_space_id is null
          or exists (
            select 1
            from public.author_space_works w
            join public.author_spaces s on s.id = w.space_id
            join public.user_profiles p on p.user_id = s.owner_user_id and p.banned_at is null
            where w.bok_id = r.bok_id and w.status = 'published' and w.series_piece = r.storage_key
              and s.series_shelf and s.status = 'published'
              and s.kind = 'author' and p.handle is not null and b.author_user_id = s.owner_user_id
          )
          -- A section made by hand vouches for its pieces (Прохоров, Мальо-Субботина).
          or exists (select 1 from public.series_shelf_sections c where r.bok_id = any (c.story_ids))
        )
    ), '[]'::jsonb),
    'hidden', coalesce((
      select jsonb_agg(r.bok_id::text order by r.bok_id)
      from public.series r
      where r.state = 'hidden' and r.bok_id is not null
        and not exists (select 1 from public.series o where o.bok_id = r.bok_id and o.state = 'published')
    ), '[]'::jsonb),
    -- A hidden Series' picture stays the bok's cover: hiding takes away the Series,
    -- not the picture (since 2026-12-03 the 32 hidden poems showed a letter instead).
    'hiddenCovers', coalesce((
      select jsonb_object_agg(r.bok_id::text, jsonb_build_object('cover', r.cover, 'coverFocus', r.cover_focus))
      from public.series r
      join public.published_boks b on b.id = r.bok_id
      where r.state = 'hidden' and r.cover is not null
        and not exists (select 1 from public.series o where o.bok_id = r.bok_id and o.state = 'published')
    ), '{}'::jsonb),
    'sections', public.boks_series_sections_json(),
    -- An author's name in Latin letters for the English interface, chosen by the team
    -- (`author_spaces.name_latin`); a name without one is transliterated in the browser.
    'latin', coalesce((
      select jsonb_object_agg(btrim(s.name), btrim(s.name_latin))
      from public.author_spaces s
      where s.name_latin is not null and nullif(btrim(s.name), '') is not null
        -- Only names already public: a published page, or a published Series' byline.
        and (s.status = 'published'
          or exists (select 1 from public.series r where r.state = 'published' and btrim(r.author_name) = btrim(s.name)))
    ), '{}'::jsonb)
  );
$function$;

revoke all on function public.get_boks_series_registry() from public;
grant execute on function public.get_boks_series_registry() to anon, authenticated;
