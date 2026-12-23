-- The look of an author's визитка (2026-12-23), `docs/author-card.md`: one of
-- the designs in `lib/boks/author-card/designs.ts`, kept with the page so it
-- follows the author through a new @name and to any device.
--
-- Additive: a column that may be null (the classic card, as every card is
-- today), one function to choose, and `design` in the three answers that
-- describe a card. Pages opened before the release ignore the new key.

alter table public.author_spaces
  add column if not exists card_design text
  check (card_design is null or card_design ~ '^[a-z]{1,20}$');
comment on column public.author_spaces.card_design is
  'The визитка''s design (boks_card_designs()); null is the classic card. Set by set_my_author_card_design.';

-- The designs an author may choose: the ids of `designs.ts`, compared by its test.
create or replace function public.boks_card_designs()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'classic', 'dance', 'demon', 'wolf', 'queen', 'blossom', 'swans', 'feather', 'sleep',
    'carpet', 'red', 'pan', 'letter', 'marine', 'sirin', 'europa', 'chase', 'buyan',
    'guests', 'nocturne', 'pastel', 'pond', 'stride', 'foxes', 'north', 'paris'
  ];
$$;
revoke all on function public.boks_card_designs() from public, anon, authenticated;

create or replace function public.set_my_author_card_design(p_space_id uuid, p_design text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces;
begin
  if p_design is null or not (p_design = any (public.boks_card_designs())) then
    raise exception 'There is no such card design.' using errcode = '22023';
  end if;
  -- The page's owner or an editor; an author without a page gets one, as with the first link.
  v_space := public.boks_books_space(p_space_id, true);
  if v_space.id is null then
    raise exception 'This page is not available.' using errcode = '42501';
  end if;
  update public.author_spaces set card_design = p_design where id = v_space.id;
  return jsonb_build_object('spaceId', v_space.id::text, 'design', p_design);
end;
$$;
revoke all on function public.set_my_author_card_design(uuid, text) from public, anon, authenticated;
grant execute on function public.set_my_author_card_design(uuid, text) to authenticated;

-- As in 20261217100000_boks_author_cards.sql, with `design`.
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
    'design', coalesce(v_space.card_design, 'classic'),
    -- Without a page an author may still start one, if they have published boks (as for books).
    'canEdit', v_space.id is not null or exists (select 1 from public.published_boks b where b.author_user_id = v_uid)
  ) || case when v_space.id is null then jsonb_build_object('channels', '[]'::jsonb, 'materials', '[]'::jsonb)
            else public.boks_card_full(v_space) end;
end;
$$;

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
    'design', coalesce(v_space.card_design, 'classic'),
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
    'design', coalesce(v_space.card_design, 'classic'),
    'materials', coalesce((
      select jsonb_agg(public.boks_card_material_json(m) - 'version' order by m.position, m.created_at desc)
      from public.author_card_materials m where m.space_id = v_space.id and m.deleted_at is null
    ), '[]'::jsonb)
  );
end;
$$;
