-- The Series registry, step 5 (docs/series-registry.md): the shelf's sections
-- and their order leave the code.
--
-- Until now `series-catalogue.ts` held the sections drawn above the shelf
-- (Halloween; Прохоров's and Мальо-Субботина's own sections) and the order
-- of every author's section, the database ones named by fingerprints of
-- their folders so that a new @handle did not move them. Here a section is a
-- row, an author's section is tied to their page rather than to a handle,
-- and Studio sets the order.
create table if not exists public.series_shelf_sections (
  -- A section's address (`/series/<key>`) and its name in the interface's
  -- message table when it has one (`series-view.tsx`).
  key text primary key check (key ~ '^[a-z0-9-]{2,60}$'),
  -- An author's section: this page. Its address follows the page's current
  -- @handle (`author-<handle>`) unless the section has a fixed key and pieces.
  author_space_id uuid unique references public.author_spaces (id) on delete cascade,
  -- The name, when the message table has none.
  title text check (title is null or char_length(title) between 1 and 200),
  -- The author's photo beside the name (a link-only file: never in the public repository).
  photo text check (photo is null or photo ~ '^/[A-Za-z0-9_./-]{3,160}$'),
  -- Pieces in their own order, for a section made by hand. None: the author's
  -- published Series, in their page's order.
  story_ids uuid[],
  -- Up from this day, and gone from that one, in the reader's own calendar.
  from_day date not null default '2000-01-01',
  until_day date,
  -- Place on the shelf, from the top. None: after the placed ones (authors in
  -- the order they published, then hand-made sections).
  position integer check (position is null or position >= 0),
  updated_at timestamptz not null default now()
);
create index if not exists series_shelf_sections_position_idx on public.series_shelf_sections (position);

alter table public.series_shelf_sections enable row level security;
revoke all on table public.series_shelf_sections from public, anon, authenticated;

-- Pieces that opened on the same day keep the order series-catalogue.ts gave
-- them (the first of a batch leads it). New ones: by when they were made.
alter table public.series add column if not exists shelf_rank integer check (shelf_rank is null or shelf_rank >= 0);
update public.series r set shelf_rank = o.rank
from (values
  ('3a69d8a9-8d92-4f11-bb87-64656657c967'::uuid, 0),
  ('72a6d484-3963-44b7-bca7-386aee7639dc'::uuid, 1),
  ('1064ee72-2234-480a-8a5e-b78b8d02f36f'::uuid, 2),
  ('d360fd79-214e-462c-85fd-db7e3b196311'::uuid, 3),
  ('084e5032-4aa2-4b32-b1ac-82c9cc4d1555'::uuid, 4),
  ('9d393761-211d-4675-b001-91d64a834820'::uuid, 5),
  ('cc7e3800-3567-42c1-ba08-8554a345e25c'::uuid, 6),
  ('6c74c9da-dca3-4a16-b238-12c93242dc1f'::uuid, 7),
  ('c79992b0-37ea-41f9-a2c8-cc645a3b43b7'::uuid, 8),
  ('4c517503-f15f-4602-9d29-e1ac34cbbfad'::uuid, 9),
  ('12794275-b2ca-48ea-a1a0-4fa1f3dd0a07'::uuid, 10),
  ('4eb182a0-770e-4b95-9059-07a31b229d78'::uuid, 11),
  ('cc083c1c-ae37-4390-b607-8abd4edd2f31'::uuid, 12),
  ('521c8ccd-83ed-478f-9f77-1eb2d6f8eff4'::uuid, 13),
  ('3e680406-1683-431a-b18e-4095f9caea2e'::uuid, 14),
  ('0b94e076-f41d-4f81-a2d2-c1e1efe2d9e7'::uuid, 15),
  ('8ec69ff8-473d-4fb9-a05d-92ae8567317a'::uuid, 16),
  ('89cf5983-6c4b-466a-b0e8-79ea30a7d418'::uuid, 17),
  ('abbf65a4-b64b-4d8d-aa92-2f3aee583b5a'::uuid, 18),
  ('45035e98-5bbf-4f3f-bb1b-f88f2bc02ac2'::uuid, 19),
  ('011660ae-2795-4b28-bd77-0404a4a2a8ba'::uuid, 20),
  ('7cf8f28a-3d1a-49df-a4bb-b10a274e5347'::uuid, 21),
  ('e07795ca-f5ee-4472-8646-f9dc64736c91'::uuid, 22),
  ('8e2ae832-c00c-43f0-ba4b-0acd5653df03'::uuid, 23),
  ('dc5150c6-fb9b-417c-8b29-40d274103acc'::uuid, 24),
  ('afa5a1ed-3019-455e-b550-475c9a498db3'::uuid, 25),
  ('99ee280f-faf5-4026-99fc-9cbec9d79a2a'::uuid, 26),
  ('7082de8a-56c4-441e-82d2-2c1ecb3c2d2c'::uuid, 27),
  ('7a67ce67-bceb-4e41-8f66-191718345880'::uuid, 28),
  ('8ca3bef0-9aa2-4d43-a21b-b9c3ed756aca'::uuid, 29),
  ('af757f35-36d7-48b6-8db3-51c8bffaffb6'::uuid, 30),
  ('1d2e5f7a-2501-466c-a583-0b2dade47571'::uuid, 31),
  ('9db4cce3-9594-4a6c-a860-324a330e89f8'::uuid, 32),
  ('da98c07c-3386-48b4-8d1f-be02a1ff6d74'::uuid, 33),
  ('d86fa888-50ab-493d-ae34-8ad574fc0845'::uuid, 34),
  ('c8e05b68-5a45-4eb0-935e-d8b0ad8e6b45'::uuid, 35),
  ('9d42d01d-5a3e-4ddb-a334-3f4dfdf5dffe'::uuid, 36),
  ('7322a7ff-0abf-4aba-b340-49477030ebed'::uuid, 37),
  ('61ba3680-210d-41ed-acae-39710a5af5c8'::uuid, 38),
  ('a49896d0-be71-4b1a-9380-590738af79a2'::uuid, 39),
  ('c85132ea-8f0b-495f-a468-c3339c624fa2'::uuid, 40),
  ('11cbb669-6c1b-4e03-a80a-27951c9abca9'::uuid, 41),
  ('9aa49ad9-579e-4721-881d-d84595a49975'::uuid, 42),
  ('226ea7f3-9aa8-4c2f-b654-01ee67b53fb2'::uuid, 43),
  ('ee470590-a93c-467e-aaeb-87ae00c0745e'::uuid, 44),
  ('202c3d9c-5a8e-4c91-8278-ab0fc4e602cf'::uuid, 45),
  ('3056ee24-d8c0-4963-923f-967213a3ec34'::uuid, 46)
) as o (bok_id, rank)
where r.bok_id = o.bok_id and r.state <> 'withdrawn';

