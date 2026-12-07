-- Texts the team prepared for the cabinet keep the team's order in the Workshop.
--
-- boks_hand_space_seeds hands all of a page's texts in one transaction, so
-- they all got the same created_at and submitted_at (now()). The Workshop
-- lists works by created_at desc, id and «Отдать все» queues them in that
-- order, so five texts came out in random order (2, 1, 4, 5, 3) and the
-- editors would draw the Series in that order. Now the first text is the
-- newest by a millisecond (shown first) and the earliest submitted (queued
-- first); the rest follow one millisecond apart.
-- Hands the page's waiting texts to an account: each becomes a draft in the
-- Workshop with its form and, when the team attached one, its recording.
create or replace function public.boks_hand_space_seeds(p_space_id uuid, p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seed public.author_space_seeds;
  v_byline text;
  v_count integer := 0;
begin
  if p_space_id is null or p_user_id is null then
    return 0;
  end if;
  -- Drafts are the account's own writes, which wait for the site's terms
  -- (`reject_blocked_boks_user_mutation`): until then the texts stay with the
  -- page, and the terms trigger below hands them over.
  if not exists (select 1 from public.user_profiles p where p.user_id = p_user_id and p.terms_accepted_at is not null) then
    return 0;
  end if;
  select coalesce(
    (select s.name from public.author_spaces s where s.owner_user_id = p_user_id and s.status <> 'merged' and s.name is not null limit 1),
    (select s.name from public.author_spaces s where s.id = p_space_id),
    (select '@' || p.handle from public.user_profiles p where p.user_id = p_user_id)
  ) into v_byline;

  for v_seed in
    select * from public.author_space_seeds
    where space_id = p_space_id and handed_at is null
    order by position, created_at
    for update
  loop
    if exists (select 1 from public.reels r where r.id = v_seed.id) then
      continue;
    end if;
    insert into public.reels (
      id, title, author_name, text, genre, mood, status, author_user_id, submitted_at, updated_at, created_at, cover_requested
    )
    values (
      v_seed.id, v_seed.title, left(coalesce(v_byline, ''), 120), v_seed.text, 'literary', 'quiet',
      'draft', p_user_id, now() - interval '1 second' + v_count * interval '1 millisecond', now(),
      now() - v_count * interval '1 millisecond', false
    );
    insert into public.bok_workshop (bok_id, author_id, form, updated_at)
    values (v_seed.id, p_user_id, v_seed.form, now())
    on conflict (bok_id) do update set form = excluded.form, author_id = excluded.author_id, updated_at = now();
    if v_seed.voice is not null then
      insert into public.bok_voices (bok_id, user_id, file, duration_ms, source, name, fingerprint, recorded_at, updated_at)
      values (
        v_seed.id, p_user_id, v_seed.voice ->> 'file', (v_seed.voice ->> 'durationMs')::integer, 'upload',
        left(nullif(btrim(coalesce(v_seed.voice ->> 'name', '')), ''), 200), v_seed.voice ->> 'fingerprint',
        coalesce(public.boks_try_timestamptz(v_seed.voice ->> 'recordedAt'), now()), now()
      )
      on conflict (bok_id) do nothing;
    end if;
    update public.author_space_seeds set handed_at = now(), handed_to = p_user_id, updated_at = now() where id = v_seed.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.boks_hand_space_seeds(uuid, uuid) from public, anon, authenticated;
