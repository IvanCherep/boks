-- An author's визитка (business card), `docs/author-card.md` (2026-12-17).
--
-- A page of its own at `/@<handle>/card`: the author's name printed on a
-- card, the places to find them (Telegram, VK, a site...), a few chosen
-- materials, and behind them every material the author keeps there
-- (interviews, reviews, events, albums), at `/@<handle>/card/materials`.
--
-- Everything hangs off the author's page (`author_spaces`), as the printed
-- books do, and the same rule decides who edits it (`boks_books_space`): the
-- page's owner or an editor. Readers see it once the page is public.
--
-- Additive only: three new tables and their functions; nothing existing
-- changes. A removed entry is kept for a week (`deleted_at`), so the editor
-- can offer "Undo" and a slip of the finger loses nothing.

create table if not exists public.author_card_channels (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.author_spaces (id) on delete cascade,
  network text not null check (network in ('telegram', 'instagram', 'vk', 'max', 'threads', 'facebook', 'web')),
  url text not null check (char_length(url) <= 1000 and url ~ '^https?://[^[:space:]<>"]{3,}$'),
  -- The address compared for duplicates (`boks_card_url_key`).
  url_key text not null,
  label text check (label is null or char_length(label) between 1 and 60),
  position integer not null default 0,
  version integer not null default 1,
  deleted_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists author_card_channels_space_idx on public.author_card_channels (space_id, position, created_at);
create unique index if not exists author_card_channels_url_idx on public.author_card_channels (space_id, url_key) where deleted_at is null;

create table if not exists public.author_card_materials (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.author_spaces (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 220),
  url text not null check (char_length(url) <= 2000 and url ~ '^https?://[^[:space:]<>"]{3,}$'),
  url_key text not null,
  -- Free text the author picks: «Интервью», «Рецензия», «Премия»...
  label text check (label is null or char_length(label) between 1 and 65),
  description text check (description is null or char_length(description) between 1 and 1200),
  -- The publication or site, and who wrote the piece.
  source text check (source is null or char_length(source) between 1 and 160),
  person text check (person is null or char_length(person) between 1 and 160),
  published_on date check (published_on is null or published_on between date '1800-01-01' and date '2100-12-31'),
  -- Where else the same piece is: [{url, label}], at most eight (the materials page lists them under it).
  links jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 8),
  -- Shown on the card itself (at most three, `boks_card_put_material`).
  on_card boolean not null default false,
  position integer not null default 0,
  version integer not null default 1,
  -- The cover's version (`author_card_covers`), in its address; 0 = none.
  cover_version integer not null default 0,
  deleted_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists author_card_materials_space_idx on public.author_card_materials (space_id, position, created_at);
create unique index if not exists author_card_materials_url_idx on public.author_card_materials (space_id, url_key) where deleted_at is null;

create table if not exists public.author_card_covers (
  material_id uuid primary key references public.author_card_materials (id) on delete cascade,
  -- A thumbnail: WebP or JPEG, at most 640 px on its long side (the editor makes it).
  image bytea not null check (
    octet_length(image) between 300 and 400000
    and (substring(image from 1 for 3) = '\xffd8ff'::bytea
      or (substring(image from 1 for 4) = '\x52494646'::bytea and substring(image from 9 for 4) = '\x57454250'::bytea))
  ),
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.author_card_channels enable row level security;
alter table public.author_card_materials enable row level security;
alter table public.author_card_covers enable row level security;
revoke all on table public.author_card_channels, public.author_card_materials, public.author_card_covers
  from public, anon, authenticated;

-- ------------------------------------------------------------------ helpers

-- The address as compared for duplicates: no scheme, no `www.`/`m.`, no
-- trailing slash, no tracking parameters, in lower case. Two entries the
-- author would call "the same link" compare equal.
create or replace function public.boks_card_url_key(p_url text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(regexp_replace(regexp_replace(regexp_replace(
    lower(btrim(coalesce(p_url, ''))),
    '^https?://(www\.|m\.)?', ''),
    '([?&])(utm_[a-z_]+|fbclid|gclid|yclid|igshid|igsh)=[^&#]*&?', '\1', 'g'),
    '[?&]+(#|$)', '\1'),
    '/+(\?|#|$)', '\1');
$$;
revoke all on function public.boks_card_url_key(text) from public, anon, authenticated;

create or replace function public.boks_card_channel_json(p_channel public.author_card_channels)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_channel.id::text,
    'network', p_channel.network,
    'url', p_channel.url,
    'label', p_channel.label,
    'version', p_channel.version
  );
$$;
revoke all on function public.boks_card_channel_json(public.author_card_channels) from public, anon, authenticated;

create or replace function public.boks_card_material_json(p_material public.author_card_materials)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_material.id::text,
    'title', p_material.title,
    'url', p_material.url,
    'label', p_material.label,
    'description', p_material.description,
    'source', p_material.source,
    'person', p_material.person,
    'date', to_char(p_material.published_on, 'YYYY-MM-DD'),
    'links', p_material.links,
    'onCard', p_material.on_card,
    'cover', case when p_material.cover_version > 0 then p_material.cover_version end,
    'version', p_material.version
  );
$$;
revoke all on function public.boks_card_material_json(public.author_card_materials) from public, anon, authenticated;

-- A text field as stored: trimmed, line breaks as \n, empty as null.
create or replace function public.boks_card_text(p_value jsonb, p_key text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(regexp_replace(coalesce(p_value ->> p_key, ''), E'\r\n?', E'\n', 'g')), '');
$$;
revoke all on function public.boks_card_text(jsonb, text) from public, anon, authenticated;

-- Adds or changes one channel of the page. p_channel: {id?, version?,
-- network, url, label?}. A change names the version it was made from; a
-- channel changed meanwhile (another tab) is refused with 40001.
create or replace function public.boks_card_put_channel(p_space public.author_spaces, p_channel jsonb)
returns public.author_card_channels
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.author_card_channels;
  v_id uuid;
  v_network text := coalesce(p_channel ->> 'network', '');
  v_url text := btrim(coalesce(p_channel ->> 'url', ''));
  v_label text := public.boks_card_text(p_channel, 'label');
  v_key text;
  v_version integer;
begin
  begin
    v_id := nullif(p_channel ->> 'id', '')::uuid;
    v_version := nullif(p_channel ->> 'version', '')::integer;
  exception when others then
    raise exception 'Unknown link.' using errcode = '22023';
  end;
  if v_network not in ('telegram', 'instagram', 'vk', 'max', 'threads', 'facebook', 'web') then
    raise exception 'Unknown kind of link.' using errcode = '22023';
  end if;
  if char_length(v_url) > 1000 or v_url !~ '^https?://[^[:space:]<>"/@:]+(:[0-9]+)?([/?#][^[:space:]<>"]*)?$' then
    raise exception 'This is not a web address.' using errcode = '22023';
  end if;
  if v_label is not null and char_length(v_label) > 60 then
    raise exception 'The name is longer than 60 characters.' using errcode = '22023';
  end if;
  v_key := public.boks_card_url_key(v_url);
  if exists (select 1 from public.author_card_channels c
             where c.space_id = p_space.id and c.url_key = v_key and c.deleted_at is null and c.id is distinct from v_id) then
    raise exception 'This link is already on the card.' using errcode = '23505';
  end if;
  if v_id is not null then
    select * into v_row from public.author_card_channels where id = v_id and space_id = p_space.id and deleted_at is null for update;
    if v_row.id is null then
      raise exception 'This link was removed in another tab. Reload to see the card.' using errcode = '40001';
    end if;
    if v_version is not null and v_version <> v_row.version then
      raise exception 'This link changed in another tab. Reload to see it.' using errcode = '40001';
    end if;
    update public.author_card_channels
    set network = v_network, url = v_url, url_key = v_key, label = v_label, version = version + 1, updated_at = now()
    where id = v_row.id
    returning * into v_row;
  else
    if (select count(*) from public.author_card_channels where space_id = p_space.id and deleted_at is null) >= 12 then
      raise exception 'A card holds at most 12 links.' using errcode = '22023';
    end if;
    insert into public.author_card_channels (space_id, network, url, url_key, label, position, created_by)
    values (p_space.id, v_network, v_url, v_key, v_label,
      coalesce((select max(position) from public.author_card_channels where space_id = p_space.id), 0) + 1, (select auth.uid()))
    returning * into v_row;
  end if;
  return v_row;
end;
$$;
revoke all on function public.boks_card_put_channel(public.author_spaces, jsonb) from public, anon, authenticated;

-- Adds or changes one material. p_material: {id?, version?, title, url,
-- label?, description?, source?, person?, date?, links?: [{url, label}],
-- onCard?}; p_cover:
-- {image: base64} for a new cover, {remove: true} to take it away, null to
-- keep it. A new material goes first in the list.
create or replace function public.boks_card_put_material(p_space public.author_spaces, p_material jsonb, p_cover jsonb)
returns public.author_card_materials
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.author_card_materials;
  v_id uuid;
  v_version integer;
  v_title text := public.boks_card_text(p_material, 'title');
  v_url text := btrim(coalesce(p_material ->> 'url', ''));
  v_label text := public.boks_card_text(p_material, 'label');
  v_description text := public.boks_card_text(p_material, 'description');
  v_source text := public.boks_card_text(p_material, 'source');
  v_person text := public.boks_card_text(p_material, 'person');
  v_date date;
  v_on_card boolean;
  v_key text;
  v_image bytea;
  v_links jsonb := '[]'::jsonb;
  v_link jsonb;
  v_link_url text;
  v_link_label text;
begin
  begin
    v_id := nullif(p_material ->> 'id', '')::uuid;
    v_version := nullif(p_material ->> 'version', '')::integer;
  exception when others then
    raise exception 'Unknown material.' using errcode = '22023';
  end;
  begin
    v_date := nullif(p_material ->> 'date', '')::date;
  exception when others then
    raise exception 'The date could not be read.' using errcode = '22023';
  end;
  if v_date is not null and v_date not between date '1800-01-01' and date '2100-12-31' then
    raise exception 'The date could not be read.' using errcode = '22023';
  end if;
  if v_title is null then
    raise exception 'A material needs its title.' using errcode = '22023';
  end if;
  if char_length(v_title) > 220 then
    raise exception 'The title is longer than 220 characters.' using errcode = '22023';
  end if;
  if char_length(v_url) > 2000 or v_url !~ '^https?://[^[:space:]<>"/@:]+(:[0-9]+)?([/?#][^[:space:]<>"]*)?$' then
    raise exception 'This is not a web address.' using errcode = '22023';
  end if;
  if (v_label is not null and char_length(v_label) > 65)
     or (v_description is not null and char_length(v_description) > 1200)
     or (v_source is not null and char_length(v_source) > 160)
     or (v_person is not null and char_length(v_person) > 160) then
    raise exception 'A field is longer than it may be.' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_material -> 'links', '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_material -> 'links', '[]'::jsonb)) > 8 then
    raise exception 'At most eight more links for a material.' using errcode = '22023';
  end if;
  for v_link in select e from jsonb_array_elements(coalesce(p_material -> 'links', '[]'::jsonb)) e loop
    v_link_url := btrim(coalesce(v_link ->> 'url', ''));
    v_link_label := public.boks_card_text(v_link, 'label');
    continue when v_link_url = '';
    if char_length(v_link_url) > 2000 or v_link_url !~ '^https?://[^[:space:]<>"/@:]+(:[0-9]+)?([/?#][^[:space:]<>"]*)?$' then
      raise exception 'This is not a web address.' using errcode = '22023';
    end if;
    if v_link_label is not null and char_length(v_link_label) > 80 then
      raise exception 'A link''s name is longer than 80 characters.' using errcode = '22023';
    end if;
    continue when public.boks_card_url_key(v_link_url) = public.boks_card_url_key(v_url)
      or exists (select 1 from jsonb_array_elements(v_links) x where public.boks_card_url_key(x ->> 'url') = public.boks_card_url_key(v_link_url));
    v_links := v_links || jsonb_build_array(jsonb_build_object('url', v_link_url, 'label', v_link_label));
  end loop;
  if p_cover is not null and p_cover ? 'image' then
    begin
      v_image := decode(p_cover ->> 'image', 'base64');
    exception when others then
      raise exception 'The cover could not be read.' using errcode = '22023';
    end;
    if v_image is null or octet_length(v_image) not between 300 and 400000
       or not (substring(v_image from 1 for 3) = '\xffd8ff'::bytea
         or (substring(v_image from 1 for 4) = '\x52494646'::bytea and substring(v_image from 9 for 4) = '\x57454250'::bytea)) then
      raise exception 'The cover must be a JPEG or WebP picture under 400 KB.' using errcode = '22023';
    end if;
  end if;
  v_key := public.boks_card_url_key(v_url);
  if exists (select 1 from public.author_card_materials m
             where m.space_id = p_space.id and m.url_key = v_key and m.deleted_at is null and m.id is distinct from v_id) then
    raise exception 'This link is already among the materials.' using errcode = '23505';
  end if;

  if v_id is not null then
    select * into v_row from public.author_card_materials where id = v_id and space_id = p_space.id and deleted_at is null for update;
    if v_row.id is null then
      raise exception 'This material was removed in another tab. Reload to see the card.' using errcode = '40001';
    end if;
    if v_version is not null and v_version <> v_row.version then
      raise exception 'This material changed in another tab. Reload to see it.' using errcode = '40001';
    end if;
  else
    if (select count(*) from public.author_card_materials where space_id = p_space.id and deleted_at is null) >= 300 then
      raise exception 'A card holds at most 300 materials.' using errcode = '22023';
    end if;
    insert into public.author_card_materials (space_id, title, url, url_key, position, created_by)
    values (p_space.id, v_title, v_url, v_key,
      coalesce((select min(position) from public.author_card_materials where space_id = p_space.id), 1) - 1, (select auth.uid()))
    returning * into v_row;
  end if;

  v_on_card := coalesce((p_material ->> 'onCard')::boolean, v_row.on_card);
  if v_on_card and not v_row.on_card and (select count(*) from public.author_card_materials
      where space_id = p_space.id and on_card and deleted_at is null and id <> v_row.id) >= 3 then
    raise exception 'At most three materials are shown on the card.' using errcode = '22023';
  end if;

  update public.author_card_materials set
    title = v_title, url = v_url, url_key = v_key, label = v_label, description = v_description,
    source = v_source, person = v_person, published_on = v_date, on_card = v_on_card, links = v_links,
    version = case when v_id is null then version else version + 1 end,
    updated_at = now()
  where id = v_row.id
  returning * into v_row;

  if v_image is not null then
    insert into public.author_card_covers (material_id, image, version, updated_at)
    values (v_row.id, v_image, v_row.cover_version + 1, now())
    on conflict (material_id) do update set image = excluded.image, version = excluded.version, updated_at = now();
    update public.author_card_materials set cover_version = v_row.cover_version + 1 where id = v_row.id returning * into v_row;
  elsif p_cover is not null and coalesce((p_cover ->> 'remove')::boolean, false) and v_row.cover_version > 0 then
    delete from public.author_card_covers where material_id = v_row.id;
    update public.author_card_materials set cover_version = 0 where id = v_row.id returning * into v_row;
  end if;
  return v_row;
end;
$$;
revoke all on function public.boks_card_put_material(public.author_spaces, jsonb, jsonb) from public, anon, authenticated;

-- The whole card as its editor sees it.
create or replace function public.boks_card_full(p_space public.author_spaces)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'channels', coalesce((
      select jsonb_agg(public.boks_card_channel_json(c) order by c.position, c.created_at)
      from public.author_card_channels c where c.space_id = p_space.id and c.deleted_at is null
    ), '[]'::jsonb),
    'materials', coalesce((
      select jsonb_agg(public.boks_card_material_json(m) order by m.position, m.created_at desc)
      from public.author_card_materials m where m.space_id = p_space.id and m.deleted_at is null
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.boks_card_full(public.author_spaces) from public, anon, authenticated;

-- ------------------------------------------------------------------ the cabinet

create or replace function public.get_my_author_card(p_space_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_space public.author_spaces := public.boks_books_space(p_space_id, false);
begin
  return jsonb_build_object(
    'spaceId', v_space.id::text,
    'status', v_space.status,
    'handle', case when v_space.id is null then (select p.handle from public.user_profiles p where p.user_id = v_uid)
                   else public.boks_space_handle(v_space) end,
    'name', case when v_space.id is null then null else public.boks_space_display_name(v_space) end,
    'photoVersion', case when v_space.photo is null then null else v_space.photo_version end,
    -- Without a page an author may still start one, if they have published boks (as for books).
    'canEdit', v_space.id is not null or exists (select 1 from public.published_boks b where b.author_user_id = v_uid)
  ) || case when v_space.id is null then jsonb_build_object('channels', '[]'::jsonb, 'materials', '[]'::jsonb)
            else public.boks_card_full(v_space) end;
end;
$$;

create or replace function public.save_my_author_card_channel(p_space_id uuid, p_channel jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces := public.boks_books_space(p_space_id, true);
  v_row public.author_card_channels;
begin
  if v_space.id is null then
    raise exception 'This page is not available.' using errcode = '42501';
  end if;
  perform 1 from public.author_spaces where id = v_space.id for update;
  v_row := public.boks_card_put_channel(v_space, coalesce(p_channel, '{}'::jsonb));
  return jsonb_build_object('spaceId', v_space.id::text, 'channel', public.boks_card_channel_json(v_row));
end;
$$;

create or replace function public.save_my_author_card_material(p_space_id uuid, p_material jsonb, p_cover jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces := public.boks_books_space(p_space_id, true);
  v_row public.author_card_materials;
begin
  if v_space.id is null then
    raise exception 'This page is not available.' using errcode = '42501';
  end if;
  perform 1 from public.author_spaces where id = v_space.id for update;
  v_row := public.boks_card_put_material(v_space, coalesce(p_material, '{}'::jsonb), p_cover);
  return jsonb_build_object('spaceId', v_space.id::text, 'material', public.boks_card_material_json(v_row));
end;
$$;

-- A pasted list: channels and materials at once, all or nothing. Links
-- already on the card are skipped, not refused; the answer counts both.
create or replace function public.add_my_author_card_links(p_space_id uuid, p_channels jsonb, p_materials jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces := public.boks_books_space(p_space_id, true);
  v_item jsonb;
  v_added integer := 0;
  v_skipped integer := 0;
begin
  if v_space.id is null then
    raise exception 'This page is not available.' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_channels, '[]'::jsonb)) <> 'array' or jsonb_typeof(coalesce(p_materials, '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_channels, '[]'::jsonb)) + jsonb_array_length(coalesce(p_materials, '[]'::jsonb)) > 200 then
    raise exception 'At most 200 links at once.' using errcode = '22023';
  end if;
  perform 1 from public.author_spaces where id = v_space.id for update;
  for v_item in select e from jsonb_array_elements(coalesce(p_channels, '[]'::jsonb)) e loop
    if exists (select 1 from public.author_card_channels c where c.space_id = v_space.id and c.deleted_at is null
               and c.url_key = public.boks_card_url_key(v_item ->> 'url')) then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    perform public.boks_card_put_channel(v_space, v_item - 'id' - 'version');
    v_added := v_added + 1;
  end loop;
  -- In the pasted order, first on top: each new material goes first, so add them from the last.
  for v_item in select e from jsonb_array_elements(coalesce(p_materials, '[]'::jsonb)) with ordinality as x(e, n) order by n desc loop
    if exists (select 1 from public.author_card_materials m where m.space_id = v_space.id and m.deleted_at is null
               and m.url_key = public.boks_card_url_key(v_item ->> 'url')) then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    perform public.boks_card_put_material(v_space, v_item - 'id' - 'version' - 'onCard', null);
    v_added := v_added + 1;
  end loop;
  return jsonb_build_object('spaceId', v_space.id::text, 'added', v_added, 'skipped', v_skipped) || public.boks_card_full(v_space);
end;
$$;

-- Shows or hides a material on the card itself, from the list.
create or replace function public.set_my_author_card_pick(p_material_id uuid, p_on_card boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.author_card_materials;
begin
  select * into v_row from public.author_card_materials where id = p_material_id and deleted_at is null;
  if v_row.id is null then
    raise exception 'This material was removed in another tab. Reload to see the card.' using errcode = '40001';
  end if;
  perform public.boks_books_space(v_row.space_id, false);
  perform 1 from public.author_spaces where id = v_row.space_id for update;
  if coalesce(p_on_card, false) and not v_row.on_card and (select count(*) from public.author_card_materials
      where space_id = v_row.space_id and on_card and deleted_at is null) >= 3 then
    raise exception 'At most three materials are shown on the card.' using errcode = '22023';
  end if;
  update public.author_card_materials set on_card = coalesce(p_on_card, false), version = version + 1, updated_at = now()
  where id = v_row.id returning * into v_row;
  return jsonb_build_object('material', public.boks_card_material_json(v_row));
end;
$$;

-- Removes a channel or a material; `restore_my_author_card_item` brings it
-- back for a week. Older removals of the page go for good here.
create or replace function public.remove_my_author_card_item(p_kind text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_space_id uuid;
begin
  if p_kind = 'channel' then
    select space_id into v_space_id from public.author_card_channels where id = p_id and deleted_at is null;
  elsif p_kind = 'material' then
    select space_id into v_space_id from public.author_card_materials where id = p_id and deleted_at is null;
  else
    raise exception 'Unknown kind.' using errcode = '22023';
  end if;
  if v_space_id is null then
    return jsonb_build_object('removed', null);
  end if;
  perform public.boks_books_space(v_space_id, false);
  if p_kind = 'channel' then
    update public.author_card_channels set deleted_at = now(), updated_at = now() where id = p_id;
  else
    update public.author_card_materials set deleted_at = now(), on_card = false, updated_at = now() where id = p_id;
  end if;
  delete from public.author_card_channels where space_id = v_space_id and deleted_at < now() - interval '7 days';
  delete from public.author_card_materials where space_id = v_space_id and deleted_at < now() - interval '7 days';
  return jsonb_build_object('removed', p_id::text);
end;
$$;

create or replace function public.restore_my_author_card_item(p_kind text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_channel public.author_card_channels;
  v_material public.author_card_materials;
begin
  if p_kind = 'channel' then
    select * into v_channel from public.author_card_channels where id = p_id and deleted_at is not null;
    if v_channel.id is null then
      raise exception 'This link can no longer be restored.' using errcode = '22023';
    end if;
    perform public.boks_books_space(v_channel.space_id, false);
    if exists (select 1 from public.author_card_channels where space_id = v_channel.space_id and url_key = v_channel.url_key and deleted_at is null) then
      raise exception 'This link is already on the card.' using errcode = '23505';
    end if;
    update public.author_card_channels set deleted_at = null, version = version + 1, updated_at = now() where id = p_id returning * into v_channel;
    return jsonb_build_object('channel', public.boks_card_channel_json(v_channel));
  elsif p_kind = 'material' then
    select * into v_material from public.author_card_materials where id = p_id and deleted_at is not null;
    if v_material.id is null then
      raise exception 'This material can no longer be restored.' using errcode = '22023';
    end if;
    perform public.boks_books_space(v_material.space_id, false);
    if exists (select 1 from public.author_card_materials where space_id = v_material.space_id and url_key = v_material.url_key and deleted_at is null) then
      raise exception 'This link is already among the materials.' using errcode = '23505';
    end if;
    update public.author_card_materials set deleted_at = null, version = version + 1, updated_at = now() where id = p_id returning * into v_material;
    return jsonb_build_object('material', public.boks_card_material_json(v_material));
  end if;
  raise exception 'Unknown kind.' using errcode = '22023';
end;
$$;

-- The order of channels or of materials, as the author set it: every entry
-- of the page, once.
create or replace function public.save_my_author_card_order(p_space_id uuid, p_kind text, p_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces := public.boks_books_space(p_space_id, false);
  v_count integer;
  v_index integer := 0;
  v_id uuid;
begin
  if v_space.id is null then
    raise exception 'This page is not available.' using errcode = '42501';
  end if;
  if p_kind not in ('channel', 'material') then
    raise exception 'Unknown kind.' using errcode = '22023';
  end if;
  perform 1 from public.author_spaces where id = v_space.id for update;
  if p_kind = 'channel' then
    select count(*) into v_count from public.author_card_channels where space_id = v_space.id and deleted_at is null;
  else
    select count(*) into v_count from public.author_card_materials where space_id = v_space.id and deleted_at is null;
  end if;
  if coalesce(array_length(p_ids, 1), 0) <> v_count
     or (select count(distinct x) from unnest(p_ids) x) <> coalesce(array_length(p_ids, 1), 0) then
    raise exception 'The card changed in another tab. Reload to see it.' using errcode = '40001';
  end if;
  foreach v_id in array p_ids loop
    v_index := v_index + 1;
    if p_kind = 'channel' then
      update public.author_card_channels set position = v_index where id = v_id and space_id = v_space.id and deleted_at is null;
    else
      update public.author_card_materials set position = v_index where id = v_id and space_id = v_space.id and deleted_at is null;
    end if;
    if not found then
      raise exception 'The card changed in another tab. Reload to see it.' using errcode = '40001';
    end if;
  end loop;
  return jsonb_build_object('spaceId', v_space.id::text);
end;
$$;

-- ------------------------------------------------------------------ readers

-- The card: who, where to find them, the chosen materials and how many there
-- are in all. Null when the handle has no public page.
create or replace function public.get_boks_author_card(p_handle text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces;
begin
  select * into v_space from public.author_spaces where id = public.boks_public_space_id(p_handle);
  if v_space.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'handle', public.boks_space_handle(v_space),
    'name', public.boks_space_display_name(v_space),
    'photoVersion', case when v_space.photo is null then null else v_space.photo_version end,
    'channels', coalesce((
      select jsonb_agg(jsonb_build_object('network', c.network, 'url', c.url, 'label', c.label) order by c.position, c.created_at)
      from public.author_card_channels c where c.space_id = v_space.id and c.deleted_at is null
    ), '[]'::jsonb),
    'picks', coalesce((
      select jsonb_agg(public.boks_card_material_json(m) - 'version' order by m.position, m.created_at desc)
      from public.author_card_materials m where m.space_id = v_space.id and m.on_card and m.deleted_at is null
    ), '[]'::jsonb),
    'materials', (select count(*)::integer from public.author_card_materials m where m.space_id = v_space.id and m.deleted_at is null)
  );
end;
$$;

-- Every material of the card, for its materials page.
create or replace function public.get_boks_author_card_materials(p_handle text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces;
begin
  select * into v_space from public.author_spaces where id = public.boks_public_space_id(p_handle);
  if v_space.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'handle', public.boks_space_handle(v_space),
    'name', public.boks_space_display_name(v_space),
    'photoVersion', case when v_space.photo is null then null else v_space.photo_version end,
    'materials', coalesce((
      select jsonb_agg(public.boks_card_material_json(m) - 'version' order by m.position, m.created_at desc)
      from public.author_card_materials m where m.space_id = v_space.id and m.deleted_at is null
    ), '[]'::jsonb)
  );
end;
$$;

-- A material's cover. The address carries its version, so a reader's copy
-- is kept for good; the editor sees covers of a page not yet open too.
create or replace function public.get_boks_card_cover(p_material_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('version', c.version, 'bytes', encode(c.image, 'base64'))
  from public.author_card_covers c
  join public.author_card_materials m on m.id = c.material_id and m.deleted_at is null
  join public.author_spaces s on s.id = m.space_id and s.status <> 'merged'
  where c.material_id = p_material_id;
$$;

revoke all on function public.get_my_author_card(uuid) from public, anon, authenticated;
grant execute on function public.get_my_author_card(uuid) to authenticated;
revoke all on function public.save_my_author_card_channel(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_my_author_card_channel(uuid, jsonb) to authenticated;
revoke all on function public.save_my_author_card_material(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_my_author_card_material(uuid, jsonb, jsonb) to authenticated;
revoke all on function public.add_my_author_card_links(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.add_my_author_card_links(uuid, jsonb, jsonb) to authenticated;
revoke all on function public.set_my_author_card_pick(uuid, boolean) from public, anon, authenticated;
grant execute on function public.set_my_author_card_pick(uuid, boolean) to authenticated;
revoke all on function public.remove_my_author_card_item(text, uuid) from public, anon, authenticated;
grant execute on function public.remove_my_author_card_item(text, uuid) to authenticated;
revoke all on function public.restore_my_author_card_item(text, uuid) from public, anon, authenticated;
grant execute on function public.restore_my_author_card_item(text, uuid) to authenticated;
revoke all on function public.save_my_author_card_order(uuid, text, uuid[]) from public, anon, authenticated;
grant execute on function public.save_my_author_card_order(uuid, text, uuid[]) to authenticated;
revoke all on function public.get_boks_author_card(text) from public, anon, authenticated;
grant execute on function public.get_boks_author_card(text) to anon, authenticated;
revoke all on function public.get_boks_author_card_materials(text) from public, anon, authenticated;
grant execute on function public.get_boks_author_card_materials(text) to anon, authenticated;
revoke all on function public.get_boks_card_cover(uuid) from public, anon, authenticated;
grant execute on function public.get_boks_card_cover(uuid) to anon, authenticated;