-- What series-catalogue.ts said on 2026-12-02. Their names stay in the
-- interface's message table (`series-view.tsx`): a title here would make them
-- read as an author's own section from the database.
insert into public.series_shelf_sections (key, author_space_id, title, photo, story_ids, from_day, until_day, position)
values
  ('halloween', null, null, null,
   array['0b94e076-f41d-4f81-a2d2-c1e1efe2d9e7', '8ec69ff8-473d-4fb9-a05d-92ae8567317a', '89cf5983-6c4b-466a-b0e8-79ea30a7d418']::uuid[],
   '2026-10-17', '2026-11-03', null),
  ('prokhorov', (select s.id from public.author_spaces s join public.user_profiles p on p.user_id = s.owner_user_id where p.handle = 'prokhorov' and s.status <> 'merged' limit 1),
   null, '/l/XFKejQcwEa7M_7jI_1T6LA/f/prokhorov.webp',
   array['521c8ccd-83ed-478f-9f77-1eb2d6f8eff4', 'cc083c1c-ae37-4390-b607-8abd4edd2f31', 'cc7e3800-3567-42c1-ba08-8554a345e25c',
         '12794275-b2ca-48ea-a1a0-4fa1f3dd0a07', '4c517503-f15f-4602-9d29-e1ac34cbbfad', '6c74c9da-dca3-4a16-b238-12c93242dc1f',
         'c79992b0-37ea-41f9-a2c8-cc645a3b43b7', '3e680406-1683-431a-b18e-4095f9caea2e', '4eb182a0-770e-4b95-9059-07a31b229d78']::uuid[],
   '2026-11-08', null, 1),
  ('malyo-subbotina', (select s.id from public.author_spaces s join public.user_profiles p on p.user_id = s.owner_user_id where p.handle = 'malyo_subbotina' and s.status <> 'merged' limit 1),
   null, '/l/kmp-Mf-f1mysuSN14cB-Hg/f/malyo-subbotina-2.webp',
   array['3a69d8a9-8d92-4f11-bb87-64656657c967', '72a6d484-3963-44b7-bca7-386aee7639dc', '1064ee72-2234-480a-8a5e-b78b8d02f36f',
         'd360fd79-214e-462c-85fd-db7e3b196311', '084e5032-4aa2-4b32-b1ac-82c9cc4d1555', '9d393761-211d-4675-b001-91d64a834820']::uuid[],
   '2026-11-14', null, 2)
