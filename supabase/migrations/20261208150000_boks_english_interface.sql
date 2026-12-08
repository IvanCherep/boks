-- English interface, step 2 (2026-12-08).
--
-- 1. The interface language a person reads boks in, kept on their profile so
--    letters (the daily letter, platform news) are written in it. The browser
--    saves it (`set_my_ui_language`) whenever a signed-in page opens or the
--    person changes it. Null: not seen yet; letters then stay Russian, as before.
-- 2. An author's name in Latin letters (`author_spaces.name_latin`), set by the
--    team in Studio, shown only in the English interface. Authors never see or
--    type it; without one the browser transliterates the name.
-- 3. The daily letter's batch carries the language; the Series registry carries
--    the Latin names. Both functions keep their signatures and every field the
--    live code reads: only a key is added.
-- 4. The line of the day: a reader who chose no reading languages gets lines in
--    their interface language, not in any language (which meant Russian).

alter table public.user_profiles
  add column if not exists ui_language text
  check (ui_language in ('en', 'ru'));

comment on column public.user_profiles.ui_language is
  'Interface language last seen by this person (en/ru): the language of their letters. Null until a signed-in page saves it.';

create or replace function public.set_my_ui_language(p_language text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_language not in ('en', 'ru') then
    return;
  end if;
  update public.user_profiles
  set ui_language = p_language
  where user_id = auth.uid() and ui_language is distinct from p_language;
end;
$$;

revoke all on function public.set_my_ui_language(text) from public, anon;
grant execute on function public.set_my_ui_language(text) to authenticated;

alter table public.author_spaces
  add column if not exists name_latin text
  check (name_latin is null or char_length(btrim(name_latin)) between 1 and 60);

comment on column public.author_spaces.name_latin is
  'The author''s name in Latin letters for the English interface, chosen by the team. Never shown in Russian.';

-- Studio: every page's Latin name, and setting one (empty clears it).
create or replace function public.boks_admin_author_latin_names()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_boks_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_object_agg(s.id::text, s.name_latin)
    from public.author_spaces s
    where s.name_latin is not null
  ), '{}'::jsonb);
end;
$$;

