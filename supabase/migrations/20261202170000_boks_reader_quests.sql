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
-- (`?s=<code>` or `?s=<code>.<share>`, `lib/boks/referral.ts`). A visit counts
-- once per device, never from a device the referrer used themselves. Sign-ups
-- that follow a visit are recorded as a later step of the same referral.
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
  ('gift-23', 'avatar', 'quest', null, null, 'Книжный гурман'),
  -- Backgrounds for bringing people: 30, then 100. Nobody has a background
  -- by default; these are the first ones a reader can earn.
  ('rain-kiosk', 'background', 'quest', null, null, 'Книжная лавка под дождём'),
  ('roofs-at-dusk', 'background', 'quest', null, null, 'Закат над крышами')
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
--
-- The link (`lib/boks/referral.ts`, ADR 0018) carries `?s=<code>` or
-- `?s=<code>.<share>`: whose link it is and, optionally, which share made it.
-- Nothing else rides in the link. What a share was (channel, bok, card) is a
-- row in `reader_shares` under its id, so saying more about a share later is
-- a new column here, never a new link format, and every link already sent
-- keeps working as it was.
--
-- A referral is an arrival (referrer, device) and the steps that device's
-- person went on to reach. `arrived` is the arrival row itself; every later
-- step (`signed_up` now; listening, subscribing, … when they come) is a row in
-- `reader_referral_steps`. A quest goal names the step it counts
-- (`boks_reader_referral_count`), so a new ladder is a new goal, not a new table.
--
-- Bounded by design, because anyone can call the visit function with a device
-- id they made up: at most 500 arrivals kept per referrer, 30 new a day, and 5
-- a day from one network address (a family, an office, a dorm on one Wi-Fi). Past that a visit is dropped quietly. The
-- rewards end at 100, so honest readers never meet the limits, and forged
-- visits cannot grow the table past 500 rows a reader.

-- One code per account, made the first time it is asked for, never changed and
-- never given to anyone else. Not secret: it names whose link it is, and the
-- worst a forged one does is credit someone.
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

-- A share a reader made: the id in the link after the dot, and what it was.
-- Registered by the sharer's browser in the background; a link whose share
-- never got here still credits its code. Channel and kind are open words
-- (`telegram`, `vk`, `copy`; `bok`, `author`, `story_card`), so a new button
-- needs no migration; `detail` is for the odd extra, small and flat.
create table if not exists public.reader_shares (
  user_id uuid not null references auth.users (id) on delete cascade,
  share_id text not null check (share_id ~ '^[a-z0-9]{6,12}$'),
  channel text check (channel is null or channel ~ '^[a-z][a-z0-9_]{0,23}$'),
  kind text check (kind is null or kind ~ '^[a-z][a-z0-9_]{0,23}$'),
  bok_id uuid references public.reels (id) on delete set null,
  target text check (target is null or char_length(target) <= 200),
  detail jsonb check (detail is null or (jsonb_typeof(detail) = 'object' and pg_column_size(detail) <= 300)),
  created_at timestamptz not null default now(),
  primary key (user_id, share_id)
);
alter table public.reader_shares enable row level security;
revoke all on table public.reader_shares from public, anon, authenticated;

-- One row per (referrer, device): the first time that device arrived by their link.
create table if not exists public.reader_referral_visits (
  referrer_user_id uuid not null references auth.users (id) on delete cascade,
  visitor_id text not null check (char_length(visitor_id) between 1 and 120),
  -- The person on the device when they arrived, or once they signed up.
  visitor_user_id uuid references auth.users (id) on delete set null,
  landing_bok uuid references public.reels (id) on delete set null,
  -- Which share brought them (`reader_shares`), when the link said.
  share_id text check (share_id is null or share_id ~ '^[a-z0-9]{6,12}$'),
  -- The network address, salted and hashed (`boks_request_net_hash`): only to
  -- cap visits from one place, never to find anyone.
  net_hash text check (net_hash is null or net_hash ~ '^[0-9a-f]{24}$'),
  created_at timestamptz not null default now(),
  primary key (referrer_user_id, visitor_id)
);
create index if not exists reader_referral_visits_visitor_idx on public.reader_referral_visits (visitor_id, created_at desc);
create index if not exists reader_referral_visits_recent_idx on public.reader_referral_visits (referrer_user_id, created_at desc);
alter table public.reader_referral_visits enable row level security;
revoke all on table public.reader_referral_visits from public, anon, authenticated;
comment on table public.reader_referral_visits is
  'People who arrived by a reader''s link, once per device per referrer: the `arrived` step of a referral. Later steps are in reader_referral_steps.';

