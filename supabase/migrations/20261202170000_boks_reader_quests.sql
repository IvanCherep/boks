-- Quests and referral links for the reader's cabinet (ADR 0018).
--
-- Every account now holds two plain avatars (a woman's and a man's
-- silhouette, tier `starter`). Twenty-three gift avatars join the catalogue:
-- the team may give any of them, and two are earned in the reader's cabinet:
--
-- * «Книжный гурман» (`gift-23`): follow 5 authors, like 5 boks, write 5
--   comments.
-- * «Звёздочка» (`gift-21`): 5 people arrive through your link.
--
-- A link is yours because every link you share carries your referral code
-- (`?s=`, base64url JSON, `lib/boks/referral.ts`). A visit counts once per
-- device, never from a device the referrer used themselves.
--
-- Progress is computed from what is there, not from a separate tally, so it
-- cannot drift: follows and likes as they stand, comments that exist,
-- referral visits recorded. A reward once claimed is the reader's.

-- ------------------------------------------------------------------ items

alter table public.reader_items drop constraint if exists reader_items_tier_check;
alter table public.reader_items add constraint reader_items_tier_check
  check (tier in ('starter', 'pass_free', 'pass_paid', 'gift', 'quest'));

alter table public.reader_item_grants drop constraint if exists reader_item_grants_source_check;
alter table public.reader_item_grants add constraint reader_item_grants_source_check
  check (source in ('pass', 'team', 'gift', 'quest'));

insert into public.reader_items (id, kind, tier, pass_id, pass_level, title) values
  ('reader-woman', 'avatar', 'starter', null, null, 'Читательница'),
  ('reader-man', 'avatar', 'starter', null, null, 'Читатель'),
  ('gift-01', 'avatar', 'gift', null, null, 'Месяц-книгочей'),
  ('gift-02', 'avatar', 'gift', null, null, 'Девушка с книгой'),
  ('gift-03', 'avatar', 'gift', null, null, 'Юноша с книгой'),
  ('gift-04', 'avatar', 'gift', null, null, 'Чернильница'),
  ('gift-05', 'avatar', 'gift', null, null, 'Книга-подарок'),
  ('gift-06', 'avatar', 'gift', null, null, 'Свеча'),
  ('gift-07', 'avatar', 'gift', null, null, 'Красный месяц'),
  ('gift-08', 'avatar', 'gift', null, null, 'Камешек в колпаке'),
  ('gift-09', 'avatar', 'gift', null, null, 'Бумажный кораблик'),
  ('gift-10', 'avatar', 'gift', null, null, 'Фонарь'),
  ('gift-11', 'avatar', 'gift', null, null, 'Чашка какао'),
  ('gift-12', 'avatar', 'gift', null, null, 'Книжное сердце'),
  ('gift-13', 'avatar', 'gift', null, null, 'Гриб-задира'),
  ('gift-14', 'avatar', 'gift', null, null, 'Пишущая машинка'),
  ('gift-15', 'avatar', 'gift', null, null, 'Театральная маска'),
  ('gift-16', 'avatar', 'gift', null, null, 'Сердитая книга'),
  ('gift-17', 'avatar', 'gift', null, null, 'Письмо со звездой'),
  ('gift-18', 'avatar', 'gift', null, null, 'Золотой ключ'),
  ('gift-19', 'avatar', 'gift', null, null, 'Бюст поэта'),
  ('gift-20', 'avatar', 'gift', null, null, 'Волшебная дверь'),
  ('gift-21', 'avatar', 'quest', null, null, 'Звёздочка'),
  ('gift-22', 'avatar', 'gift', null, null, 'Книжная лавка'),
  ('gift-23', 'avatar', 'quest', null, null, 'Книжный гурман')
on conflict (id) do nothing;

