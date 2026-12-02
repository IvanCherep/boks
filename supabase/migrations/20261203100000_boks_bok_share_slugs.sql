-- Short addresses for share links (`/b/<slug>`), for boks the client knows by
-- id only: the Series registry carries ids, not slugs. The reader's «Пригласить
-- друзей» shares a Series by its pretty address (ADR 0018).
--
-- Published boks only, at most 60 ids a call; unknown or hidden ids are
-- simply absent from the answer. Public: a slug is on every share link anyway.
create or replace function public.get_bok_share_slugs(p_ids uuid[])
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(b.id::text, b.slug), '{}'::jsonb)
  from public.published_boks b
  where b.id = any ((coalesce(p_ids, '{}'::uuid[]))[1:60])
    and b.slug is not null;
$$;
revoke all on function public.get_bok_share_slugs(uuid[]) from public, anon, authenticated;
grant execute on function public.get_bok_share_slugs(uuid[]) to anon, authenticated;