-- What an arrival's person did after: one row per step reached. A person (an
-- account) reaches a step for one referrer only, so a sign-up is credited once.
create table if not exists public.reader_referral_steps (
  referrer_user_id uuid not null,
  visitor_id text not null,
  step text not null check (step ~ '^[a-z][a-z0-9_]{1,23}$' and step <> 'arrived'),
  person_user_id uuid references auth.users (id) on delete set null,
  reached_at timestamptz not null default now(),
  primary key (referrer_user_id, visitor_id, step),
  foreign key (referrer_user_id, visitor_id)
    references public.reader_referral_visits (referrer_user_id, visitor_id) on delete cascade
);
create unique index if not exists reader_referral_steps_person_once
  on public.reader_referral_steps (step, person_user_id) where person_user_id is not null;
create index if not exists reader_referral_steps_count_idx on public.reader_referral_steps (referrer_user_id, step);
alter table public.reader_referral_steps enable row level security;
revoke all on table public.reader_referral_steps from public, anon, authenticated;

-- The salt for network hashes, made once per database and never read out.
create table if not exists public.reader_referral_secret (
  one boolean primary key default true check (one),
  salt bytea not null default extensions.gen_random_bytes(16)
);
insert into public.reader_referral_secret (one) values (true) on conflict do nothing;
alter table public.reader_referral_secret enable row level security;
revoke all on table public.reader_referral_secret from public, anon, authenticated;

-- The address is the LAST entry of X-Forwarded-For: the one our own proxy
-- wrote (Caddy in production, Kong locally). Earlier entries come from the
-- client and can say anything. If a CDN is ever put in front of Caddy, every
-- visitor would share its few addresses here: set Caddy's `trusted_proxies`
-- for it then (docs/hosting.md).
create or replace function public.boks_request_net_hash()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_forwarded text := public.boks_request_header('x-forwarded-for');
  v_ip text := nullif(btrim(coalesce(
    reverse(split_part(reverse(nullif(btrim(v_forwarded), '')), ',', 1)),
    public.boks_request_header('x-real-ip'),
    ''
  )), '');
begin
  if v_ip is null then
    return null;
  end if;
  return left(encode(extensions.digest(convert_to(v_ip, 'UTF8') || (select s.salt from public.reader_referral_secret s), 'sha256'), 'hex'), 24);
end;
$$;
revoke all on function public.boks_request_net_hash() from public, anon, authenticated;

