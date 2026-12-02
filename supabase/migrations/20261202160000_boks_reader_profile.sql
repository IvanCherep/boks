-- The reader's profile: a page of their own for every account (ADR 0018).
--
-- Until now a person in boks was only their @handle. A reader now also has a
-- name (first and last), where they live, and, if they like, a line about what
-- they read. Comments are signed with that name and lead to the reader's page,
-- which shows what they liked and whom they read.
--
-- Three rules shape the schema:
--
-- * An author's name comes from their author page (`author_spaces.name`), so
--   an author is never asked for it twice and the two never disagree. Only an
--   author may show their page photo as a reader. The reader profile never
--   changes the page.
-- * Avatars, backgrounds, frames and name icons are not free for all: most
--   are Boks Pass rewards, some premium. A person shows only what they hold
--   (`reader_item_grants`, or an item the house gives everyone, tier
--   `starter`). Ownership is checked when saving and again when shown, so a
--   grant taken back takes the picture off the page and the comments.
-- * Accounts made from now on fill the profile in right after signing up
--   (`user_profiles.reader_profile_required`). Accounts that already exist are
--   invited, and need it only to comment.
-- * Nothing here is reachable through the Data API: the table has no grants,
--   and every read and write goes through a security definer function that
--   checks who is asking (ADR 0011).

-- ------------------------------------------------------------------ storage

