-- The Series registry, step 3 (docs/series-registry.md): the site reads it.
--
-- 1. The shelf card's cover lives in the registry too, so a Series needs
--    nothing in code to be drawn.
-- 2. get_boks_series_registry(): what the site may open as a Series, and what
--    the team has hidden. A hidden Series is read as an ordinary text; the
--    bok itself stays where it was.
-- 3. get_boks_series_shelf_authors() leaves hidden Series off authors' sections.
-- 4. An author's page keeps its rows in step by itself (a trigger), so a
--    Series published from a page is in the registry the moment it is.
-- 5. Studio: every Series, and Hide / Show.

alter table public.series
  add column if not exists cover text check (cover is null or cover ~ '^/[A-Za-z0-9_./-]{3,160}$'),
  add column if not exists cover_focus text check (cover_focus is null or cover_focus ~ '^[0-9. %a-z-]{1,40}$'),
  add column if not exists state_changed_at timestamptz,
  add column if not exists state_changed_by uuid references auth.users (id) on delete set null;

-- One live Series per bok. A re-recorded Series withdraws the one before it
-- (`replaced_by`), which keeps its bok for the record.
alter table public.series drop constraint if exists series_bok_id_key;
create unique index if not exists series_live_bok_idx on public.series (bok_id)
  where bok_id is not null and state <> 'withdrawn';

-- Where a poem's manifest is served from, by where its package lives.
create or replace function public.series_manifest_path(p_storage text, p_key text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_storage = 'link-only' then '/l/' || p_key || '/f/manifest.json'
    when p_storage = 'public' and p_key like 'poetry/%' then '/' || p_key || '/manifest.json'
  end;
$$;
revoke all on function public.series_manifest_path(text, text) from public, anon, authenticated;

-- Shown today: published in the registry, the bok published, and - for a
-- Series that belongs to an author's page - everything the authors' shelf
-- asks of that page (get_boks_series_shelf_authors). Hidden: bok ids only.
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
      ) order by r.premiered_on desc nulls last, r.created_at)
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
        )
    ), '[]'::jsonb),
    'hidden', coalesce((
      select jsonb_agg(r.bok_id::text order by r.bok_id)
      from public.series r
      where r.state = 'hidden' and r.bok_id is not null
        and not exists (select 1 from public.series o where o.bok_id = r.bok_id and o.state = 'published')
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.get_boks_series_registry() from public;
grant execute on function public.get_boks_series_registry() to anon, authenticated;

-- As in 20261118170000, and a work whose Series the team hid is left out.
create or replace function public.get_boks_series_shelf_authors()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(section order by section ->> 'publishedAt' desc, section ->> 'handle'), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'handle', p.handle,
      'name', coalesce(nullif(btrim(s.name), ''), p.handle),
      'photoVersion', case when s.photo is null then null else s.photo_version end,
      'publishedAt', s.published_at,
      'pieces', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'bokId', b.id::text,
          'title', b.title,
          'author', coalesce(nullif(btrim(b.author_name), ''), s.name, p.handle),
          'language', coalesce(nullif(b.language, ''), 'ru'),
          'token', w.series_piece,
          'publishedOn', to_char(coalesce(w.published_at, b.created_at) at time zone 'UTC', 'YYYY-MM-DD'),
          'card', coalesce(w.series_card, '{}'::jsonb)
        ) order by o.position nulls last, b.created_at desc, b.id), '[]'::jsonb)
        from public.published_boks b
        join public.author_space_works w
          on w.space_id = s.id and w.bok_id = b.id
         and w.status = 'published' and w.series_piece is not null
        left join public.author_space_order o on o.space_id = s.id and o.bok_id = b.id
        where b.author_user_id = s.owner_user_id
          and not exists (
            select 1 from public.series r
            where r.storage = 'link-only' and r.storage_key = w.series_piece
              and r.state in ('hidden', 'withdrawn')
          )
      )
    ) as section
    from public.author_spaces s
    join public.user_profiles p on p.user_id = s.owner_user_id and p.banned_at is null
    where s.series_shelf and s.status = 'published' and s.kind = 'author' and p.handle is not null
  ) sections
  where jsonb_array_length(section -> 'pieces') > 0;
$$;
revoke all on function public.get_boks_series_shelf_authors() from public;
grant execute on function public.get_boks_series_shelf_authors() to anon, authenticated;

-- An author's page keeps the registry in step. It never stands in the way of
-- the page: if the registry cannot take the change, the page's write still
-- goes through and `scripts/series-registry/backfill.mts --check` reports it.
create or replace function public.boks_series_sync_author_work()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_card jsonb := coalesce(new.series_card, '{}'::jsonb);
  v_count int;
