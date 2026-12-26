-- An author's shelf of printed books (`/@<handle>/books`) may also preview
-- with a moving card: the designer's shelf loop (960x504 MP4), like the page's
-- own `share_video`. Set by the team; null: the shelf previews with its picture.
alter table public.author_spaces
  add column if not exists books_share_video text
  check (books_share_video is null or books_share_video ~ '^/l/[A-Za-z0-9_-]{22,64}/f/[a-z0-9][a-z0-9-]{0,80}-share\.mp4$');

comment on column public.author_spaces.books_share_video is
  'Moving link card for the author''s books shelf, /l/<token>/f/<name>-share.mp4; null: the picture only.';

-- The gallery: as before, plus the shelf's moving card.
create or replace function public.get_boks_author_books(p_handle text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces;
begin
  select * into v_space from public.author_spaces where id = public.boks_public_space_id(p_handle);
  if v_space.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'handle', public.boks_space_handle(v_space),
    'name', public.boks_space_display_name(v_space),
    'photoVersion', case when v_space.photo is null then null else v_space.photo_version end,
    'shareCard', v_space.share_card,
    'booksShareCard', v_space.books_share_card,
    'booksShareVideo', v_space.books_share_video,
    'books', coalesce((
      select jsonb_agg(public.boks_book_card(x) order by x.position, x.created_at desc)
      from (select * from public.author_books b where b.space_id = v_space.id
            order by b.position, b.created_at desc limit 60) x
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_boks_author_books(text) from public, anon, authenticated;
grant execute on function public.get_boks_author_books(text) to anon, authenticated;