-- The form lists starters first, then what is held, then quest rewards
-- (earned right here), then the rest by pass level.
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
  ) order by
    it.kind,
    (it.tier = 'starter') desc,
    (it.tier = 'starter' or g.user_id is not null) desc,
    (it.tier = 'quest') desc,
    (it.tier = 'gift') desc,
    it.pass_level nulls first,
    it.id), '[]'::jsonb)
  from public.reader_items it
  left join public.reader_item_grants g on g.user_id = p_user_id and g.item_id = it.id
  where it.active and it.kind in ('avatar', 'background');
$$;
revoke all on function public.boks_reader_wardrobe_json(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------ referral links

-- One code per account, made the first time it is asked for. Not secret: it
-- names whose link it is, and the worst a forged one does is credit someone.
create table if not exists public.reader_referral_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[a-z0-9]{8}$'),
  created_at timestamptz not null default now()
);
alter table public.reader_referral_codes enable row level security;
revoke all on table public.reader_referral_codes from public, anon, authenticated;

-- Devices a referrer used themselves: a visit from one of them is not a new person.
create table if not exists public.reader_own_devices (
  user_id uuid not null references auth.users (id) on delete cascade,
  visitor_id text not null check (char_length(visitor_id) between 1 and 120),
  seen_at timestamptz not null default now(),
  primary key (user_id, visitor_id)
);
alter table public.reader_own_devices enable row level security;
revoke all on table public.reader_own_devices from public, anon, authenticated;

-- One row per (referrer, device): the first time that device arrived by their link.
create table if not exists public.reader_referral_visits (
  referrer_user_id uuid not null references auth.users (id) on delete cascade,
  visitor_id text not null check (char_length(visitor_id) between 1 and 120),
  visitor_user_id uuid references auth.users (id) on delete set null,
  landing_bok uuid references public.reels (id) on delete set null,
  -- Whatever else the link carried (`lib/boks/referral.ts`), small and kept as is.
  meta jsonb check (meta is null or (jsonb_typeof(meta) = 'object' and pg_column_size(meta) <= 600)),
  created_at timestamptz not null default now(),
  primary key (referrer_user_id, visitor_id)
);
create index if not exists reader_referral_visits_visitor_idx on public.reader_referral_visits (visitor_id);
alter table public.reader_referral_visits enable row level security;
revoke all on table public.reader_referral_visits from public, anon, authenticated;
comment on table public.reader_referral_visits is
  'People who arrived by a reader''s link, once per device per referrer. Counts toward the «Звёздочка» quest.';