begin
  if new.series_piece is null then
    return new;
  end if;
  begin
    -- A new recording of the same bok: the one before it is withdrawn.
    if new.bok_id is not null then
      update public.series r
         set state = 'withdrawn', updated_at = now(),
             note = 'replaced by a newer Series of the same bok'
       where r.bok_id = new.bok_id and r.state <> 'withdrawn'
         and not (r.storage = 'link-only' and r.storage_key = new.series_piece);
    end if;

    insert into public.series as s (
      bok_id, format, storage, storage_key, state, language, title, author_name, author_space_id,
      duration_seconds, scenes, moments, cover, cover_focus, premiered_on, note
    )
    select new.bok_id, 'poem', 'link-only', new.series_piece,
           case when new.status = 'published' then 'published' else 'link' end,
           coalesce(nullif(b.language, ''), 'ru'),
           left(coalesce(nullif(btrim(b.title), ''), new.title), 300),
           left(coalesce(nullif(btrim(b.author_name), ''), nullif(btrim(sp.name), ''), p.handle, 'boks'), 200),
           new.space_id,
           case when jsonb_typeof(v_card -> 'seconds') = 'number' then round((v_card ->> 'seconds')::numeric)::int end,
           case when jsonb_typeof(v_card -> 'scenes') = 'number' then round((v_card ->> 'scenes')::numeric)::int end,
           case when jsonb_typeof(v_card -> 'moments') = 'number' then round((v_card ->> 'moments')::numeric)::int end,
           '/l/' || new.series_piece || '/f/cover.webp',
           case when (v_card ->> 'focus') ~ '^[0-9. %a-z-]{1,40}$' then v_card ->> 'focus' end,
           case when new.status = 'published' then (coalesce(new.published_at, now()) at time zone 'UTC')::date end,
           'kept in step by the author''s page'
      from (select 1) one
      left join public.reels b on b.id = new.bok_id
      left join public.author_spaces sp on sp.id = new.space_id
      left join public.user_profiles p on p.user_id = sp.owner_user_id
    on conflict (storage, storage_key) do update set
      bok_id = coalesce(excluded.bok_id, s.bok_id),
      author_space_id = excluded.author_space_id,
      state = case when s.state in ('hidden', 'withdrawn') then s.state else excluded.state end,
      language = excluded.language, title = excluded.title, author_name = excluded.author_name,
      duration_seconds = coalesce(excluded.duration_seconds, s.duration_seconds),
      scenes = coalesce(excluded.scenes, s.scenes),
      moments = coalesce(excluded.moments, s.moments),
      cover = coalesce(s.cover, excluded.cover),
      cover_focus = coalesce(excluded.cover_focus, s.cover_focus),
      premiered_on = coalesce(s.premiered_on, excluded.premiered_on),
      updated_at = now()
    returning s.id into v_id;

    if new.bok_id is not null then
      update public.series r set replaced_by = v_id
       where r.bok_id = new.bok_id and r.state = 'withdrawn' and r.replaced_by is null and r.id <> v_id;
    end if;
  exception when others then
    raise warning 'series registry: could not keep % in step: %', new.series_piece, sqlerrm;
  end;
  return new;
end;
$$;
revoke all on function public.boks_series_sync_author_work() from public, anon, authenticated;

drop trigger if exists boks_series_sync_author_work on public.author_space_works;
create trigger boks_series_sync_author_work
  after insert or update of series_piece, status, bok_id, series_card, published_at
  on public.author_space_works
  for each row execute function public.boks_series_sync_author_work();

-- Studio: every Series, newest change first.
create or replace function public.boks_admin_series()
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
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'bokId', r.bok_id,
      'bokPublished', exists (select 1 from public.published_boks b where b.id = r.bok_id),
      'format', r.format,
      'formatVersion', r.format_version,
      'storage', r.storage,
      'key', r.storage_key,
      'state', r.state,
      'language', r.language,
      'title', r.title,
      'author', r.author_name,
      'handle', p.handle,
      'cover', r.cover,
      'seconds', r.duration_seconds,
      'scenes', r.scenes,
      'premieredOn', to_char(r.premiered_on, 'YYYY-MM-DD'),
      'note', r.note,
      'stateChangedAt', r.state_changed_at
    ) order by r.author_name, r.premiered_on nulls last, r.title)
    from public.series r
    left join public.author_spaces s on s.id = r.author_space_id
    left join public.user_profiles p on p.user_id = s.owner_user_id
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.boks_admin_series() from public, anon;
grant execute on function public.boks_admin_series() to authenticated;

-- Hide a Series that is on the shelf, or show a hidden one again. Nothing
-- else: making, publishing and withdrawing stay with their own flows.
create or replace function public.boks_admin_set_series_state(p_id uuid, p_state text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from text;
begin
  if not public.is_boks_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  select state into v_from from public.series where id = p_id for update;
  if v_from is null then
    raise exception 'no such Series' using errcode = 'P0002';
  end if;
  if not ((v_from = 'published' and p_state = 'hidden') or (v_from = 'hidden' and p_state = 'published')) then
    raise exception 'a Series cannot go from % to %', v_from, p_state using errcode = '22023';
  end if;
  update public.series
     set state = p_state, state_changed_at = now(), state_changed_by = auth.uid(), updated_at = now()
   where id = p_id;
  return p_state;
end;
$$;
revoke all on function public.boks_admin_set_series_state(uuid, text) from public, anon;
grant execute on function public.boks_admin_set_series_state(uuid, text) to authenticated;