create table if not exists public.reader_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  first_name text check (first_name is null or (
    char_length(first_name) between 1 and 40 and first_name !~ '[<>@#$%^&*_=+{}|\\/:;"!?[:digit:][:cntrl:]]'
  )),
  last_name text check (last_name is null or (
    char_length(last_name) between 1 and 40 and last_name !~ '[<>@#$%^&*_=+{}|\\/:;"!?[:digit:][:cntrl:]]'
  )),
  -- A city, a village, a region: whatever the reader calls home, as they write it.
  place text check (place is null or (char_length(place) between 2 and 80 and place !~ '[<>[:cntrl:]]')),
  -- Literary interests, optional. One short paragraph; line breaks are kept.
  interests text check (interests is null or (
    char_length(interests) between 1 and 280 and interests !~ '[<>]' and interests !~ E'[\\x01-\\x09\\x0b-\\x1f\\x7f]'
  )),
  -- A held avatar item, 'author' for an author's page photo, 'initials' when
  -- chosen on purpose, or null (never chosen: an author's photo, else initials).
  avatar text check (avatar is null or avatar ~ '^[a-z][a-z0-9-]{1,31}$'),
  -- A held background item, or null for the house background.
  background text check (background is null or background ~ '^[a-z][a-z0-9-]{1,31}$'),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.reader_profiles is
  'A reader''s own profile: name, place, literary interests, chosen avatar. Read and written only through get_boks_user_context, save_my_reader_profile, get_boks_reader_profile and get_bok_comments.';

alter table public.reader_profiles enable row level security;
revoke all on table public.reader_profiles from public, anon, authenticated;

-- Existing accounts get false; every account created after this migration, true.
alter table public.user_profiles
  add column if not exists reader_profile_required boolean not null default false;
alter table public.user_profiles
  alter column reader_profile_required set default true;

comment on column public.user_profiles.reader_profile_required is
  'Set for accounts created after the reader profile shipped: they fill it in right after signing up. Older accounts are only invited.';

-- ------------------------------------------------------------------ items

-- Everything a reader can wear on their page. Ids are the site's; `pass_id`
-- and `pass_level` are the Boks Pass reward this item is (catalogue v47).
-- `components/boks/reader-profile/catalog.ts` draws the avatars and
-- backgrounds and must name the same ids (a test reads this list).
-- Tiers: `starter` (every account holds it), `pass_free` and `pass_paid`
-- (earned on the free or paid track), `gift` (given by the team only).
create table if not exists public.reader_items (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{1,31}$' and id not in ('author', 'initials')),
  kind text not null check (kind in ('avatar', 'background', 'frame', 'name_icon')),
  tier text not null check (tier in ('starter', 'pass_free', 'pass_paid', 'gift')),
  pass_id text unique,
  pass_level integer check (pass_level is null or pass_level between 1 and 200),
  title text not null,
  active boolean not null default true
);
alter table public.reader_items enable row level security;
revoke all on table public.reader_items from public, anon, authenticated;
comment on table public.reader_items is
  'What a reader can wear: avatars, backgrounds, frames, name icons. Held through reader_item_grants or tier starter.';

insert into public.reader_items (id, kind, tier, pass_id, pass_level, title) values
  ('p01', 'name_icon', 'pass_paid', 'p01', 1, 'Заветная лира'),
  ('cat', 'avatar', 'pass_paid', 'p02', 2, 'Учёный кот'),
  ('f03', 'name_icon', 'pass_free', 'f03', 3, 'Сухой цветок'),
  ('p05', 'frame', 'pass_paid', 'p05', 5, 'Учёная цепь'),
  ('p07', 'name_icon', 'pass_paid', 'p07', 7, 'Якорь странствий'),
  ('leshy', 'avatar', 'pass_paid', 'p08', 8, 'Леший'),
  ('chernomor-gardens', 'background', 'pass_paid', 'p09', 9, 'Сады Черномора'),
  ('p12', 'name_icon', 'pass_paid', 'p12', 12, 'Хранитель тайны'),
  ('p13', 'frame', 'pass_paid', 'p13', 13, 'Осенний дуб'),
  ('p14', 'name_icon', 'pass_paid', 'p14', 14, 'Брегет Онегина'),
  ('p15', 'name_icon', 'pass_paid', 'p15', 15, 'Изумрудный орех'),
  ('balda', 'avatar', 'pass_free', 'f16', 16, 'Балда'),
  ('balda-rope', 'background', 'pass_paid', 'p16', 16, 'Балда и верёвка'),
  ('chernomor', 'avatar', 'pass_paid', 'p17', 17, 'Черномор'),
  ('kazan-turn', 'background', 'pass_paid', 'p18', 18, 'Казанский поворот'),
  ('p21', 'name_icon', 'pass_paid', 'p21', 21, 'Шмель Гвидона'),
  ('p22', 'frame', 'pass_paid', 'p22', 22, 'Морская пена'),
  ('p23', 'frame', 'pass_paid', 'p23', 23, 'Мох и дерево'),
  ('belogorsk-night', 'background', 'pass_paid', 'p27', 27, 'Ночь у Белогорской'),
  ('f28', 'name_icon', 'pass_free', 'f28', 28, 'Шлем витязя'),
  ('p31', 'name_icon', 'pass_paid', 'p31', 31, 'Попутный ветер'),
  ('p34', 'frame', 'pass_paid', 'p34', 34, 'Чистый лёд'),
  ('dream-bear', 'background', 'pass_paid', 'p35', 35, 'Медведь из сна'),
  ('p37', 'name_icon', 'pass_paid', 'p37', 37, 'Золотой петушок'),
  ('f39', 'name_icon', 'pass_free', 'f39', 39, 'Театральный взгляд'),
  ('shamakhan', 'avatar', 'pass_paid', 'p39', 39, 'Шамаханская царица'),
  ('p40', 'name_icon', 'pass_paid', 'p40', 40, 'Спелый соблазн'),
  ('yaga', 'avatar', 'pass_paid', 'p41', 41, 'Баба-яга'),
  ('p42', 'frame', 'pass_paid', 'p42', 42, 'Открытый занавес'),
  ('dadon', 'avatar', 'pass_free', 'f44', 44, 'Царь Дадон'),
  ('p44', 'name_icon', 'pass_paid', 'p44', 44, 'Кольцо Маши'),
  ('cockerel-dawn', 'background', 'pass_paid', 'p46', 46, 'Петушок на заре'),
  ('p48', 'name_icon', 'pass_paid', 'p48', 48, 'Перо вдохновения'),
  ('f49', 'name_icon', 'pass_free', 'f49', 49, 'Карта странствий'),
  ('pink-bakhchisaray', 'background', 'pass_paid', 'p49', 49, 'Розовый Бахчисарай'),
  ('p50', 'name_icon', 'pass_paid', 'p50', 50, 'Месяц и звезда'),
  ('p51', 'name_icon', 'pass_paid', 'p51', 51, 'Багряный лист'),
  ('p54', 'frame', 'pass_paid', 'p54', 54, 'Лебединое перо'),
  ('giant-level', 'background', 'pass_paid', 'p55', 55, 'Уровень великана'),
  ('p57', 'frame', 'pass_paid', 'p57', 57, 'Петербургский бал'),
  ('pushkin', 'avatar', 'pass_paid', 'p59', 59, 'Пушкин.')
on conflict (id) do nothing;

-- Who holds what. Written by the pass when it gives a reward, or by the team
-- (`grant_reader_item`). Taking a grant back is deleting the row.
create table if not exists public.reader_item_grants (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null references public.reader_items (id) on delete cascade,
  source text not null check (source in ('pass', 'team', 'gift')),
  note text check (note is null or char_length(note) <= 200),
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
alter table public.reader_item_grants enable row level security;
revoke all on table public.reader_item_grants from public, anon, authenticated;
comment on table public.reader_item_grants is
  'Items a reader holds. Never granted to clients; read by the reader profile functions.';

-- Whether an account may wear an item of a kind now.
create or replace function public.boks_reader_holds(p_user_id uuid, p_item text, p_kind text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.reader_items it
    where it.id = p_item and it.kind = p_kind and it.active
      and (it.tier = 'starter' or exists (
        select 1 from public.reader_item_grants g where g.user_id = p_user_id and g.item_id = it.id
      ))
  );
$$;
revoke all on function public.boks_reader_holds(uuid, text, text) from public, anon, authenticated;

-- The wardrobe the form shows: every active avatar and background, held or
-- not, with what it takes to get one. Locked items are part of the picture
-- (they say what the pass gives); only held ones can be chosen.
create or replace function public.boks_reader_wardrobe_json(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', it.id,
    'kind', it.kind,
    'tier', it.tier,
    'passLevel', it.pass_level,
    'held', it.tier = 'starter' or g.user_id is not null
  ) order by it.kind, (it.tier = 'starter' or g.user_id is not null) desc, it.pass_level nulls first, it.id), '[]'::jsonb)
  from public.reader_items it
  left join public.reader_item_grants g on g.user_id = p_user_id and g.item_id = it.id
  where it.active and it.kind in ('avatar', 'background');