create or replace function public.boks_admin_set_author_name_latin(p_space_id uuid, p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
begin
  if not public.is_boks_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if v_name is not null and char_length(v_name) > 60 then
    raise exception 'The Latin name is too long (60 characters at most).' using errcode = '22001';
  end if;
  if v_name ~ '[А-Яа-яЁё]' then
    raise exception 'The Latin name must be written in Latin letters.' using errcode = '22023';
  end if;
  update public.author_spaces set name_latin = v_name where id = p_space_id;
  if not found then
    raise exception 'No such author page.' using errcode = 'P0002';
  end if;
  return v_name;
end;
$$;

revoke all on function public.boks_admin_author_latin_names() from public, anon;
revoke all on function public.boks_admin_set_author_name_latin(uuid, text) from public, anon;
grant execute on function public.boks_admin_author_latin_names() to authenticated;
grant execute on function public.boks_admin_set_author_name_latin(uuid, text) to authenticated;

-- The Series registry, as in 20261202120000, plus 'latin'.
create or replace function public.get_boks_series_registry()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.get_boks_series_registry() from public;
grant execute on function public.get_boks_series_registry() to anon, authenticated;

-- The daily letter's batch, as in 20261203180000, plus each person's 'language'.
create or replace function public.boks_notification_digest_batch(p_until timestamptz, p_limit integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  with owners as (
    select r.id as bok_id, r.author_user_id as user_id from public.reels r
    where r.author_user_id is not null and r.status = 'published'
    union
    select w.bok_id, s.owner_user_id from public.author_space_works w
    join public.author_spaces s on s.id = w.space_id
    join public.reels r on r.id = w.bok_id and r.status = 'published'
    where s.owner_user_id is not null and s.kind = 'author' and s.status <> 'merged'
  ),
  people as (
    select u.id as user_id, u.email, up.ui_language,
      coalesce(p.daily_author, true) as daily_author,
      coalesce(p.daily_reader, true) as daily_reader,
      greatest(coalesce(p.daily_through, p_until - interval '1 day'), p_until - interval '3 days') as since
    from auth.users u
    join public.user_profiles up on up.user_id = u.id and up.banned_at is null
    left join public.notification_preferences p on p.user_id = u.id
    where u.email is not null and u.email <> '' and not coalesce(u.is_anonymous, false)
      and (coalesce(p.daily_author, true) or coalesce(p.daily_reader, true))
  ),
  actors as (
    select i.user_id, i.handle, case when i.complete then i.display_name end as name
    from public.boks_reader_identities i
    where i.banned_at is null
  ),
  author_events as (
    select o.user_id, 'like' as type, l.reel_id as bok_id, l.user_id as actor_id, null::bigint as comment_id, null::text as body, null::uuid as reply_to_id, false as reply_to_you, l.created_at as at
    from public.likes l join owners o on o.bok_id = l.reel_id
    where l.created_at > p_until - interval '3 days' and l.created_at <= p_until and l.user_id <> o.user_id
    union all
    select o.user_id, 'comment', c.reel_id, c.user_id, c.id, c.body, parent.user_id, coalesce(parent.user_id = o.user_id, false), c.created_at
    from public.comments c join owners o on o.bok_id = c.reel_id
    left join public.comments parent on parent.id = c.parent_comment_id
    where c.created_at > p_until - interval '3 days' and c.created_at <= p_until and c.user_id <> o.user_id
  ),
  reader_events as (
    select mine.user_id, 'reply' as type, c.reel_id as bok_id, c.user_id as actor_id, mine.id as yours_id, mine.body as yours, c.body, c.created_at as at
    from public.comments c join public.comments mine on mine.id = c.parent_comment_id
    where c.created_at > p_until - interval '3 days' and c.created_at <= p_until and c.user_id <> mine.user_id
    union all
    select mine.user_id, 'comment_like', mine.reel_id, cl.user_id, mine.id, mine.body, null, cl.created_at
    from public.comment_likes cl join public.comments mine on mine.id = cl.comment_id
    where cl.created_at > p_until - interval '3 days' and cl.created_at <= p_until and cl.user_id <> mine.user_id
  ),
  author_rows as (
    select e.*, a.handle, a.name, rt.handle as reply_to_handle, rt.name as reply_to_name
    from author_events e
    join people p on p.user_id = e.user_id and p.daily_author and e.at > p.since
    join actors a on a.user_id = e.actor_id
    left join actors rt on rt.user_id = e.reply_to_id
  ),
  reader_rows as (
    select e.*, a.handle, a.name,
      exists (select 1 from owners o where o.bok_id = e.bok_id and o.user_id = e.actor_id) as from_author
    from reader_events e
    join people p on p.user_id = e.user_id and p.daily_reader and e.at > p.since
    join actors a on a.user_id = e.actor_id
    where not exists (select 1 from owners o where o.bok_id = e.bok_id and o.user_id = e.user_id)
  ),
  chosen as (
    select p.user_id, p.email, p.since, p.ui_language,
      exists (select 1 from author_rows ar where ar.user_id = p.user_id) as has_author,
      greatest(
        (select max(ar.at) from author_rows ar where ar.user_id = p.user_id),
        (select max(rr.at) from reader_rows rr where rr.user_id = p.user_id)
      ) as latest
    from people p
    where exists (select 1 from author_rows ar where ar.user_id = p.user_id)
       or exists (select 1 from reader_rows rr where rr.user_id = p.user_id)
    order by has_author desc, latest desc
    limit greatest(p_limit, 0)
  ),
  tokens as (
    insert into public.notification_preferences (user_id, daily_through)
    select c.user_id, c.since from chosen c
    on conflict (user_id) do update set updated_at = public.notification_preferences.updated_at
    returning user_id, unsubscribe_token
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'userId', c.user_id,
    'email', c.email,
    'language', coalesce(c.ui_language, 'ru'),
    'token', t.unsubscribe_token,
    'since', c.since,
    'author', coalesce((
      select jsonb_agg(jsonb_build_object(
        'type', ar.type, 'bokId', ar.bok_id, 'slug', r.slug, 'title', r.title,
        'handle', ar.handle, 'name', ar.name, 'body', ar.body,
        'replyToHandle', ar.reply_to_handle, 'replyToName', ar.reply_to_name, 'replyToYou', ar.reply_to_you, 'at', ar.at
      ) order by ar.at)
      from (select * from author_rows x where x.user_id = c.user_id order by x.at desc limit 300) ar
      join public.reels r on r.id = ar.bok_id
    ), '[]'::jsonb),
    'reader', coalesce((
      select jsonb_agg(jsonb_build_object(
        'type', rr.type, 'bokId', rr.bok_id, 'slug', r.slug, 'title', r.title,
        'yoursId', rr.yours_id, 'yours', rr.yours, 'handle', rr.handle, 'name', rr.name,
        'body', rr.body, 'fromAuthor', rr.from_author, 'at', rr.at
      ) order by rr.at)
      from (select * from reader_rows x where x.user_id = c.user_id order by x.at desc limit 300) rr
      join public.reels r on r.id = rr.bok_id
    ), '[]'::jsonb)
  ) order by c.has_author desc, c.latest desc), '[]'::jsonb)
  into v_result
  from chosen c
  join tokens t on t.user_id = c.user_id;
  return v_result;
