-- The author's cabinet, redesigned (design "Boks-Author-Desk", 2026-12-16).
--
-- What the new cabinet reads and writes that the server could not do yet:
--   * get_my_cabinet: the five totals over all of an author's boks (each
--     reader counted once, not once per bok) and a short line about every
--     piece of theirs (its Series, length, voice, the editors' answer), so the
--     library and the Workshop draw covers and steps without a call per piece;
--   * get_my_bok_submissions_page also lists the Workshop's drafts;
--   * get_my_bok_comments: a bok's comments with the comment each reply answers;
--   * the chat with the editors: a message can be about one bok (not only a
--     Series work), can carry a photo for the page, and the author can delete
--     their own; the author sees whether the editors have read it;
--   * check_my_handle: is the address free for this author.
-- Nothing here changes what existing functions return, only adds to it.

-- ------------------------------------------------------------ totals and pieces

create or replace function public.get_my_cabinet()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_space public.author_spaces;
begin
  if v_uid is null or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  select * into v_space from public.author_spaces where owner_user_id = v_uid and status <> 'merged';

  return jsonb_build_object(
    'asOf', now(),
    'summary', (
      with mine as (
        select r.id from public.reels r where r.author_user_id = v_uid
      ),
      reading as (
        select e.user_id, e.created_at
        from public.recommendation_events e
        join mine m on m.id = e.reel_id
        where e.surface = 'reader' and e.event_type <> 'impression'
          and e.user_id is distinct from v_uid
      )
      select jsonb_build_object(
        -- One reader of three boks is one reader.
        'readers', (select count(distinct user_id)::integer from reading),
        'readersWeek', (select count(distinct user_id)::integer from reading where created_at >= now() - interval '7 days'),
        'followers', (
          select count(distinct f.follower)::integer from (
            select af.follower_user_id as follower from public.author_follows af where af.author_user_id = v_uid
            union all
            select sf.follower_user_id from public.author_space_follows sf where sf.space_id = v_space.id
          ) f
          where f.follower is distinct from v_uid
        ),
        'likes', (select count(*)::integer from public.likes l join mine m on m.id = l.reel_id where l.user_id <> v_uid),
        'comments', (select count(*)::integer from public.comments c join mine m on m.id = c.reel_id)
      )
    ),
    'pieces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id::text,
        'title', r.title,
        'status', r.status,
        'updatedAt', r.updated_at,
        'createdAt', r.created_at,
        'publishedAt', case when r.status = 'published' then r.reviewed_at else null end,
        'slug', r.slug,
        'coverVersion', r.cover_version,
        'form', coalesce(ws.form, 'poem'),
        -- Only a draft shows its first lines in the library; the rest show a cover.
        'excerpt', case when r.status = 'draft' then left(r.text, 320) else null end,
        'chosenVoice', exists (select 1 from public.bok_voices v where v.bok_id = r.id),
        'decision', exists (select 1 from public.bok_editor_decisions d where d.bok_id = r.id),
        -- The Series made of it: the editors' work, the author's page work and the
        -- registry entry readers play (its length, cover and the cover's focus).
        'series', case when w.id is null and sw.bok_id is null and reg.id is null then null else jsonb_build_object(
          'state', sw.state,
          'workId', w.id::text,
          'workStatus', w.status,
          'seriesPiece', coalesce(w.series_piece, sw.series_piece, case when reg.storage = 'link-only' then reg.storage_key end),
          'seriesPublished', coalesce(w.series_published, false) or reg.state = 'published',
          'live', reg.state = 'published',
          'publishedAt', coalesce(w.published_at, sw.published_at),
          'seconds', coalesce((w.series_card ->> 'seconds')::numeric, reg.duration_seconds),
          'cover', reg.cover,
          'focus', coalesce(w.series_card ->> 'focus', reg.cover_focus)
        ) end
      ) order by r.created_at desc, r.id)
      from public.reels r
      left join public.bok_workshop ws on ws.bok_id = r.id
      left join public.bok_series_work sw on sw.bok_id = r.id
      left join public.series reg on reg.bok_id = r.id and reg.state <> 'withdrawn'
      left join lateral (
        select x.* from public.author_space_works x
        where x.bok_id = r.id and x.space_id = v_space.id and x.format = 'series' and x.status <> 'withdrawn'
        order by x.updated_at desc limit 1
      ) w on true
      where r.author_user_id = v_uid
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_my_cabinet() from public, anon, authenticated;
grant execute on function public.get_my_cabinet() to authenticated;

-- ------------------------------------------------------------ the library lists drafts

create or replace function public.get_my_bok_submissions_page(p_status text default '', p_query text default '', p_limit integer default 20, p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_is_anonymous boolean := coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false);
  v_status text := nullif(btrim(coalesce(p_status, '')), '');
  v_query text := lower(btrim(coalesce(p_query, '')));
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
begin
  if v_uid is null or v_is_anonymous then
    return jsonb_build_object(
      'items', '[]'::jsonb,
      'total', 0,
      'counts', jsonb_build_object('all', 0, 'draft', 0, 'pending_review', 0, 'published', 0, 'rejected', 0, 'archived', 0, 'withdrawn', 0)
    );
  end if;

  if v_status is not null and v_status not in ('draft', 'pending_review', 'published', 'rejected', 'archived', 'withdrawn') then
    raise exception 'Unknown status.' using errcode = '22023';
  end if;

  return (
    with mine as (
      select r.*
      from public.reels r
      where r.author_user_id = v_uid
        and r.status in ('draft', 'pending_review', 'published', 'rejected', 'archived', 'withdrawn')
    ),
    matching as (
      select m.*
      from mine m
      where (v_status is null or m.status = v_status)
        and (
          v_query = ''
          or strpos(lower(m.title), v_query) > 0
          or strpos(lower(coalesce(m.author_name, '')), v_query) > 0
        )
    ),
    page as (
      select m.*
      from matching m
      order by m.created_at desc, m.id
      limit v_limit offset v_offset
    )
    select jsonb_build_object(
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', p.id::text,
          'title', p.title,
          -- Only a piece that can go back into the editor carries its text.
          'body', case when p.status in ('rejected', 'withdrawn') then p.text else '' end,
          'excerpt', case when p.status = 'draft' then left(p.text, 320) else null end,
          'genre', p.genre,
          'mood', p.mood,
          'authorName', coalesce(p.author_name, ''),
          'minutes', p.minutes,
          'wordCount', coalesce(p.word_count, 0),
          'likes', (select count(*)::integer from public.likes l where l.reel_id = p.id and l.user_id <> v_uid),
          'comments', (select count(*)::integer from public.comments c where c.reel_id = p.id),
          'readers', (
            select count(distinct e.user_id)::integer
            from public.recommendation_events e
            where e.reel_id = p.id and e.surface = 'reader' and e.event_type <> 'impression'
              and e.user_id is distinct from v_uid
          ),
          'publishedAt', case when p.status = 'published' then p.reviewed_at else null end,
          'status', p.status,
          'withdrawnFromStatus', p.withdrawn_from_status,
          'withdrawnAt', p.withdrawn_at,
          'submittedAt', p.submitted_at,
          'reviewedAt', p.reviewed_at,
          'reviewNote', case when p.status = 'archived' then p.archive_reason else p.review_note end,
          'createdAt', p.created_at,
          'updatedAt', p.updated_at
        ) order by p.created_at desc, p.id)
        from page p
      ), '[]'::jsonb),
      'total', (select count(*)::integer from matching),
      'counts', jsonb_build_object(
        'all', (select count(*)::integer from mine),
        'draft', (select count(*)::integer from mine where status = 'draft'),
        'pending_review', (select count(*)::integer from mine where status = 'pending_review'),
        'published', (select count(*)::integer from mine where status = 'published'),
        'rejected', (select count(*)::integer from mine where status = 'rejected'),
        'archived', (select count(*)::integer from mine where status = 'archived'),
        'withdrawn', (select count(*)::integer from mine where status = 'withdrawn')
      )
    )
  );