$$;
revoke all on function public.boks_reader_wardrobe_json(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------ identity

-- One row per account: what a reader is called and how they look, resolved.
-- Internal, never granted: functions below read it.
create or replace view public.boks_reader_identities as
select
  p.user_id,
  p.handle,
  p.created_at,
  p.banned_at,
  p.reader_profile_required,
  (s.id is not null and nullif(btrim(s.name), '') is not null) as is_author,
  nullif(btrim(s.name), '') as author_name,
  (s.id is not null and s.status = 'published') as author_page_public,
  case when s.status = 'published' and s.photo is not null then s.photo_version end as author_photo_version,
  r.first_name,
  r.last_name,
  r.place,
  r.interests,
  r.avatar as chosen_avatar,
  -- The name shown everywhere: the author page's name, else first and last.
  coalesce(
    nullif(btrim(s.name), ''),
    case when r.first_name is not null and r.last_name is not null then r.first_name || ' ' || r.last_name end
  ) as display_name,
  -- What shows in the circle: initials when chosen on purpose; an avatar
  -- they still hold; else an author's public page photo; else initials.
  case
    when r.avatar = 'initials' then null
    when r.avatar is not null and r.avatar <> 'author' and public.boks_reader_holds(p.user_id, r.avatar, 'avatar') then r.avatar
    when s.status = 'published' and s.photo is not null then 'author'
  end as avatar,
  r.background as chosen_background,
  case when public.boks_reader_holds(p.user_id, r.background, 'background') then r.background end as background,
  -- Complete: a name to sign with (an author's page name, or first and
  -- last name) and a place, for everyone.
  (
    r.place is not null
    and (
      nullif(btrim(s.name), '') is not null
      or (r.first_name is not null and r.last_name is not null)
    )
  ) as complete
from public.user_profiles p
left join public.reader_profiles r on r.user_id = p.user_id
left join public.author_spaces s
  on s.owner_user_id = p.user_id and s.kind = 'author' and s.status <> 'merged';

revoke all on public.boks_reader_identities from public, anon, authenticated;
comment on view public.boks_reader_identities is
  'Internal: a reader''s resolved name, avatar and completeness. Never granted; read by security definer functions only.';

-- The caller's own profile, as the client keeps it in the account context.
create or replace function public.boks_my_reader_profile_json(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'firstName', i.first_name,
    'lastName', i.last_name,
    'place', i.place,
    'interests', i.interests,
    'avatar', i.avatar,
    'chosenAvatar', i.chosen_avatar,
    'background', i.background,
    'chosenBackground', i.chosen_background,
    'wardrobe', public.boks_reader_wardrobe_json(i.user_id),
    'displayName', i.display_name,
    'complete', i.complete,
    'required', i.reader_profile_required and not i.complete,
    'isAuthor', i.is_author,
    'authorName', i.author_name,
    'authorPagePublic', i.author_page_public,
    'authorPhotoVersion', i.author_photo_version
  )
  from public.boks_reader_identities i
  where i.user_id = p_user_id;
$$;
revoke all on function public.boks_my_reader_profile_json(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------ account context

create or replace function public.get_boks_user_context()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_is_anonymous boolean := coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false);
  v_context jsonb;
begin
  if v_uid is null then
    return jsonb_build_object(
      'userId', null, 'email', null, 'isAnonymous', true, 'role', 'reader',
      'handle', null,
      'termsAcceptedAt', null, 'termsVersion', null,
      'hasAnyAdmin', exists (select 1 from public.user_profiles where role = 'admin' and banned_at is null),
      'likes', 0, 'readingLanguages', array[]::text[],
      'languageCoverage', public.boks_language_coverage(), 'bannedAt', null, 'banReason', null,
      'readerProfile', null
    );
  end if;

  select jsonb_build_object(
    'userId', v_uid::text, 'email', u.email, 'isAnonymous', v_is_anonymous,
    'role', coalesce(p.role, 'reader'), 'handle', p.handle,
    'termsAcceptedAt', p.terms_accepted_at, 'termsVersion', p.terms_version,
    'hasAnyAdmin', exists (select 1 from public.user_profiles where role = 'admin' and banned_at is null),
    'likes', (select count(*)::integer from public.likes where user_id = v_uid),
    'readingLanguages', coalesce(p.reading_languages, array[]::text[]),
    'languageCoverage', public.boks_language_coverage(),
    'bannedAt', p.banned_at, 'banReason', p.ban_reason,
    'readerProfile', case when p.user_id is null or v_is_anonymous then null else public.boks_my_reader_profile_json(v_uid) end
  ) into v_context
  from auth.users u left join public.user_profiles p on p.user_id = u.id
  where u.id = v_uid;

  return coalesce(v_context, jsonb_build_object(
    'userId', v_uid::text, 'email', null, 'isAnonymous', v_is_anonymous,
    'role', 'reader', 'handle', null,
    'termsAcceptedAt', null, 'termsVersion', null, 'hasAnyAdmin', true,
    'likes', 0, 'readingLanguages', array[]::text[],
    'languageCoverage', public.boks_language_coverage(),
    'bannedAt', case when public.is_boks_user_blocked(v_uid) then now() else null end,
    'banReason', case when public.is_boks_user_blocked(v_uid) then 'This account was deleted.' else null end,
    'readerProfile', null
  ));
end;
$$;
revoke all on function public.get_boks_user_context() from public, anon, authenticated;
grant execute on function public.get_boks_user_context() to anon, authenticated;

-- ------------------------------------------------------------------ writing

-- Tidies a typed value: trimmed, inner runs of spaces made one, empty as null.
create or replace function public.boks_tidy_text(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(regexp_replace(coalesce(p_value, ''), '[ \t]+', ' ', 'g')), '');
$$;
revoke all on function public.boks_tidy_text(text) from public, anon, authenticated;

create or replace function public.save_my_reader_profile(
  p_first_name text,
  p_last_name text,
  p_place text,
  p_interests text,
  p_avatar text,
  p_background text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_anonymous boolean := coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false);
  v_is_author boolean;
  v_first text := public.boks_tidy_text(p_first_name);
  v_last text := public.boks_tidy_text(p_last_name);
  v_place text := public.boks_tidy_text(p_place);
  -- Interests keep their line breaks, at most one empty line between paragraphs.
  v_interests text := nullif(btrim(regexp_replace(regexp_replace(replace(coalesce(p_interests, ''), E'\r', ''), '[ \t]+', ' ', 'g'), E'\n{3,}', E'\n\n', 'g')), '');
  v_avatar text := nullif(btrim(coalesce(p_avatar, '')), '');
  v_background text := nullif(btrim(coalesce(p_background, '')), '');
  v_name_problem text := '[<>@#$%^&*_=+{}|\\/:;"!?[:digit:][:cntrl:]]';
begin
  if v_uid is null or v_anonymous then
    raise exception 'Sign in to fill in your profile.' using errcode = '42501';
  end if;
  if public.is_boks_user_blocked(v_uid) then
    raise exception 'This boks account is suspended.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.user_profiles where user_id = v_uid) then
    raise exception 'Your account is still being set up. Try again in a moment.' using errcode = '22023';
  end if;

  select i.is_author into v_is_author
  from public.boks_reader_identities i where i.user_id = v_uid;

  -- An author signs with their page's name; the name fields are kept if
  -- sent, never required. The place is asked of everyone.
  if not coalesce(v_is_author, false) then
    if v_first is null then
      raise exception 'Enter your first name.' using errcode = '22023', hint = 'reader_profile_first_name';
    end if;
    if v_last is null then
      raise exception 'Enter your last name.' using errcode = '22023', hint = 'reader_profile_last_name';
    end if;
  end if;
  if v_place is null then
    raise exception 'Enter your city or the place you live.' using errcode = '22023', hint = 'reader_profile_place';
  end if;

  -- A name is a word: at least two characters with a letter among them, not
  -- a dash or a dot standing in for one.
  if v_first is not null and (char_length(v_first) not between 2 and 40 or v_first ~ v_name_problem or v_first !~ '[[:alpha:]]') then
    raise exception 'A first name has letters only, up to 40.' using errcode = '22023', hint = 'reader_profile_first_name';
  end if;
  if v_last is not null and (char_length(v_last) not between 2 and 40 or v_last ~ v_name_problem or v_last !~ '[[:alpha:]]') then
    raise exception 'A last name has letters only, up to 40.' using errcode = '22023', hint = 'reader_profile_last_name';
  end if;
  if v_place is not null and (char_length(v_place) not between 2 and 80 or v_place ~ '[<>[:cntrl:]]' or v_place !~ '[[:alpha:]]') then
    raise exception 'A place is 2 to 80 characters.' using errcode = '22023', hint = 'reader_profile_place';
  end if;
  if v_interests is not null and (char_length(v_interests) > 280 or v_interests ~ '[<>]') then
    raise exception 'Literary interests fit in 280 characters.' using errcode = '22023', hint = 'reader_profile_interests';
  end if;
  -- Only what this account holds: an author's own photo, or an item granted
  -- to it (or given to everyone). A locked reward cannot be put on by hand.
  if v_avatar is not null and not (
    v_avatar = 'initials'
    or (v_avatar = 'author' and coalesce(v_is_author, false))
    or public.boks_reader_holds(v_uid, v_avatar, 'avatar')
  ) then
    raise exception 'That avatar is not yours yet.' using errcode = '22023', hint = 'reader_profile_avatar';
  end if;
  if v_background is not null and not public.boks_reader_holds(v_uid, v_background, 'background') then
    raise exception 'That background is not yours yet.' using errcode = '22023', hint = 'reader_profile_background';
  end if;

  insert into public.reader_profiles as r (user_id, first_name, last_name, place, interests, avatar, background)
  values (v_uid, v_first, v_last, v_place, v_interests, v_avatar, v_background)
  on conflict (user_id) do update set
    first_name = excluded.first_name,
    last_name = excluded.last_name,
    place = excluded.place,
    interests = excluded.interests,
    avatar = excluded.avatar,
    background = excluded.background,
    updated_at = now();

  update public.reader_profiles r
  set completed_at = now()
  from public.boks_reader_identities i
  where r.user_id = v_uid and i.user_id = v_uid and i.complete and r.completed_at is null;

  return public.boks_my_reader_profile_json(v_uid);
end;
$$;
revoke all on function public.save_my_reader_profile(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.save_my_reader_profile(text, text, text, text, text, text) to authenticated;

-- ------------------------------------------------------------------ the public page

-- A reader's page by @handle, for anyone. Only a complete profile shows more
-- than the handle: then what they liked (newest first, at most 48 published
-- boks) and whom they follow (published author and editorial pages, newest
-- first, at most 48). Both are public, like the comments they lead to.
-- A suspended or unknown account is null.
create or replace function public.get_boks_reader_profile(p_handle text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_handle text := lower(btrim(ltrim(coalesce(p_handle, ''), '@')));
  v_identity public.boks_reader_identities;
  v_likes jsonb := '[]'::jsonb;
  v_like_count integer := 0;
  v_following jsonb := '[]'::jsonb;
  v_following_count integer := 0;
  v_quotes jsonb := '[]'::jsonb;
  v_quote_count integer := 0;
begin
  if v_handle = '' then
    return null;
  end if;

  select i.* into v_identity
  from public.boks_reader_identities i
  where lower(i.handle) = v_handle and i.banned_at is null
    and not public.is_boks_user_blocked(i.user_id);

  if v_identity.user_id is null then
    return null;
  end if;

  if v_identity.complete then
    select count(*)::integer into v_like_count
    from public.likes l
    join public.published_boks b on b.id = l.reel_id
    where l.user_id = v_identity.user_id;

    select coalesce(jsonb_agg(jsonb_build_object(
      'storyId', q.id::text,
      'title', q.title,
      'authorName', q.author_name,
      'authorHandle', q.author_handle,
      'minutes', q.minutes,
      'likedAt', q.liked_at
    ) order by q.liked_at desc), '[]'::jsonb) into v_likes
    from (
      select b.id, b.title, b.author_name, b.author_handle, b.minutes, l.created_at as liked_at
      from public.likes l
      join public.published_boks b on b.id = l.reel_id
      where l.user_id = v_identity.user_id
      order by l.created_at desc
      limit 48
    ) q;

    -- Pages followed directly, and authors followed as accounts (older
    -- follows) through their published author page; one entry per page.
    with followed as (
      select distinct on (s.id)
        s.id, public.boks_space_handle(s) as handle, s.kind,
        coalesce(nullif(btrim(s.name), ''), '@' || public.boks_space_handle(s)) as name,
        case when s.photo is null then null else s.photo_version end as photo_version,
        f.created_at
      from (
        select sf.space_id, sf.created_at
        from public.author_space_follows sf
        where sf.follower_user_id = v_identity.user_id
        union all
        select s2.id, af.created_at
        from public.author_follows af
        join public.author_spaces s2
          on s2.owner_user_id = af.author_user_id and s2.kind = 'author' and s2.status = 'published'
        where af.follower_user_id = v_identity.user_id
      ) f
      join public.author_spaces s on s.id = f.space_id and s.status = 'published'
      order by s.id, f.created_at
    )
    select
      (select count(*)::integer from followed),
      coalesce((
        select jsonb_agg(jsonb_build_object(
          'handle', q.handle,
          'name', q.name,
          'kind', q.kind,
          'photoVersion', q.photo_version
        ) order by q.created_at desc)
        from (select * from followed order by created_at desc limit 48) q
      ), '[]'::jsonb)
    into v_following_count, v_following;

    -- Lines the reader saved, from boks still published: the newest three
    -- on the page, the rest through `get_boks_reader_quotes`.
    select count(*)::integer into v_quote_count
    from public.saved_lines sl join public.published_boks b on b.id = sl.bok_id
    where sl.user_id = v_identity.user_id;
    v_quotes := public.get_boks_reader_quotes(v_identity.handle, null, 3);
  end if;

  return jsonb_build_object(
    'handle', v_identity.handle,
    'isMe', coalesce(v_identity.user_id = v_uid, false),
    'complete', v_identity.complete,
    'displayName', case when v_identity.complete then v_identity.display_name end,
    'place', case when v_identity.complete then v_identity.place end,
    'interests', case when v_identity.complete then v_identity.interests end,
    'avatar', v_identity.avatar,
    'photoVersion', case when v_identity.avatar = 'author' then v_identity.author_photo_version end,
    'background', v_identity.background,
    'isAuthor', v_identity.is_author and v_identity.author_page_public,
    'readingSince', v_identity.created_at,
    'likesCount', v_like_count,
    'likes', v_likes,
    'followingCount', v_following_count,
    'following', v_following,
    'quotesCount', v_quote_count,
    'quotes', v_quotes
  );
end;
$$;
revoke all on function public.get_boks_reader_profile(text) from public, anon, authenticated;
grant execute on function public.get_boks_reader_profile(text) to anon, authenticated;

-- A reader's saved lines, newest first, a page at a time (before a time,
-- at most 30). Public like their likes, and only once the profile is complete.
create or replace function public.get_boks_reader_quotes(p_handle text, p_before timestamptz default null, p_limit integer default 20)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id::text,
    'passage', q.passage,
    'storyId', q.bok_id::text,
    'slug', q.slug,
    'title', q.title,
    'authorName', q.author_name,
    'savedAt', q.created_at
  ) order by q.created_at desc, q.id), '[]'::jsonb)
  from (
    select sl.id, sl.passage, sl.bok_id, sl.created_at, b.slug, b.title, b.author_name
    from public.boks_reader_identities i
    join public.saved_lines sl on sl.user_id = i.user_id
    join public.published_boks b on b.id = sl.bok_id
    where lower(i.handle) = lower(btrim(ltrim(coalesce(p_handle, ''), '@')))
      and i.complete and i.banned_at is null and not public.is_boks_user_blocked(i.user_id)
      and (p_before is null or sl.created_at < p_before)
    order by sl.created_at desc, sl.id
    limit greatest(1, least(coalesce(p_limit, 20), 30))
  ) q;
