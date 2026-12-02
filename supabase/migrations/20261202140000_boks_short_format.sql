-- The short format (owner, 2026-12-02; `lib/boks/author/length.ts`).
--
-- A Boks Series lasts up to five minutes: a poem whole, from longer prose a
-- passage. Five minutes is the default, not a law of the schema: the editors
-- lift it for an author (`author_spaces.max_minutes`) or for one piece
-- (`bok_workshop.max_minutes`) on request, up to the platform's ceiling of
-- fifteen (`bok_voices.duration_ms`, 20 000 characters stay as they are).
--
-- 1. The two allowances, null = the default.
-- 2. `boks_length_limit_minutes(author, bok)`, `boks_reading_seconds(text, form)`
--    (the Workshop's `readingSeconds`).
-- 3. `boks_short_format_gate`: an author sending a piece to the editors
--    (`reels.status` → 'pending_review', or changing the text of a piece that
--    is there) is refused when the text reads longer than the limit + 20 % or
--    the chosen recording runs longer than the limit + 30 s. Studio's own
--    moves and pieces already with the editors are not touched.
-- 4. `get_my_workshop()` as in 20261123190000, with `maxMinutes` for the author and each piece.
-- 5. Studio: `studio_space_length(space)` and `studio_set_length_limit(space, bok, minutes)`.

alter table public.author_spaces
  add column if not exists max_minutes smallint check (max_minutes is null or max_minutes between 1 and 15);
alter table public.bok_workshop
  add column if not exists max_minutes smallint check (max_minutes is null or max_minutes between 1 and 15);
comment on column public.author_spaces.max_minutes is
  'Minutes a piece by this author may last; null = 5 (the short format, 2026-12-02). Raised by the editors on request.';
comment on column public.bok_workshop.max_minutes is
  'Minutes this piece may last; null = the author''s limit. Raised by the editors on request.';

create or replace function public.boks_reading_seconds(p_text text, p_form text)
returns integer
language sql
immutable
set search_path = ''
as $$
  -- About 14 characters a second for prose read aloud, 11 for verse (`readingSeconds`).
  select greatest(10, round(
    char_length(btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g')))::numeric
    / case when p_form = 'prose' then 14 else 11 end
  ))::integer;
$$;

create or replace function public.boks_length_limit_minutes(p_author uuid, p_bok_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select w.max_minutes from public.bok_workshop w where w.bok_id = p_bok_id),
    (select s.max_minutes from public.author_spaces s
     where s.owner_user_id = p_author and s.kind = 'author' and s.status in ('draft', 'published', 'unpublished')
     order by (s.status = 'published') desc, s.created_at limit 1),
    5
  )::integer;
$$;
revoke all on function public.boks_length_limit_minutes(uuid, uuid) from public, anon, authenticated;

create or replace function public.boks_short_format_gate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_minutes integer;
  v_form text;
  v_voice_ms integer;
begin
  -- Only the author's own sending; the team's moves are the team's decision.
  if new.status <> 'pending_review' or v_uid is null or new.author_user_id is distinct from v_uid then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'pending_review' and old.text is not distinct from new.text then
    return new;
  end if;
  v_minutes := public.boks_length_limit_minutes(new.author_user_id, new.id);
  select w.form into v_form from public.bok_workshop w where w.bok_id = new.id;
  if public.boks_reading_seconds(new.text, coalesce(v_form, 'poem')) > round(v_minutes * 60 * 1.2) then
    raise exception 'The text reads longer than % minutes. Send a passage, or ask the editors for a longer edition.', v_minutes
      using errcode = '22023', hint = 'too_long';
  end if;
  select v.duration_ms into v_voice_ms from public.bok_voices v where v.bok_id = new.id and v.user_id = new.author_user_id;
  if v_voice_ms > (v_minutes * 60 + 30) * 1000 then
    raise exception 'The recording is longer than % minutes. Read a passage, or ask the editors for a longer edition.', v_minutes
      using errcode = '22023', hint = 'too_long';
  end if;
  return new;
end;
$$;
revoke all on function public.boks_short_format_gate() from public, anon, authenticated;

drop trigger if exists boks_short_format_gate on public.reels;
create trigger boks_short_format_gate
  before insert or update of status, text on public.reels
  for each row execute function public.boks_short_format_gate();

-- get_my_workshop as in 20261123190000_boks_author_billing.sql, with the short format's minutes.
create or replace function public.get_my_workshop()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.boks_require_workshop_author();
  v_space public.author_spaces;
  v_handle text;
begin
  select * into v_space from public.author_spaces s
  where s.owner_user_id = v_uid and s.kind = 'author' and s.status in ('draft', 'published', 'unpublished') and s.verified
  order by (s.status = 'published') desc, s.created_at
  limit 1;
  select p.handle into v_handle from public.user_profiles p where p.user_id = v_uid;

  return jsonb_build_object(
    'author', jsonb_build_object(
      'userId', v_uid::text,
      'handle', v_handle,
      'name', coalesce(v_space.name, case when v_handle is not null then '@' || v_handle end),
      'pageId', v_space.id::text,
      'pageStatus', v_space.status,
      'billing', coalesce(v_space.billing, 'partner'),
      -- A paid author before the money: Series work waits for it.
      'awaitingPayment', public.boks_author_unpaid(v_uid),
      -- The short format: minutes a new piece may last (5 unless the editors allowed more).
      'maxMinutes', coalesce(v_space.max_minutes, 5)
    ),
    'plan', jsonb_build_object(
      -- Our authors have no yearly limit: the team decides the batches.
      -- Paid authors: the number their contract was signed with; ours: no limit.
      'perYear', case when v_space.billing = 'paid' then (
        select a.series_per_year from public.author_agreements a
        where a.user_id = v_uid and a.pay_state <> 'cancelled' limit 1
      ) end,
      'perWeek', 1,
      'usedThisYear', (
        select count(*)::integer from public.bok_series_work w
        where w.author_id = v_uid and w.state in ('accepted', 'sent', 'published')
          and w.accepted_at >= date_trunc('year', now())
      )
    ),
    'pieces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id::text,
        'title', r.title,
        'text', r.text,
        'status', r.status,
        'coverRequested', r.cover_requested,
        'coverVersion', r.cover_version,
        'createdAt', r.created_at,
        'updatedAt', r.updated_at,
        'form', coalesce(bw.form, 'poem'),
        'shelvedAt', bw.shelved_at,
        'queuePos', bw.queue_pos,
        'maxMinutes', coalesce(bw.max_minutes, v_space.max_minutes, 5),
        'notes', coalesce(bw.notes, '{}'::jsonb),
        'voice', case when v.bok_id is null then null else jsonb_build_object(
          'file', v.file, 'durationMs', v.duration_ms, 'source', v.source, 'name', v.name,
          'at', v.recorded_at, 'current', v.fingerprint = public.boks_voice_fingerprint(r.text)
        ) end,
        'decision', case when d.bok_id is null then null else jsonb_build_object(
          'decision', d.decision, 'kind', d.kind, 'note', d.note, 'at', d.decided_at
        ) end,
        'series', case when sw.bok_id is null then null else jsonb_build_object(
          'state', sw.state, 'acceptedAt', sw.accepted_at, 'sentAt', sw.sent_at, 'publishedAt', sw.published_at,
          'workId', sw.work_id::text, 'revision', aw.revision, 'workStatus', aw.status,
          -- The Series sent to the author, to watch before publishing; null before it is sent.
          'seriesPiece', case when sw.state in ('sent', 'published') then coalesce(aw.series_piece, sw.series_piece) end
        ) end,
        'importedFrom', null
      ) order by r.created_at desc, r.id)
      from (
        select * from public.reels
        where author_user_id = v_uid and status <> 'archived'
        order by created_at desc, id
        limit 200
      ) r
      left join public.bok_workshop bw on bw.bok_id = r.id
      left join public.bok_voices v on v.bok_id = r.id and v.user_id = v_uid
      left join public.bok_editor_decisions d on d.bok_id = r.id
        and ((d.decision = 'changes' and r.status = 'draft') or (d.decision = 'refused' and r.status = 'rejected'))
      left join public.bok_series_work sw on sw.bok_id = r.id and sw.state in ('accepted', 'sent', 'published')
      left join public.author_space_works aw on aw.id = sw.work_id
    ), '[]'::jsonb),
    'ready', coalesce((
      select jsonb_agg(jsonb_build_object(
        'workId', w.id::text, 'revision', w.revision, 'title', w.title, 'format', w.format, 'bokId', w.bok_id::text
      ) order by w.position nulls last, w.ready_at)
      from public.author_space_works w
      where v_space.id is not null and w.space_id = v_space.id and w.status = 'ready'
        and not exists (select 1 from public.bok_series_work s where s.work_id = w.id)
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_my_workshop() from public, anon, authenticated;
grant execute on function public.get_my_workshop() to authenticated;

-- Studio «Длина работ»: the author's limit and the pieces that need a word about it.
create or replace function public.studio_space_length(p_space_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces;
begin
  perform public.boks_require_editor();
  select * into v_space from public.author_spaces where id = p_space_id;
  if v_space.id is null or v_space.kind <> 'author' then
    raise exception 'This page does not exist.' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'minutes', v_space.max_minutes,
    'owned', v_space.owner_user_id is not null,
    -- Pieces longer than the default, or with their own allowance.
    'pieces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', x.id::text, 'title', x.title, 'status', x.status, 'seconds', x.seconds,
        'voiceMs', x.voice_ms, 'minutes', x.max_minutes
      ) order by x.updated_at desc)
      from (
        select r.id, r.title, r.status, r.updated_at, w.max_minutes, v.duration_ms as voice_ms,
          public.boks_reading_seconds(r.text, coalesce(w.form, 'poem')) as seconds
        from public.reels r
        left join public.bok_workshop w on w.bok_id = r.id
        left join public.bok_voices v on v.bok_id = r.id and v.user_id = r.author_user_id
        where v_space.owner_user_id is not null and r.author_user_id = v_space.owner_user_id
          and r.status in ('draft', 'pending_review', 'withdrawn')
        order by r.updated_at desc
        limit 200
      ) x
      where x.max_minutes is not null or x.seconds > 360 or coalesce(x.voice_ms, 0) > 330000
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.studio_space_length(uuid) from public, anon, authenticated;
grant execute on function public.studio_space_length(uuid) to authenticated;

-- p_bok_id null: the author's limit; otherwise one piece's. p_minutes null: back to the default.
create or replace function public.studio_set_length_limit(p_space_id uuid, p_bok_id uuid, p_minutes integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces;
begin
  perform public.boks_require_editor();
  if p_minutes is not null and p_minutes not between 1 and 15 then
    raise exception 'From 1 to 15 minutes.' using errcode = '22023';
  end if;
  select * into v_space from public.author_spaces where id = p_space_id for update;
  if v_space.id is null or v_space.kind <> 'author' then
    raise exception 'This page does not exist.' using errcode = 'P0002';
  end if;
  if p_bok_id is null then
    update public.author_spaces set max_minutes = case when p_minutes = 5 then null else p_minutes end where id = p_space_id;
  else
    if v_space.owner_user_id is null or not exists (
      select 1 from public.reels r where r.id = p_bok_id and r.author_user_id = v_space.owner_user_id
    ) then
      raise exception 'This text does not exist.' using errcode = 'P0002';
    end if;
    insert into public.bok_workshop (bok_id, author_id, max_minutes)
    values (p_bok_id, v_space.owner_user_id, p_minutes)
    on conflict (bok_id) do update set max_minutes = excluded.max_minutes, updated_at = now();
  end if;
  return public.studio_space_length(p_space_id);
end;
$$;
revoke all on function public.studio_set_length_limit(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.studio_set_length_limit(uuid, uuid, integer) to authenticated;