-- How many of a reader's arrivals reached a step. `arrived` is every arrival.
create or replace function public.boks_reader_referral_count(p_user_id uuid, p_step text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_step = 'arrived'
    then (select count(*)::integer from public.reader_referral_visits v where v.referrer_user_id = p_user_id)
    else (select count(*)::integer from public.reader_referral_steps s where s.referrer_user_id = p_user_id and s.step = p_step)
  end;
$$;
revoke all on function public.boks_reader_referral_count(uuid, text) from public, anon, authenticated;

-- A person who signed up on a device that had arrived by someone's link, in
-- the 30 days before: the last such link gets the `signed_up` step. Once per
-- account, ever. The account's start is its boks profile (made on the first
-- permanent sign-in, a guest's anonymous session does not count).
create or replace function public.boks_note_referral_signup(p_user_id uuid, p_visitor_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_joined timestamptz;
  v_arrival record;
begin
  if p_user_id is null or p_visitor_id is null then
    return;
  end if;
  if exists (select 1 from public.reader_referral_steps s where s.step = 'signed_up' and s.person_user_id = p_user_id) then
    return;
  end if;
  select p.created_at into v_joined from public.user_profiles p where p.user_id = p_user_id;
  if v_joined is null then
    return;
  end if;
  select v.referrer_user_id, v.visitor_id into v_arrival
  from public.reader_referral_visits v
  where v.visitor_id = p_visitor_id
    and v.referrer_user_id <> p_user_id
    and v.created_at <= v_joined
    and v.created_at > v_joined - interval '30 days'
  order by v.created_at desc
  limit 1;
  if v_arrival.referrer_user_id is null then
    return;
  end if;
  insert into public.reader_referral_steps (referrer_user_id, visitor_id, step, person_user_id)
  values (v_arrival.referrer_user_id, v_arrival.visitor_id, 'signed_up', p_user_id)
  on conflict do nothing;
  update public.reader_referral_visits v set visitor_user_id = p_user_id
  where v.referrer_user_id = v_arrival.referrer_user_id and v.visitor_id = v_arrival.visitor_id and v.visitor_user_id is null;
end;
$$;
revoke all on function public.boks_note_referral_signup(uuid, text) from public, anon, authenticated;

-- The caller's code, made on first use. The device asking is remembered as
-- theirs, and, if they signed up on it after arriving by someone's link, that
-- link is credited with the sign-up.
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
    -- Before the device becomes theirs: a sign-up on it credits whoever brought them.
    perform public.boks_note_referral_signup(v_uid, v_visitor);
    insert into public.reader_own_devices (user_id, visitor_id) values (v_uid, v_visitor)
    on conflict (user_id, visitor_id) do update set seen_at = now();
    -- A visit counted from this device before it was known as theirs (opened
    -- signed out, say) was the referrer all along: it stops counting.
    delete from public.reader_referral_visits v where v.referrer_user_id = v_uid and v.visitor_id = v_visitor;
    -- Devices not seen for a year are forgotten, so the list stays small.
    delete from public.reader_own_devices d where d.user_id = v_uid and d.seen_at < now() - interval '1 year';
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

-- The sharer's browser saying what a share was. Quiet on anything odd; at most
-- 200 shares a day per account, so it cannot be used to fill the table.
create or replace function public.register_reader_share(
  p_share_id text,
  p_channel text default null,
  p_kind text default null,
  p_bok uuid default null,
  p_target text default null,
  p_detail jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_share text := lower(btrim(coalesce(p_share_id, '')));
  v_channel text := lower(nullif(btrim(coalesce(p_channel, '')), ''));
  v_kind text := lower(nullif(btrim(coalesce(p_kind, '')), ''));
begin
  if v_uid is null or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    return;
  end if;
  if v_share !~ '^[a-z0-9]{6,12}$' then
    return;
  end if;
  if (select count(*) from public.reader_shares s where s.user_id = v_uid and s.created_at > now() - interval '1 day') >= 200 then
    return;
  end if;
  insert into public.reader_shares (user_id, share_id, channel, kind, bok_id, target, detail)
  values (
    v_uid, v_share,
    case when v_channel ~ '^[a-z][a-z0-9_]{0,23}$' then v_channel end,
    case when v_kind ~ '^[a-z][a-z0-9_]{0,23}$' then v_kind end,
    case when p_bok is not null and exists (select 1 from public.reels r where r.id = p_bok) then p_bok end,
    left(nullif(btrim(coalesce(p_target, '')), ''), 200),
    case when jsonb_typeof(p_detail) = 'object' and pg_column_size(p_detail) <= 300 then nullif(p_detail, '{}'::jsonb) end
  )
  on conflict (user_id, share_id) do nothing;
end;
$$;
revoke all on function public.register_reader_share(text, text, text, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.register_reader_share(text, text, text, uuid, text, jsonb) to authenticated;

-- A visit that came by someone's link. Silent whatever happens: a broken or
-- forged code, the referrer's own device, a device already counted, a limit
-- reached.
drop function if exists public.record_reader_referral_visit(text, text, uuid, jsonb);
create or replace function public.record_reader_referral_visit(
  p_code text,
  p_visitor_id text,
  p_bok uuid default null,
  p_share text default null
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
  v_share text := lower(btrim(coalesce(p_share, '')));
  v_referrer uuid;
  v_net text;
  v_total integer;
  v_today integer;
  v_from_here integer;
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
  if exists (select 1 from public.reader_own_devices d where d.user_id = v_referrer and d.visitor_id = v_visitor)
     or exists (select 1 from public.reader_referral_visits v where v.referrer_user_id = v_referrer and v.visitor_id = v_visitor) then
    return;
  end if;
  v_net := public.boks_request_net_hash();
  select count(*)::integer,
         count(*) filter (where v.created_at > now() - interval '1 day')::integer,
         count(*) filter (where v_net is not null and v.net_hash = v_net and v.created_at > now() - interval '1 day')::integer
    into v_total, v_today, v_from_here
  from public.reader_referral_visits v
  where v.referrer_user_id = v_referrer;
  if v_total >= 500 or v_today >= 30 or v_from_here >= 5 then
    return;
  end if;
  insert into public.reader_referral_visits (referrer_user_id, visitor_id, visitor_user_id, landing_bok, share_id, net_hash)
  values (
    v_referrer, v_visitor,
    case when not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then v_uid end,
    case when p_bok is not null and exists (select 1 from public.reels r where r.id = p_bok) then p_bok end,
    case when v_share ~ '^[a-z0-9]{6,12}$' then v_share end,
    v_net
  )
  on conflict (referrer_user_id, visitor_id) do nothing;
end;
$$;
revoke all on function public.record_reader_referral_visit(text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.record_reader_referral_visit(text, text, uuid, text) to anon, authenticated;

-- ------------------------------------------------------------------ quests

create table if not exists public.reader_quest_claims (
  user_id uuid not null references auth.users (id) on delete cascade,
  quest text not null check (quest in ('bookworm', 'guide', 'guide-30', 'guide-100')),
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
-- answer (the page shows 5 of 5, not 12 of 5); claimed is final. The three
-- `guide` steps are one ladder of the same count: 5 people (the star), 30
-- (a background), 100 (another).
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
  v_claimed text[];
begin
  select count(*)::integer into v_follows from public.boks_reader_followed_pages(p_user_id);
  select count(*)::integer into v_likes
  from public.likes l join public.published_boks b on b.id = l.reel_id
  where l.user_id = p_user_id;
  select count(*)::integer into v_comments from public.comments c where c.user_id = p_user_id;
  v_visits := public.boks_reader_referral_count(p_user_id, 'arrived');
  select coalesce(array_agg(q.quest), '{}') into v_claimed from public.reader_quest_claims q where q.user_id = p_user_id;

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
      'claimed', 'bookworm' = any(v_claimed)
    )
  ) || (
    select jsonb_agg(jsonb_build_object(
      'id', step.id,
      'reward', step.reward,
      'goals', jsonb_build_array(jsonb_build_object('key', 'visits', 'step', 'arrived', 'count', least(v_visits, step.target), 'target', step.target)),
      'done', v_visits >= step.target,
      'claimed', step.id = any(v_claimed)
    ) order by step.target)
    from (values ('guide', 'gift-21', 5), ('guide-30', 'rain-kiosk', 30), ('guide-100', 'roofs-at-dusk', 100)) as step (id, reward, target)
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
    -- Where the reader's link stands on each step; the cabinet shows what it needs.
    'referrals', jsonb_build_object(
      'arrived', public.boks_reader_referral_count(i.user_id, 'arrived'),
      'signedUp', public.boks_reader_referral_count(i.user_id, 'signed_up')
    ),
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