end;
$function$;
revoke all on function public.get_my_bok_submissions_page(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.get_my_bok_submissions_page(text, text, integer, integer) to authenticated;

-- ------------------------------------------------------------ comments with their replies

create or replace function public.get_my_bok_comments(p_reel_id uuid, p_limit integer default 200)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_limit, 200), 1), 500);
begin
  if v_uid is null or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.reels r where r.id = p_reel_id and r.author_user_id = v_uid) then
    raise exception 'That boks is not available.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'total', (select count(*)::integer from public.comments c where c.reel_id = p_reel_id),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'body', c.body,
        'createdAt', c.created_at,
        'handle', commenter.handle,
        'mine', c.user_id = v_uid,
        'parentId', c.parent_comment_id,
        'likes', (select count(*)::integer from public.comment_likes cl where cl.comment_id = c.id)
      ) order by c.created_at desc, c.id desc)
      from (
        select * from public.comments
        where reel_id = p_reel_id
        order by created_at desc, id desc
        limit v_limit
      ) c
      left join public.user_profiles commenter on commenter.user_id = c.user_id
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_my_bok_comments(uuid, integer) from public, anon, authenticated;
grant execute on function public.get_my_bok_comments(uuid, integer) to authenticated;

-- ------------------------------------------------------------ the chat with the editors

