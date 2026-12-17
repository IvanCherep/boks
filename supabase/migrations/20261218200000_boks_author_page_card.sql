-- The author page says whether its визитка has anything on it (links or
-- materials): the page then shows a «Ресурсы» button leading to /@handle/card.
-- Same answer as before (20261212200000_boks_author_books.sql), plus `card`.
create or replace function public.get_boks_author_page(p_handle text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select jsonb_build_object(
        'name', s.name,
        'photoVersion', case when s.photo is null then null else s.photo_version end,
        'stagePhoto', s.stage_photo,
        'shareCard', s.share_card,
        'shareVideo', s.share_video,
        'books', (select count(*)::integer from public.author_books k where k.space_id = s.id),
        'card', exists (select 1 from public.author_card_channels c where c.space_id = s.id and c.deleted_at is null)
             or exists (select 1 from public.author_card_materials m where m.space_id = s.id and m.deleted_at is null)
      )
      from public.user_profiles p
      join public.author_spaces s on s.owner_user_id = p.user_id and s.status = 'published'
      where lower(p.handle) = lower(btrim(ltrim(coalesce(p_handle, ''), '@')))
        and p.banned_at is null
    ),
    (
      select jsonb_build_object(
        'name', s.name,
        'photoVersion', case when s.photo is null then null else s.photo_version end,
        'stagePhoto', s.stage_photo,
        'kind', 'editorial',
        'shareCard', s.share_card,
        'shareVideo', s.share_video,
        'books', (select count(*)::integer from public.author_books k where k.space_id = s.id),
        'card', exists (select 1 from public.author_card_channels c where c.space_id = s.id and c.deleted_at is null)
             or exists (select 1 from public.author_card_materials m where m.space_id = s.id and m.deleted_at is null)
      )
      from public.author_spaces s
      where s.kind = 'editorial' and s.status = 'published'
        and lower(s.handle) = lower(btrim(ltrim(coalesce(p_handle, ''), '@')))
    )
  );
$$;

revoke all on function public.get_boks_author_page(text) from public, anon, authenticated;
grant execute on function public.get_boks_author_page(text) to anon, authenticated;