end;
$$;

revoke all on function public.boks_notification_digest_batch(timestamptz, integer) from public, anon, authenticated;

-- The line of the day, as in 20261117100000, choosing by the interface language when no reading language is set.
create or replace function public.open_daily_letter(p_time_zone text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.boks_require_reader_account();
  v_today record;
  v_day_start timestamptz;
  v_letter public.daily_letters;
  v_pick record;
  v_editorial record;
  -- The reader's own languages, as the feed honours them; none chosen is the
  -- interface language (2026-12-08: an English reader was given Russian lines),
  -- and only with neither every language.
  v_languages text[] := (
    select coalesce(nullif(p.reading_languages, '{}'), case when p.ui_language is not null then array[p.ui_language] end)
    from public.user_profiles p where p.user_id = v_uid
  );
begin
  select * into v_today from public.boks_reader_today(v_uid, p_time_zone);
  v_day_start := v_today.day::timestamp at time zone v_today.time_zone;

  select * into v_letter from public.daily_letters l where l.recipient_user_id = v_uid and l.letter_date = v_today.day;
  if v_letter.recipient_user_id is not null then
    return public.boks_daily_letter_json(v_letter);
  end if;

  -- One chooser per date at a time: the counts below must include the letter
  -- a parallel opening is about to take.
  perform pg_advisory_xact_lock(hashtextextended('boks-daily-letter:' || v_today.day::text, 0));
  select * into v_letter from public.daily_letters l where l.recipient_user_id = v_uid and l.letter_date = v_today.day;
  if v_letter.recipient_user_id is not null then
    return public.boks_daily_letter_json(v_letter);
  end if;

  select c.* into v_pick
  from (
    select
      l.id, l.sender_user_id, l.bok_id, l.passage, l.passage_key,
      exists (
        select 1 from public.daily_letters r
        where r.recipient_user_id = v_uid and r.bok_id = l.bok_id and r.passage_key = l.passage_key
          and r.letter_date > v_today.day - 60
      ) as repeat_for_me,
      (select count(*) from public.daily_letters t where t.letter_date = v_today.day and t.shared_line_id = l.id) as given_today,
      (select count(*) from public.daily_letters t where t.letter_date = v_today.day and t.sender_user_id = l.sender_user_id) as sender_today
    from public.shared_lines l
    join public.reels b on b.id = l.bok_id and b.status = 'published' and (v_languages is null or b.language = any (v_languages))
    join public.user_profiles s on s.user_id = l.sender_user_id and s.banned_at is null
    where l.sender_user_id <> v_uid
      and l.created_at < v_day_start
      and l.created_at > v_day_start - interval '7 days'
  ) c
  order by c.repeat_for_me, c.given_today, c.sender_today, random()
  limit 1;

  if v_pick.id is not null then
    insert into public.daily_letters (recipient_user_id, letter_date, source, shared_line_id, sender_user_id, bok_id, passage, passage_key)
    values (v_uid, v_today.day, 'reader', v_pick.id, v_pick.sender_user_id, v_pick.bok_id, v_pick.passage, v_pick.passage_key);
  else
    select * into v_editorial from public.boks_editorial_line(v_uid, v_today.day, v_languages);
    if v_editorial.bok_id is null and v_languages is not null then
      -- No short catalogue text in the reader's languages: any, rather than no letter.
      select * into v_editorial from public.boks_editorial_line(v_uid, v_today.day, null);
    end if;
    if v_editorial.bok_id is null then
      return null;
    end if;
    insert into public.daily_letters (recipient_user_id, letter_date, source, bok_id, passage, passage_key)
    values (v_uid, v_today.day, 'editorial', v_editorial.bok_id, v_editorial.passage, public.boks_passage_key(v_editorial.passage));
  end if;

  select * into v_letter from public.daily_letters l where l.recipient_user_id = v_uid and l.letter_date = v_today.day;
  return public.boks_daily_letter_json(v_letter);
end;
$$;