alter table public.author_space_messages add column if not exists bok_id uuid references public.reels (id) on delete set null;
alter table public.author_space_messages add column if not exists photo bytea;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'author_space_messages_photo_check') then
    alter table public.author_space_messages add constraint author_space_messages_photo_check
      check (photo is null or (octet_length(photo) between 100 and 700000 and substring(photo from 1 for 3) = '\xffd8ff'::bytea));
  end if;
end;
$$;
create index if not exists author_space_messages_bok_idx on public.author_space_messages (bok_id) where bok_id is not null;

-- Both sides read the same list: which bok a message is about, and whether it carries a photo.
create or replace function public.boks_space_messages_json(p_space_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id::text,
    'fromAuthor', m.from_author,
    'body', m.body,
    'workId', m.work_id::text,
    'workTitle', coalesce(w.title, b.title),
    'bokId', coalesce(m.bok_id, w.bok_id)::text,
    'photo', m.photo is not null,
    'createdAt', m.created_at
  ) order by m.created_at, m.id), '[]'::jsonb)
  from public.author_space_messages m
  left join public.author_space_works w on w.id = m.work_id
  left join public.reels b on b.id = m.bok_id
  where m.space_id = p_space_id;
$$;
revoke all on function public.boks_space_messages_json(uuid) from public, anon, authenticated;

/** The author's chat: every message, the boks it can be about, what each side has read. */
create or replace function public.get_my_editorial_chat()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_space public.author_spaces;
begin
  if v_uid is null or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  select * into v_space from public.author_spaces where owner_user_id = v_uid and status <> 'merged';
  return jsonb_build_object(
    'open', v_space.id is not null,
    'unread', case when v_space.id is null then 0 else (
      select count(*)::integer from public.author_space_messages m
      where m.space_id = v_space.id and not m.from_author and m.created_at > coalesce(v_space.author_seen_at, '-infinity'::timestamptz)
    ) end,
    'messages', case when v_space.id is null then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id::text,
        'fromAuthor', m.from_author,
        'body', m.body,
        'bokId', coalesce(m.bok_id, w.bok_id)::text,
        'workId', m.work_id::text,
        'title', coalesce(b.title, w.title),
        'photo', m.photo is not null,
        'createdAt', m.created_at,
        'unread', not m.from_author and m.created_at > coalesce(v_space.author_seen_at, '-infinity'::timestamptz),
        'read', m.from_author and m.created_at <= coalesce(v_space.editor_seen_at, '-infinity'::timestamptz)
      ) order by m.created_at, m.id)
      from public.author_space_messages m
      left join public.author_space_works w on w.id = m.work_id
      left join public.reels b on b.id = coalesce(m.bok_id, w.bok_id)
      where m.space_id = v_space.id
    ), '[]'::jsonb) end,
    'books', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id::text,
        'title', r.title,
        'status', r.status,
        'coverVersion', r.cover_version,
        'seriesPiece', coalesce(
          (select xs.series_piece from public.author_space_works xs
            where xs.bok_id = r.id and xs.space_id = v_space.id and xs.format = 'series' and xs.status <> 'withdrawn' and xs.series_piece is not null
            order by xs.updated_at desc limit 1),
          (select sw.series_piece from public.bok_series_work sw where sw.bok_id = r.id)),
        'updatedAt', r.updated_at
      ) order by r.updated_at desc, r.id)
      from public.reels r
      where r.author_user_id = v_uid and r.status <> 'archived'
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_my_editorial_chat() from public, anon, authenticated;
grant execute on function public.get_my_editorial_chat() to authenticated;

