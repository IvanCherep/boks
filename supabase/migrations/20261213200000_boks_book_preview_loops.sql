-- Printed books get the curtain loop in their link previews, as boks do
-- (2026-12-13). The loop job (`deploy/curtain/curtain.mjs`) asks this for
-- every book on a public author page: its id and its address, the newest
-- change first, so a book added a minute ago gets its loop in the next run.
-- Nothing here that the book pages themselves do not show.
create or replace function public.get_boks_preview_books()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id::text, 'handle', x.handle, 'slug', x.slug) order by x.updated_at desc, x.id), '[]'::jsonb)
  from (
    select b.id, b.slug, b.updated_at, p.handle
    from (select s.id, public.boks_space_handle(s) as handle from public.author_spaces s where s.status = 'published') p
    join public.author_books b on b.space_id = p.id
    where p.handle is not null and public.boks_public_space_id(p.handle) = p.id
    order by b.updated_at desc, b.id
    limit 2000
  ) x;
$$;
revoke all on function public.get_boks_preview_books() from public, anon, authenticated;
grant execute on function public.get_boks_preview_books() to anon, authenticated;