$$;
revoke all on function public.get_boks_reader_quotes(text, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.get_boks_reader_quotes(text, timestamptz, integer) to anon, authenticated;

-- ------------------------------------------------------------------ giving items

-- The team gives an item to a reader by @handle (a gift, a prize, a pass
-- reward granted by hand until the pass writes its own). Admins only.
create or replace function public.grant_reader_item(p_handle text, p_item text, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_user uuid;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_boks_admin(v_uid) then
    raise exception 'Only the boks team can give items.' using errcode = '42501';
  end if;
  select p.user_id into v_user from public.user_profiles p where lower(p.handle) = lower(btrim(ltrim(coalesce(p_handle, ''), '@')));
  if v_user is null then
    raise exception 'There is no such reader.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.reader_items it where it.id = p_item and it.active) then
    raise exception 'There is no such item.' using errcode = '22023';
  end if;
  insert into public.reader_item_grants (user_id, item_id, source, note, granted_by)
  values (v_user, p_item, 'team', left(v_note, 200), v_uid)
  on conflict (user_id, item_id) do nothing;
  return public.boks_reader_wardrobe_json(v_user);
end;
$$;
revoke all on function public.grant_reader_item(text, text, text) from public, anon, authenticated;
grant execute on function public.grant_reader_item(text, text, text) to authenticated;

-- And takes it back. What was worn disappears from the page and comments at once.
create or replace function public.revoke_reader_item(p_handle text, p_item text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_user uuid;
begin
  if not public.is_boks_admin(v_uid) then
    raise exception 'Only the boks team can take items back.' using errcode = '42501';
  end if;
  select p.user_id into v_user from public.user_profiles p where lower(p.handle) = lower(btrim(ltrim(coalesce(p_handle, ''), '@')));
  if v_user is null then
    raise exception 'There is no such reader.' using errcode = '22023';
  end if;
  delete from public.reader_item_grants g where g.user_id = v_user and g.item_id = p_item;
  return public.boks_reader_wardrobe_json(v_user);
end;
$$;
revoke all on function public.revoke_reader_item(text, text) from public, anon, authenticated;
grant execute on function public.revoke_reader_item(text, text) to authenticated;

-- ------------------------------------------------------------------ comments

-- The same comments, now signed: name, avatar and the page photo version
-- for an author. A commenter without a complete profile (an older comment)
-- still shows their @handle.
create or replace function public.get_bok_comments(p_reel_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id,
    'storyId', q.reel_id::text,
    'visitorName', coalesce(q.display_name, q.visitor_handle),
    'visitorHandle', q.visitor_handle,
    'visitorDisplayName', q.display_name,
    'visitorAvatar', q.avatar,
    'visitorPhotoVersion', q.photo_version,
    'body', q.body,
    'createdAt', q.created_at,
    'parentCommentId', q.parent_comment_id,
    'likesCount', q.likes_count,
    'likedByMe', q.liked_by_me
  ) order by q.created_at asc, q.id asc), '[]'::jsonb)
  from (
    select
      c.id,
      c.reel_id,
      c.body,
      c.created_at,
      c.parent_comment_id,
      coalesce(i.handle, 'reader') as visitor_handle,
      case when i.complete then i.display_name end as display_name,
      i.avatar,
      case when i.avatar = 'author' then i.author_photo_version end as photo_version,
      (select count(*)::integer from public.comment_likes cl where cl.comment_id = c.id) as likes_count,
      exists (
        select 1
        from public.comment_likes mine
        where mine.comment_id = c.id
          and mine.user_id = (select auth.uid())
      ) as liked_by_me
    from public.comments c
    join public.reels r on r.id = c.reel_id and r.status = 'published'
    left join public.boks_reader_identities i on i.user_id = c.user_id
    where c.reel_id = p_reel_id
    order by c.created_at desc, c.id desc
    limit 1000
  ) q;
$$;
revoke all on function public.get_bok_comments(uuid) from public, anon, authenticated;
grant execute on function public.get_bok_comments(uuid) to anon, authenticated;

-- Writing a comment now needs a name to sign it with: a complete profile.
create or replace function public.create_bok_comment(
  p_reel_id uuid,
  p_body text,
  p_parent_comment_id bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_anonymous boolean := coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false);
  v_body text := btrim(coalesce(p_body, ''));
  v_identity public.boks_reader_identities;
  v_row public.comments;
begin
  if v_uid is null or v_anonymous then
    raise exception 'Create a free account to join the conversation.' using errcode = '42501';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 1200 then
    raise exception 'A comment must be between 1 and 1200 characters.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.reels where id = p_reel_id and status = 'published'
  ) then
    raise exception 'That boks is not available.' using errcode = '22023';
  end if;

  if p_parent_comment_id is not null and not exists (
    select 1
    from public.comments
    where id = p_parent_comment_id
      and reel_id = p_reel_id
      and parent_comment_id is null
  ) then
    raise exception 'That conversation is no longer available.' using errcode = '22023';
  end if;

  select i.* into v_identity
  from public.boks_reader_identities i
  where i.user_id = v_uid;

  if v_identity.handle is null then
    raise exception 'Choose your @nickname before commenting.' using errcode = '42501';
  end if;
  if not v_identity.complete then
    raise exception 'Fill in your name and city to comment.' using errcode = '42501', hint = 'reader_profile_incomplete';
  end if;

  insert into public.comments (user_id, reel_id, body, parent_comment_id)
  values (v_uid, p_reel_id, v_body, p_parent_comment_id)
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'storyId', v_row.reel_id::text,
    'visitorName', v_identity.display_name,
    'visitorHandle', v_identity.handle,
    'visitorDisplayName', v_identity.display_name,
    'visitorAvatar', v_identity.avatar,
    'visitorPhotoVersion', case when v_identity.avatar = 'author' then v_identity.author_photo_version end,
    'body', v_row.body,
    'createdAt', v_row.created_at,
    'parentCommentId', v_row.parent_comment_id,
    'likesCount', 0,
    'likedByMe', false
  );
end;
$$;
revoke all on function public.create_bok_comment(uuid, text, bigint) from public, anon, authenticated;
grant execute on function public.create_bok_comment(uuid, text, bigint) to authenticated;