create or replace function public.boks_my_open_space()
returns public.author_spaces
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_space public.author_spaces;
begin
  if v_uid is null or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  select * into v_space from public.author_spaces where owner_user_id = v_uid and status <> 'merged';
  if v_space.id is null then
    raise exception 'There is no page to write about yet.' using errcode = 'P0002';
  end if;
  return v_space;
end;
$$;
revoke all on function public.boks_my_open_space() from public, anon, authenticated;

/** A message to the editors, about the page or about one bok. */
create or replace function public.send_my_editorial_message(p_body text, p_bok_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_space public.author_spaces := public.boks_my_open_space();
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_work uuid;
begin
  if v_body is null or char_length(v_body) > 2000 then
    raise exception 'Write your message (up to 2000 characters).' using errcode = '22023';
  end if;
  if p_bok_id is not null then
    if not exists (select 1 from public.reels r where r.id = p_bok_id and r.author_user_id = v_uid and r.status <> 'archived') then
      raise exception 'This work is not available.' using errcode = '42501';
    end if;
    -- Studio files a message about a Series under its work, as it always has.
    select w.id into v_work from public.author_space_works w
    where w.space_id = v_space.id and w.bok_id = p_bok_id and w.status <> 'withdrawn'
    order by (w.format = 'series') desc, w.updated_at desc limit 1;
  end if;
  insert into public.author_space_messages (space_id, work_id, bok_id, from_author, body, created_by)
  values (v_space.id, v_work, p_bok_id, true, v_body, v_uid);
  update public.author_spaces set author_seen_at = clock_timestamp() where id = v_space.id;
  return public.get_my_editorial_chat();
end;
$$;
revoke all on function public.send_my_editorial_message(text, uuid) from public, anon, authenticated;
grant execute on function public.send_my_editorial_message(text, uuid) to authenticated;

/** The author takes back a message of their own. The editors' messages stay. */
create or replace function public.delete_my_editorial_message(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_space public.author_spaces := public.boks_my_open_space();
begin
  delete from public.author_space_messages m
  where m.id = p_id and m.space_id = v_space.id and m.from_author and m.created_by = v_uid;
  if not found then
    raise exception 'This message is not available.' using errcode = '42501';
  end if;
  return public.get_my_editorial_chat();
end;
$$;
revoke all on function public.delete_my_editorial_message(uuid) from public, anon, authenticated;
grant execute on function public.delete_my_editorial_message(uuid) to authenticated;

/** A new photo for the page goes to the editors with a note; the page keeps its photo until they change it. */
create or replace function public.request_my_author_photo(p_photo text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_space public.author_spaces := public.boks_my_open_space();
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_photo bytea;
begin
  if v_body is null or char_length(v_body) > 2000 then
    raise exception 'Write your message (up to 2000 characters).' using errcode = '22023';
  end if;
  begin
    v_photo := decode(coalesce(p_photo, ''), 'base64');
  exception when others then
    raise exception 'The photo could not be read.' using errcode = '22023';
  end;
  if v_photo is null or octet_length(v_photo) < 100 or octet_length(v_photo) > 700000 or substring(v_photo from 1 for 3) <> '\xffd8ff'::bytea then
    raise exception 'The photo could not be read.' using errcode = '22023';
  end if;
  insert into public.author_space_messages (space_id, from_author, body, photo, created_by)
  values (v_space.id, true, v_body, v_photo, v_uid);
  update public.author_spaces set author_seen_at = clock_timestamp() where id = v_space.id;
  return public.get_my_editorial_chat();
end;
$$;
revoke all on function public.request_my_author_photo(text, text) from public, anon, authenticated;
grant execute on function public.request_my_author_photo(text, text) to authenticated;

/** A photo sent in the chat, for its author and for the team. */
create or replace function public.get_space_message_photo(p_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_photo bytea;
begin
  if v_uid is null then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  select m.photo into v_photo
  from public.author_space_messages m
  join public.author_spaces s on s.id = m.space_id
  where m.id = p_id and (s.owner_user_id = v_uid or public.is_boks_admin());
  if v_photo is null then
    raise exception 'This photo is not available.' using errcode = '42501';
  end if;
  return encode(v_photo, 'base64');
end;
$$;
revoke all on function public.get_space_message_photo(uuid) from public, anon, authenticated;
grant execute on function public.get_space_message_photo(uuid) to authenticated;

-- ------------------------------------------------------------ the address, while it is typed

/** free, mine, invalid, reserved, account, page or moved: what the author's page address would meet. */
create or replace function public.check_my_handle(p_handle text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_handle text := lower(btrim(ltrim(btrim(coalesce(p_handle, '')), '@')));
  v_space uuid;
begin
  if v_uid is null or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  if exists (select 1 from public.user_profiles p where p.user_id = v_uid and lower(p.handle) = v_handle) then
    return 'mine';
  end if;
  select s.id into v_space from public.author_spaces s where s.owner_user_id = v_uid and s.status <> 'merged';
  return public.boks_handle_status(v_handle, v_space);
end;
$$;
revoke all on function public.check_my_handle(text) from public, anon, authenticated;
grant execute on function public.check_my_handle(text) to authenticated;

-- ------------------------------------------------------------ reading one's own bok in the cabinet

create or replace function public.get_my_bok_text(p_reel_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_result jsonb;
begin
  if v_uid is null or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'id', r.id::text,
    'title', r.title,
    'text', r.text,
    'authorName', coalesce(r.author_name, ''),
    'form', coalesce(ws.form, 'poem')
  ) into v_result
  from public.reels r
  left join public.bok_workshop ws on ws.bok_id = r.id
  where r.id = p_reel_id and r.author_user_id = v_uid;
  if v_result is null then
    raise exception 'That boks is not available.' using errcode = '42501';
  end if;
  return v_result;
end;
$$;
revoke all on function public.get_my_bok_text(uuid) from public, anon, authenticated;
grant execute on function public.get_my_bok_text(uuid) to authenticated;

-- ------------------------------------------------------------ the published recording stays

-- A published bok's chosen take is the reading it was published with: the
-- voice routes refuse to delete it (app/api/author/voice); the author can still
-- record again, and delete the other takes.
create or replace function public.get_my_bok_voice_access(p_bok_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_is_anonymous boolean := coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false);
begin
  if v_uid is null or v_is_anonymous then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'userId', v_uid::text,
    'admin', public.is_boks_admin(v_uid),
    'direct', public.boks_publishes_directly(v_uid),
    'ownerId', coalesce(
      (select r.author_user_id::text from public.reels r where r.id = p_bok_id),
      (select v.user_id::text from public.bok_voices v where v.bok_id = p_bok_id)
    ),
    'published', exists (select 1 from public.reels r where r.id = p_bok_id and r.status = 'published')
  );
end;
$function$;
