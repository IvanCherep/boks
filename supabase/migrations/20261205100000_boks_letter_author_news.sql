-- The daily letter grows into a short page for the day (2026-12-05): the
-- reader's line, the day's holiday, a poet of the day (static, from
-- `public/almanac/`) and news from the authors the reader follows. This is
-- the last part: what the followed authors published in the week up to the
-- end of the letter's day.
--
-- An author is followed two ways: an account (`author_follows`, the older
-- author sheet) or a page (`author_space_follows`). A bok that is both comes
-- once, as its page shows it. `follows` says whether the reader follows
-- anyone at all, so the letter can say where news would come from. Only published boks; a suspended author's
-- account-backed boks are left out. Read-only: nothing is recorded.

create or replace function public.get_letter_author_news(p_day date, p_limit integer default 6)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.boks_require_reader_account();
  v_zone text := coalesce((select z.time_zone from public.reader_time_zones z where z.user_id = v_uid), 'Europe/Moscow');
  v_end timestamptz;
  v_start timestamptz;
begin
  if p_day is null or p_day > (now() at time zone v_zone)::date + 1 or p_day < date '2026-01-01' then
    return jsonb_build_object('follows', false, 'items', '[]'::jsonb);
  end if;
  v_end := (p_day + 1)::timestamp at time zone v_zone;
  v_start := v_end - interval '7 days';

  return jsonb_build_object(
    'follows', exists (select 1 from public.author_follows f where f.follower_user_id = v_uid)
      or exists (select 1 from public.author_space_follows f where f.follower_user_id = v_uid),
    'items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'bokId', n.bok_id::text,
      'title', n.title,
      'authorName', n.author_name,
      'authorHandle', n.author_handle,
      'photoVersion', n.photo_version,
      'format', n.format,
      'at', n.at
    ) order by n.at desc)
    from (
     select d.* from (
      select distinct on (u.bok_id) u.*
      from (
        select w.bok_id, r.title, coalesce(s.name, '@' || s.handle) as author_name, s.handle as author_handle,
          case when s.photo is null then null else s.photo_version end as photo_version,
          public.boks_space_bok_format(s.id, w.bok_id) ->> 'format' as format,
          w.published_at as at, 0 as preference
        from public.author_space_follows f
        join public.author_spaces s on s.id = f.space_id and s.status = 'published'
        join public.author_space_works w on w.space_id = s.id and w.status = 'published' and w.bok_id is not null
        join public.reels r on r.id = w.bok_id and r.status = 'published'
        where f.follower_user_id = v_uid
          and w.published_at >= v_start and w.published_at < v_end
        union all
        select r.id, r.title, r.author_name, nullif(i.handle, ''), null::integer, 'text',
          coalesce(r.reviewed_at, r.created_at), 1
        from public.author_follows f
        join public.reels r on r.author_user_id = f.author_user_id and r.status = 'published'
        join public.user_profiles p on p.user_id = f.author_user_id and p.banned_at is null
        left join public.boks_reader_identities i on i.user_id = f.author_user_id
        where f.follower_user_id = v_uid
          and coalesce(r.reviewed_at, r.created_at) >= v_start and coalesce(r.reviewed_at, r.created_at) < v_end
      ) u
      order by u.bok_id, u.preference
     ) d
     where d.at is not null
     order by d.at desc
     limit least(greatest(coalesce(p_limit, 6), 1), 12)
    ) n
  ), '[]'::jsonb));
end;
$$;
revoke all on function public.get_letter_author_news(date, integer) from public, anon, authenticated;
grant execute on function public.get_letter_author_news(date, integer) to authenticated;