on conflict (key) do nothing;

insert into public.series_shelf_sections (key, author_space_id, position)
select 'author-' || replace(lower(p.handle), '_', '-'), s.id, o.position
from (values ('vodennikov', 0), ('demidov', 3), ('komarov', 4), ('avgust', 5), ('sorokin', 6)) as o (handle, position)
join public.user_profiles p on p.handle = o.handle
join public.author_spaces s on s.owner_user_id = p.user_id and s.status <> 'merged'
on conflict do nothing;

-- The sections as the shelf draws them. `id` is the address: a hand-made
-- section keeps its key; an author's own section follows their @handle.
create or replace function public.boks_series_sections_json()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', case when c.story_ids is null and p.handle is not null
               then 'author-' || replace(lower(p.handle), '_', '-') else c.key end,
    'title', c.title,
    'author', case when p.handle is not null then jsonb_build_object(
      'handle', p.handle,
      'name', coalesce(c.title, nullif(btrim(s.name), ''), p.handle),
      'photo', c.photo) end,
    'storyIds', to_jsonb(c.story_ids),
    'from', to_char(c.from_day, 'YYYY-MM-DD'),
    'until', to_char(c.until_day, 'YYYY-MM-DD'),
    'position', c.position
  ) order by c.position nulls last, c.key), '[]'::jsonb)
  from public.series_shelf_sections c
  left join public.author_spaces s on s.id = c.author_space_id
  left join public.user_profiles p on p.user_id = s.owner_user_id and p.banned_at is null;
$$;
revoke all on function public.boks_series_sections_json() from public, anon, authenticated;

-- As in 20261202100000, with the sections.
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
    'sections', public.boks_series_sections_json()
  );
$$;
revoke all on function public.get_boks_series_registry() from public;
grant execute on function public.get_boks_series_registry() to anon, authenticated;

-- Studio: the sections, and moving one up or down the shelf.
create or replace function public.boks_admin_series_sections()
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
  -- Placed or made by hand, then every author whose page is on the shelf and
  -- has no place yet (they go after the placed ones, newest last).
  return public.boks_series_sections_json() || coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', 'author-' || replace(lower(p.handle), '_', '-'),
      'title', null,
      'author', jsonb_build_object('handle', p.handle, 'name', coalesce(nullif(btrim(s.name), ''), p.handle), 'photo', null),
      'storyIds', null, 'from', '2000-01-01', 'until', null, 'position', null
    ) order by s.published_at, p.handle)
    from public.author_spaces s
    join public.user_profiles p on p.user_id = s.owner_user_id and p.banned_at is null
    where s.series_shelf and s.status = 'published' and s.kind = 'author' and p.handle is not null
      and not exists (select 1 from public.series_shelf_sections c where c.author_space_id = s.id)
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.boks_admin_series_sections() from public, anon;
grant execute on function public.boks_admin_series_sections() to authenticated;

-- The whole order at once: the keys and author pages in their new order.
-- Anything not named keeps no place (after the placed ones).
create or replace function public.boks_admin_set_series_section_order(p_ids text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id text;
  v_index integer := 0;
  v_key text;
begin
  if not public.is_boks_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  update public.series_shelf_sections set position = null, updated_at = now() where position is not null;
  foreach v_id in array coalesce(p_ids, '{}') loop
    v_key := null;
    select c.key into v_key from public.series_shelf_sections c where c.key = v_id;
    if v_key is null and v_id like 'author-%' then
      -- An author's section with no row yet: the page behind the address.
      select s.id::text into v_key
      from public.author_spaces s
      join public.user_profiles p on p.user_id = s.owner_user_id
      where 'author-' || replace(lower(p.handle), '_', '-') = v_id and s.status <> 'merged'
      limit 1;
      if v_key is not null then
        insert into public.series_shelf_sections (key, author_space_id)
        values (v_id, v_key::uuid)
        on conflict (author_space_id) do nothing;
        select c.key into v_key from public.series_shelf_sections c where c.author_space_id = v_key::uuid;
      end if;
    end if;
    if v_key is null then
      select c.key into v_key
      from public.series_shelf_sections c
      join public.author_spaces s on s.id = c.author_space_id
      join public.user_profiles p on p.user_id = s.owner_user_id
      where 'author-' || replace(lower(p.handle), '_', '-') = v_id;
    end if;
    if v_key is not null then
      update public.series_shelf_sections set position = v_index, updated_at = now() where key = v_key;
      v_index := v_index + 1;
    end if;
  end loop;
end;
$$;
revoke all on function public.boks_admin_set_series_section_order(text[]) from public, anon;
grant execute on function public.boks_admin_set_series_section_order(text[]) to authenticated;
