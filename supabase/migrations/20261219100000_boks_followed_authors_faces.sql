-- You -> Library -> «Подписки»: a followed author shows their portrait and their name.
--
-- `get_my_followed_authors` returned only the account's @handle, so the tile in «Вы»
-- stayed an empty colour block and the list showed @handles with a letter instead of
-- a face. The author's open page (author_spaces, kind 'author', published) has both.
-- Additive: the old keys keep their meaning for tabs still running the previous script;
-- `name` and `photoVersion` are new.
create or replace function public.get_my_followed_authors()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'authorUserId', f.author_user_id::text,
      'authorName', coalesce(p.handle, ''),
      'authorHandle', coalesce(p.handle, ''),
      'name', nullif(btrim(page.name), ''),
      'photoVersion', page.photo_version,
      'followedAt', f.created_at,
      'published', (
        select count(*)::integer from public.reels r
        where r.author_user_id = f.author_user_id and r.status = 'published'
      )
    ) order by f.created_at desc)
    from public.author_follows f
    left join public.user_profiles p on p.user_id = f.author_user_id
    left join lateral (
      select s.name, case when s.photo is null then null else s.photo_version end as photo_version
      from public.author_spaces s
      where s.owner_user_id = f.author_user_id and s.kind = 'author' and s.status = 'published'
      order by s.published_at desc nulls last
      limit 1
    ) page on true
    where f.follower_user_id = v_uid
  ), '[]'::jsonb);
end;
$$;
