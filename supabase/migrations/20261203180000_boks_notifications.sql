-- Letters a person chooses to get (docs/notifications.md).
--
-- * daily_author: once a day, new comments and likes on the boks they wrote;
-- * daily_reader: once a day, replies to their comments and likes on them;
-- * weekly: the weekly letter (new on boks, what to read);
-- * platform_news: news of the platform, now and then.
--
-- Everything is on until switched off. A person without a row has every
-- letter on; a row appears the first time they change anything, or when the
-- first daily letter is sent to them.
--
-- The daily letter covers everything since the last one it carried
-- (`daily_through`), at most three days back, so a day skipped for the mail
-- budget is carried over rather than lost. The facts are gathered here; the
-- wording is TypeScript (lib/boks/notifications/digest.ts). No grants on the
-- tables (ADR 0011): readers go through the functions below, which check who
-- is asking; the job runs as the database owner.

create table public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  daily_author boolean not null default true,
  daily_reader boolean not null default true,
  weekly boolean not null default true,
  platform_news boolean not null default true,
  -- One click off a letter from its footer, without signing in.
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  -- The daily letter has covered everything up to here.
  daily_through timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;
revoke all on table public.notification_preferences from public, anon, authenticated;
comment on table public.notification_preferences is
  'Which letters a person gets. Read and written only through get_my_notification_preferences, set_my_notification_preferences, boks_unsubscribe_letter and the digest job.';

-- Every letter sent: the daily budget (Resend's 100 a day are shared with
-- sign-in codes) and the record of what went to whom.
create table public.notification_sends (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete cascade,
  kind text not null check (kind in ('daily', 'weekly', 'platform_news')),
  provider_id text,
  sent_at timestamptz not null default now()
);

create index notification_sends_sent_idx on public.notification_sends (sent_at desc);
create index notification_sends_user_idx on public.notification_sends (user_id, sent_at desc);
alter table public.notification_sends enable row level security;
revoke all on table public.notification_sends from public, anon, authenticated;
comment on table public.notification_sends is 'Letters sent, one row each. Never granted; written by the digest job.';

-- ------------------------------------------------------------ the person

-- An account whose boks a reader can like: written by it, or on its author page.
create or replace function public.boks_writes_boks(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null and (
    exists (select 1 from public.reels r where r.author_user_id = p_user_id and r.status = 'published')
    or exists (
      select 1 from public.author_spaces s
      where s.owner_user_id = p_user_id and s.kind = 'author' and s.status <> 'merged'
    )
  );
$$;

create or replace function public.get_my_notification_preferences()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'dailyAuthor', coalesce(p.daily_author, true),
    'dailyReader', coalesce(p.daily_reader, true),
    'weekly', coalesce(p.weekly, true),
    'platformNews', coalesce(p.platform_news, true),
    'isAuthor', public.boks_writes_boks(auth.uid())
  )
  from (select auth.uid() as uid) me
  left join public.notification_preferences p on p.user_id = me.uid
  where me.uid is not null;
$$;

create or replace function public.set_my_notification_preferences(
  p_daily_author boolean,
  p_daily_reader boolean,
  p_weekly boolean,
  p_platform_news boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in to choose your letters.' using errcode = '42501';
  end if;
  insert into public.notification_preferences as p (user_id, daily_author, daily_reader, weekly, platform_news, daily_through)
  values (v_uid, coalesce(p_daily_author, true), coalesce(p_daily_reader, true), coalesce(p_weekly, true), coalesce(p_platform_news, true), now())
  on conflict (user_id) do update set
    daily_author = excluded.daily_author,
    daily_reader = excluded.daily_reader,
    weekly = excluded.weekly,
    platform_news = excluded.platform_news,
    -- Switched back on: start from now, not from what happened while it was off.
    daily_through = case
      when not (p.daily_author or p.daily_reader) and (excluded.daily_author or excluded.daily_reader) then now()
      else p.daily_through
    end,
    updated_at = now();
  return public.get_my_notification_preferences();
end;
$$;

-- The footer's one click. Kinds: author, reader, weekly, platform_news, all.
-- Returns false for a token nobody has.
create or replace function public.boks_unsubscribe_letter(p_token uuid, p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_kind not in ('author', 'reader', 'weekly', 'platform_news', 'all') then
    raise exception 'Unknown letter.' using errcode = '22023';
  end if;
  update public.notification_preferences set
    daily_author = case when p_kind in ('author', 'all') then false else daily_author end,
    daily_reader = case when p_kind in ('reader', 'all') then false else daily_reader end,
    weekly = case when p_kind in ('weekly', 'all') then false else weekly end,
    platform_news = case when p_kind in ('platform_news', 'all') then false else platform_news end,
    updated_at = now()
  where unsubscribe_token = p_token;
  return found;
end;
$$;

revoke all on function public.get_my_notification_preferences() from public, anon, authenticated;
revoke all on function public.boks_writes_boks(uuid) from public, anon, authenticated;
revoke all on function public.set_my_notification_preferences(boolean, boolean, boolean, boolean) from public, anon, authenticated;
revoke all on function public.boks_unsubscribe_letter(uuid, text) from public, anon, authenticated;
grant execute on function public.get_my_notification_preferences() to authenticated;
grant execute on function public.set_my_notification_preferences(boolean, boolean, boolean, boolean) to authenticated;
grant execute on function public.boks_unsubscribe_letter(uuid, text) to anon, authenticated;

-- ------------------------------------------------------------ the job

-- Up to p_limit people with something new, each with what happened since
-- their last letter: as author (comments, likes on their boks) and as reader
-- (replies to their comments, likes on them). One's own actions never count;
-- a reply on one's own bok is told once, as author. Authors first, then
-- whoever was answered. Gives every recipient a preferences row, so each has
-- an unsubscribe token for the footer.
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
    select u.id as user_id, u.email,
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
    select p.user_id, p.email, p.since,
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

-- What the job sent: moves each recipient's watermark and records the send.
-- `p_sent` is [{"userId": "...", "providerId": "..."}].
create or replace function public.boks_notification_digest_sent(p_until timestamptz, p_sent jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with sent as (
    select (item ->> 'userId')::uuid as user_id, item ->> 'providerId' as provider_id
    from jsonb_array_elements(coalesce(p_sent, '[]'::jsonb)) item
  ),
  moved as (
    update public.notification_preferences p set daily_through = p_until
    from sent s where p.user_id = s.user_id
    returning p.user_id
  )
  insert into public.notification_sends (user_id, kind, provider_id)
  select s.user_id, 'daily', s.provider_id from sent s join moved m on m.user_id = s.user_id;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Letters of every kind sent since a moment: the job's share of the day's budget.
create or replace function public.boks_notification_sent_since(p_since timestamptz)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.notification_sends where sent_at >= p_since;
$$;

revoke all on function public.boks_notification_digest_batch(timestamptz, integer) from public, anon, authenticated;
revoke all on function public.boks_notification_digest_sent(timestamptz, jsonb) from public, anon, authenticated;
revoke all on function public.boks_notification_sent_since(timestamptz) from public, anon, authenticated;