-- The caller's code, made on first use; the device asking is remembered as theirs.
create or replace function public.get_my_referral_code(p_visitor_id text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_visitor text := left(nullif(btrim(coalesce(p_visitor_id, '')), ''), 120);
  v_code text;
  v_try integer := 0;
begin
  if v_uid is null or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    return null;
  end if;
  if v_visitor is not null then
    insert into public.reader_own_devices (user_id, visitor_id) values (v_uid, v_visitor)
    on conflict (user_id, visitor_id) do update set seen_at = now();
    -- A visit counted from this device before it was known as theirs (opened
    -- signed out, say) was the referrer all along: it stops counting.
    delete from public.reader_referral_visits v where v.referrer_user_id = v_uid and v.visitor_id = v_visitor;
  end if;
  select c.code into v_code from public.reader_referral_codes c where c.user_id = v_uid;
  while v_code is null and v_try < 8 loop
    v_try := v_try + 1;
    begin
      insert into public.reader_referral_codes (user_id, code)
      values (v_uid, substr(translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/=ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 1, 8))
      on conflict (user_id) do nothing;
    exception when unique_violation or check_violation then
      null;
    end;
    select c.code into v_code from public.reader_referral_codes c where c.user_id = v_uid;
  end loop;
  return v_code;
end;
$$;
revoke all on function public.get_my_referral_code(text) from public, anon, authenticated;
grant execute on function public.get_my_referral_code(text) to authenticated;

-- A visit that came by someone's link. Silent whatever happens: a broken or
-- forged code, the referrer's own device, a device already counted.
create or replace function public.record_reader_referral_visit(
  p_code text,
  p_visitor_id text,
  p_bok uuid default null,
  p_meta jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text := lower(btrim(coalesce(p_code, '')));
  v_visitor text := left(nullif(btrim(coalesce(p_visitor_id, '')), ''), 120);
  v_referrer uuid;
  v_meta jsonb := case when jsonb_typeof(p_meta) = 'object' and pg_column_size(p_meta) <= 600 then p_meta - 'r' end;
begin
  if v_code !~ '^[a-z0-9]{8}$' or v_visitor is null then
    return;
  end if;
  select c.user_id into v_referrer from public.reader_referral_codes c where c.code = v_code;
  if v_referrer is null then
    return;
  end if;
  -- The referrer opening their own link: this device is theirs from now on.
  if v_uid = v_referrer then
    insert into public.reader_own_devices (user_id, visitor_id) values (v_referrer, v_visitor)
    on conflict (user_id, visitor_id) do update set seen_at = now();
    delete from public.reader_referral_visits v where v.referrer_user_id = v_referrer and v.visitor_id = v_visitor;
    return;
  end if;
  if exists (select 1 from public.reader_own_devices d where d.user_id = v_referrer and d.visitor_id = v_visitor) then
    return;
  end if;
  insert into public.reader_referral_visits (referrer_user_id, visitor_id, visitor_user_id, landing_bok, meta)
  values (
    v_referrer, v_visitor, v_uid,
    case when p_bok is not null and exists (select 1 from public.reels r where r.id = p_bok) then p_bok end,
    nullif(v_meta, '{}'::jsonb)
  )
  on conflict (referrer_user_id, visitor_id) do nothing;
end;
$$;
revoke all on function public.record_reader_referral_visit(text, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.record_reader_referral_visit(text, text, uuid, jsonb) to anon, authenticated;

-- ------------------------------------------------------------------ quests

create table if not exists public.reader_quest_claims (
  user_id uuid not null references auth.users (id) on delete cascade,
  quest text not null check (quest in ('bookworm', 'guide')),
  claimed_at timestamptz not null default now(),
  primary key (user_id, quest)
);
alter table public.reader_quest_claims enable row level security;
revoke all on table public.reader_quest_claims from public, anon, authenticated;

-- Pages an account follows, published, once each: directly, or (older
-- follows) through the author account's own page.
create or replace function public.boks_reader_followed_pages(p_user_id uuid)
returns table (space_id uuid, followed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (s.id) s.id, f.created_at
  from (
    select sf.space_id, sf.created_at
    from public.author_space_follows sf
    where sf.follower_user_id = p_user_id
    union all
    select s2.id, af.created_at
    from public.author_follows af
    join public.author_spaces s2
      on s2.owner_user_id = af.author_user_id and s2.kind = 'author' and s2.status = 'published'
    where af.follower_user_id = p_user_id
  ) f
  join public.author_spaces s on s.id = f.space_id and s.status = 'published'
  order by s.id, f.created_at;
$$;
revoke all on function public.boks_reader_followed_pages(uuid) from public, anon, authenticated;

-- Where the account stands on each quest. Counts stop at the target in the
-- answer (the page shows 5 of 5, not 12 of 5); claimed is final.
create or replace function public.boks_reader_quests_json(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_target constant integer := 5;
  v_follows integer;
  v_likes integer;
  v_comments integer;
  v_visits integer;
  v_bookworm_claimed boolean;
  v_guide_claimed boolean;
begin
  select count(*)::integer into v_follows from public.boks_reader_followed_pages(p_user_id);
  select count(*)::integer into v_likes
  from public.likes l join public.published_boks b on b.id = l.reel_id
  where l.user_id = p_user_id;
  select count(*)::integer into v_comments from public.comments c where c.user_id = p_user_id;
  select count(*)::integer into v_visits from public.reader_referral_visits v where v.referrer_user_id = p_user_id;
  v_bookworm_claimed := exists (select 1 from public.reader_quest_claims q where q.user_id = p_user_id and q.quest = 'bookworm');
  v_guide_claimed := exists (select 1 from public.reader_quest_claims q where q.user_id = p_user_id and q.quest = 'guide');

  return jsonb_build_array(
    jsonb_build_object(
      'id', 'bookworm',
      'reward', 'gift-23',
      'goals', jsonb_build_array(
        jsonb_build_object('key', 'follows', 'count', least(v_follows, v_target), 'target', v_target),
        jsonb_build_object('key', 'likes', 'count', least(v_likes, v_target), 'target', v_target),
        jsonb_build_object('key', 'comments', 'count', least(v_comments, v_target), 'target', v_target)
      ),
      'done', v_follows >= v_target and v_likes >= v_target and v_comments >= v_target,
      'claimed', v_bookworm_claimed
    ),
    jsonb_build_object(
      'id', 'guide',
      'reward', 'gift-21',
      'goals', jsonb_build_array(
        jsonb_build_object('key', 'visits', 'count', least(v_visits, v_target), 'target', v_target)
      ),
      'done', v_visits >= v_target,
      'claimed', v_guide_claimed
    )
  );
end;
$$;
revoke all on function public.boks_reader_quests_json(uuid) from public, anon, authenticated;

-- The reward, once the quest is done. Claiming twice is harmless; the answer is
-- the caller's profile with the new avatar in the wardrobe.
create or replace function public.claim_reader_quest(p_quest text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.boks_require_reader_account();
  v_quest jsonb;
begin
  if public.is_boks_user_blocked(v_uid) then
    raise exception 'This account cannot collect rewards.' using errcode = '42501';
  end if;
  select q into v_quest from jsonb_array_elements(public.boks_reader_quests_json(v_uid)) q where q ->> 'id' = p_quest;
  if v_quest is null then
    raise exception 'There is no such quest.' using errcode = '22023';
  end if;
  if not (v_quest ->> 'done')::boolean and not (v_quest ->> 'claimed')::boolean then
    raise exception 'This quest is not finished yet.' using errcode = '22023', hint = 'reader_quest_unfinished';
  end if;
  -- Granted once, when first claimed: a second press changes nothing, and an
  -- avatar the team took back (`revoke_reader_item`) does not come back by it.
  insert into public.reader_quest_claims (user_id, quest) values (v_uid, p_quest) on conflict do nothing;
  if found then
    insert into public.reader_item_grants (user_id, item_id, source, note)
    values (v_uid, v_quest ->> 'reward', 'quest', p_quest)
    on conflict (user_id, item_id) do nothing;
  end if;
  return public.boks_my_reader_profile_json(v_uid);
end;
$$;
revoke all on function public.claim_reader_quest(text) from public, anon, authenticated;
grant execute on function public.claim_reader_quest(text) to authenticated;

-- The caller's own profile, now with quests and how many rewards wait.
create or replace function public.boks_my_reader_profile_json(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with q as (select public.boks_reader_quests_json(p_user_id) as quests)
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
    'quests', q.quests,
    'rewardsWaiting', (select count(*)::integer from jsonb_array_elements(q.quests) e where (e ->> 'done')::boolean and not (e ->> 'claimed')::boolean),
    'displayName', i.display_name,
    'complete', i.complete,
    'required', i.reader_profile_required and not i.complete,
    'isAuthor', i.is_author,
    'authorName', i.author_name,
    'authorPagePublic', i.author_page_public,
    'authorPhotoVersion', i.author_photo_version
  )
  from public.boks_reader_identities i, q
  where i.user_id = p_user_id;
$$;
revoke all on function public.boks_my_reader_profile_json(uuid) from public, anon, authenticated;

-- The caller's own profile, fresh: the cabinet asks on opening, so quest
-- progress made since the page loaded (a like, a comment) shows at once.
create or replace function public.get_my_reader_profile()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    return null;
  end if;
  return public.boks_my_reader_profile_json(v_uid);
end;
$$;
revoke all on function public.get_my_reader_profile() from public, anon, authenticated;
grant execute on function public.get_my_reader_profile() to authenticated;
