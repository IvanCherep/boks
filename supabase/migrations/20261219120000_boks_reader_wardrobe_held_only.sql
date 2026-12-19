-- A reader sees only the avatars and backgrounds that are theirs (owner's
-- decision, 2026-12-19). Until now `wardrobe` listed the whole catalogue with
-- `held: false` on the rest, and the form drew it dimmed and locked. What is
-- coming with the pass is a surprise for later, so it is no longer sent at all:
-- what can be earned today is shown by the quests, each with its own reward.
--
-- The team holds everything: an admin tries items on before readers get them.
-- Being an admin is read from the owner's own row, not through
-- `is_boks_admin(p_user_id)`, which answers only about the caller: the avatar an
-- admin wears has to look the same to everyone who reads their comment.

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
      and (it.tier = 'starter'
        or exists (select 1 from public.reader_item_grants g where g.user_id = p_user_id and g.item_id = it.id)
        or exists (select 1 from public.user_profiles u where u.user_id = p_user_id and u.role = 'admin' and u.banned_at is null))
  );
$$;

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
    -- Always true now; kept for pages opened before this change.
    'held', true
  ) order by
    it.kind,
    (it.tier = 'starter') desc,
    (it.tier = 'quest') desc,
    (it.tier = 'gift') desc,
    it.pass_level nulls first,
    it.id), '[]'::jsonb)
  from public.reader_items it
  where it.active and it.kind in ('avatar', 'background')
    and public.boks_reader_holds(p_user_id, it.id, it.kind);
$$;

revoke all on function public.boks_reader_holds(uuid, text, text) from public, anon, authenticated;
revoke all on function public.boks_reader_wardrobe_json(uuid) from public, anon, authenticated;
grant execute on function public.boks_reader_holds(uuid, text, text) to service_role;
grant execute on function public.boks_reader_wardrobe_json(uuid) to service_role;
