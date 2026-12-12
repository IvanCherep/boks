-- An author's printed books (2026-12-12): a "Books" button on the author's
-- page, a gallery of covers at /@<handle>/books, and a page per book at
-- /@<handle>/books/<slug> with a link to buy it from its seller.
--
-- Shaped for what may follow without building it now: books belong to the
-- author page (`author_spaces`), not to an account, so an editorial page can
-- have them too and a rename keeps them; where a book is sold is a list of
-- offers, each from a seller in one shared list, so a second shop, our own
-- sale or a promo code on an offer is a row, not a new column on the book.
--
-- Any author edits their own books in the cabinet; editors may edit any
-- page's. Nothing here is readable directly: the page reads through the
-- `get_boks_author_book*` functions (anon), the cabinet through
-- `get_my_author_books` and the `save_` / `delete_` / order functions, each
-- with its own checks (ADR 0011).

-- ------------------------------------------------------------------ sellers

create table if not exists public.book_sellers (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{1,30}$'),
  -- As a reader sees it: «Зебра Е».
  name text not null check (char_length(name) between 1 and 60),
  -- The button, whole, because Russian declines the name: «Купить в «Зебре Е»».
  buy_ru text not null check (char_length(buy_ru) between 1 and 60),
  buy_en text not null check (char_length(buy_en) between 1 and 60),
  -- A link to any of these hosts (or a subdomain) is an offer from this seller.
  hosts text[] not null default '{}',
  created_at timestamptz not null default now()
);

insert into public.book_sellers (id, name, buy_ru, buy_en, hosts) values
  ('zebrae', '«Зебра Е»', 'Купить в «Зебре Е»', 'Buy from Zebra E', array['zebrae.net', 'zebra-e.ru']),
  ('ozon', 'Ozon', 'Купить на Ozon', 'Buy on Ozon', array['ozon.ru']),
  ('wildberries', 'Wildberries', 'Купить на Wildberries', 'Buy on Wildberries', array['wildberries.ru', 'wb.ru']),
  ('litres', 'Литрес', 'Купить на Литрес', 'Buy on Litres', array['litres.ru']),
  ('labirint', '«Лабиринт»', 'Купить в «Лабиринте»', 'Buy from Labirint', array['labirint.ru']),
  ('chitai-gorod', '«Читай-город»', 'Купить в «Читай-городе»', 'Buy from Chitai-gorod', array['chitai-gorod.ru']),
  ('bookvoed', '«Буквоед»', 'Купить в «Буквоеде»', 'Buy from Bookvoed', array['bookvoed.ru']),
  ('ridero', 'Ridero', 'Купить на Ridero', 'Buy on Ridero', array['ridero.ru']),
  ('yandex-books', 'Яндекс Книги', 'Купить в Яндекс Книгах', 'Buy on Yandex Books', array['books.yandex.ru'])
on conflict (id) do nothing;

-- ------------------------------------------------------------------ books

create table if not exists public.author_books (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.author_spaces (id) on delete cascade,
  -- The address, /@<handle>/books/<slug>: chosen once, kept through a new title.
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,59}$'),
  title text not null check (char_length(btrim(title)) between 1 and 160 and title !~ '[[:cntrl:]]'),
  -- upcoming: announced, not on sale; the page says so and offers no purchase.
  availability text not null default 'available' check (availability in ('available', 'upcoming')),
  -- Paragraphs separated by an empty line, shown as plain text.
  description text check (description is null or char_length(description) <= 6000),
  -- One quotation about the book, its author and where it was said.
  quote text check (quote is null or char_length(quote) <= 1000),
  quote_credit text check (quote_credit is null or (char_length(quote_credit) <= 200 and quote_credit !~ '[[:cntrl:]]')),
  quote_url text check (quote_url is null or (char_length(quote_url) <= 900 and quote_url ~ '^https?://[^[:space:]<>"]{3,}$')),
  position integer not null default 0,
  -- The cover's version (`author_book_covers`), in its address; 0 = none yet.
  cover_version integer not null default 0,
  cover_width integer check (cover_width is null or cover_width between 100 and 4000),
  cover_height integer check (cover_height is null or cover_height between 100 and 6000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (space_id, slug)
);
create index if not exists author_books_space_idx on public.author_books (space_id, position, created_at desc);

create table if not exists public.author_book_covers (
  book_id uuid primary key references public.author_books (id) on delete cascade,
  -- WebP, or JPEG from a browser that writes no WebP.
  image bytea not null check (
    octet_length(image) between 1000 and 1500000
    and (substring(image from 1 for 3) = '\xffd8ff'::bytea
      or (substring(image from 1 for 4) = '\x52494646'::bytea and substring(image from 9 for 4) = '\x57454250'::bytea))
  ),
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- Where to buy it. Today one per book; the order is the page's.
create table if not exists public.author_book_offers (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.author_books (id) on delete cascade,
  -- Null: a shop not in the list; the button then says only «Купить».
  seller_id text references public.book_sellers (id) on delete set null,
  url text not null check (char_length(url) <= 1000 and url ~ '^https://[^[:space:]<>"]{3,}$'),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists author_book_offers_book_idx on public.author_book_offers (book_id, position);

-- Pieces from the book that are on boks, in the book's order.
create table if not exists public.author_book_works (
  book_id uuid not null references public.author_books (id) on delete cascade,
  bok_id uuid not null references public.reels (id) on delete cascade,
  position integer not null default 0,
  primary key (book_id, bok_id)
);
create index if not exists author_book_works_bok_idx on public.author_book_works (bok_id);

alter table public.book_sellers enable row level security;
alter table public.author_books enable row level security;
alter table public.author_book_covers enable row level security;
alter table public.author_book_offers enable row level security;
alter table public.author_book_works enable row level security;
revoke all on table public.book_sellers, public.author_books, public.author_book_covers,
  public.author_book_offers, public.author_book_works from public, anon, authenticated;

-- ------------------------------------------------------------------ helpers

-- The public page behind a handle: the account's own published page, else an
-- editorial page of that handle. The same rule as `get_boks_author_page`.
create or replace function public.boks_public_space_id(p_handle text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  with h as (select lower(btrim(ltrim(coalesce(p_handle, ''), '@'))) as v)
  select coalesce(
    (select s.id from h, public.user_profiles p
      join public.author_spaces s on s.owner_user_id = p.user_id and s.status = 'published'
      where lower(p.handle) = h.v and p.banned_at is null limit 1),
    (select s.id from h, public.author_spaces s
      where s.kind = 'editorial' and s.status = 'published' and lower(s.handle) = h.v limit 1)
  );
$$;
revoke all on function public.boks_public_space_id(text) from public, anon, authenticated;

-- The seller a link belongs to, by its host.
create or replace function public.boks_book_seller_for(p_url text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with h as (select lower(regexp_replace(substring(coalesce(p_url, '') from '^https?://([^/:?#]+)'), '^www\.', '')) as host)
  select s.id from h, public.book_sellers s, unnest(s.hosts) as allowed(host)
  where h.host = allowed.host or h.host like '%.' || allowed.host
  order by s.id limit 1;
$$;
revoke all on function public.boks_book_seller_for(text) from public, anon, authenticated;

-- The name the book pages print: the page's own, else the newest byline of its boks.
create or replace function public.boks_space_display_name(p_space public.author_spaces)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    nullif(btrim(p_space.name), ''),
    (select b.author_name from public.published_boks b
      where p_space.owner_user_id is not null and b.author_user_id = p_space.owner_user_id and btrim(coalesce(b.author_name, '')) <> ''
      order by b.created_at desc limit 1)
  );
$$;
revoke all on function public.boks_space_display_name(public.author_spaces) from public, anon, authenticated;

-- A book as the gallery shows it.
create or replace function public.boks_book_card(p_book public.author_books)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_book.id::text,
    'slug', p_book.slug,
    'title', p_book.title,
    'availability', p_book.availability,
    'cover', case when p_book.cover_version > 0 then jsonb_build_object(
      'version', p_book.cover_version, 'width', p_book.cover_width, 'height', p_book.cover_height) end
  );
$$;
revoke all on function public.boks_book_card(public.author_books) from public, anon, authenticated;

-- A book whole: its text, quotation, offers and the published boks from it.
-- Only boks that are published on this page are listed, so a piece taken
-- down disappears from every book that names it.
create or replace function public.boks_book_full(p_book public.author_books)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.boks_book_card(p_book) || jsonb_build_object(
    'description', p_book.description,
    'quote', p_book.quote,
    'quoteCredit', p_book.quote_credit,
    'quoteUrl', p_book.quote_url,
    'offers', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', o.id::text, 'url', o.url, 'sellerId', o.seller_id,
          'sellerName', s.name, 'buyRu', s.buy_ru, 'buyEn', s.buy_en
        ) order by o.position, o.created_at)
      from public.author_book_offers o
      left join public.book_sellers s on s.id = o.seller_id
      where o.book_id = p_book.id
    ), '[]'::jsonb),
    'works', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', b.id::text, 'title', b.title, 'slug', b.slug, 'coverVersion', b.cover_version,
          -- A Series of it, for its cover: the registry's, else one attached on the page.
          'series', coalesce(
            (select jsonb_build_object('storage', r.storage, 'key', r.storage_key)
              from public.series r where r.bok_id = b.id and r.state in ('published', 'link') limit 1),
            (select jsonb_build_object('storage', 'link-only', 'key', w2.series_piece)
              from public.author_space_works w2
              where w2.space_id = p_book.space_id and w2.bok_id = b.id and w2.series_piece is not null and w2.series_published
              limit 1)
          )
        ) order by w.position, b.title)
      from public.author_book_works w
      join public.author_spaces sp on sp.id = p_book.space_id
      join public.published_boks b on b.id = w.bok_id
      where w.book_id = p_book.id
        and exists (select 1 from public.boks_space_public_boks(sp) x where x.bok_id = b.id)
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.boks_book_full(public.author_books) from public, anon, authenticated;

-- ------------------------------------------------------------------ readers

-- The gallery: the page's books in its order, at most 60.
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
    'books', coalesce((
      select jsonb_agg(public.boks_book_card(x) order by x.position, x.created_at desc)
      from (select * from public.author_books b where b.space_id = v_space.id
            order by b.position, b.created_at desc limit 60) x
    ), '[]'::jsonb)
  );
end;
$$;

-- One book. The page's other books come along as cards, for the way back.
create or replace function public.get_boks_author_book(p_handle text, p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces;
  v_book public.author_books;
begin
  select * into v_space from public.author_spaces where id = public.boks_public_space_id(p_handle);
  if v_space.id is null then
    return null;
  end if;
  select * into v_book from public.author_books
  where space_id = v_space.id and slug = lower(btrim(coalesce(p_slug, '')));
  if v_book.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'handle', public.boks_space_handle(v_space),
    'name', public.boks_space_display_name(v_space),
    'photoVersion', case when v_space.photo is null then null else v_space.photo_version end,
    'book', public.boks_book_full(v_book)
  );
end;
$$;

-- A cover's bytes for `/books/<id>/cover`. A book's id is not guessable and a
-- cover is meant to be seen; a merged page's books are not served.
create or replace function public.get_boks_book_cover(p_book_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('version', c.version, 'bytes', encode(c.image, 'base64'))
  from public.author_book_covers c
  join public.author_books b on b.id = c.book_id
  join public.author_spaces s on s.id = b.space_id and s.status <> 'merged'
  where c.book_id = p_book_id;
$$;

-- The author page tells the reader how many books it has: the "Books" button
-- shows only when there is at least one. Same answer as before, plus `books`.
create or replace function public.get_boks_author_page(p_handle text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select jsonb_build_object(
        'name', s.name,
        'photoVersion', case when s.photo is null then null else s.photo_version end,
        'stagePhoto', s.stage_photo,
        'shareCard', s.share_card,
        'shareVideo', s.share_video,
        'books', (select count(*)::integer from public.author_books k where k.space_id = s.id)
      )
      from public.user_profiles p
      join public.author_spaces s on s.owner_user_id = p.user_id and s.status = 'published'
      where lower(p.handle) = lower(btrim(ltrim(coalesce(p_handle, ''), '@')))
        and p.banned_at is null
    ),
    (
      select jsonb_build_object(
        'name', s.name,
        'photoVersion', case when s.photo is null then null else s.photo_version end,
        'stagePhoto', s.stage_photo,
        'kind', 'editorial',
        'shareCard', s.share_card,
        'shareVideo', s.share_video,
        'books', (select count(*)::integer from public.author_books k where k.space_id = s.id)
      )
      from public.author_spaces s
      where s.kind = 'editorial' and s.status = 'published'
        and lower(s.handle) = lower(btrim(ltrim(coalesce(p_handle, ''), '@')))
    )
  );
$$;

-- ------------------------------------------------------------------ the cabinet

-- The page whose books the caller edits: the given one (its owner or an
-- editor), else their own. With p_create, an author with published boks and
-- no page yet gets one, public at once, as ordering the page does
-- (`save_author_space_order`).
create or replace function public.boks_books_space(p_space_id uuid, p_create boolean)
returns public.author_spaces
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_space public.author_spaces;
begin
  if v_uid is null or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  if public.is_boks_user_blocked(v_uid) then
    raise exception 'This boks account is suspended.' using errcode = '42501';
  end if;
  if p_space_id is not null then
    select * into v_space from public.author_spaces where id = p_space_id and status <> 'merged';
    if v_space.id is null or public.boks_space_access(v_space.id) is null then
      raise exception 'This page is not available.' using errcode = '42501';
    end if;
    return v_space;
  end if;
  select * into v_space from public.author_spaces where owner_user_id = v_uid and status <> 'merged';
  if v_space.id is null and p_create then
    if not exists (select 1 from public.published_boks b where b.author_user_id = v_uid) then
      raise exception 'Books are added to an author page: publish a bok first.' using errcode = '42501';
    end if;
    perform 1 from public.user_profiles where user_id = v_uid for update;
    select * into v_space from public.author_spaces where owner_user_id = v_uid and status <> 'merged';
    if v_space.id is null then
      insert into public.author_spaces (kind, status, owner_user_id, created_by, published_at)
      values ('author', 'published', v_uid, v_uid, now())
      returning * into v_space;
    end if;
  end if;
  return v_space;
end;
$$;
revoke all on function public.boks_books_space(uuid, boolean) from public, anon, authenticated;

create or replace function public.get_my_author_books(p_space_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_space public.author_spaces := public.boks_books_space(p_space_id, false);
begin
  return jsonb_build_object(
    'spaceId', v_space.id::text,
    'status', v_space.status,
    'handle', case when v_space.id is null then (select p.handle from public.user_profiles p where p.user_id = v_uid)
                   else public.boks_space_handle(v_space) end,
    -- Without a page an author may still start one, if they have published boks.
    'canAdd', v_space.id is not null or exists (select 1 from public.published_boks b where b.author_user_id = v_uid),
    'books', case when v_space.id is null then '[]'::jsonb else coalesce((
      select jsonb_agg(public.boks_book_full(b) || jsonb_build_object(
          -- Every work named, published or not, for the editor.
          'workIds', coalesce((select jsonb_agg(w.bok_id::text order by w.position) from public.author_book_works w where w.book_id = b.id), '[]'::jsonb)
        ) order by b.position, b.created_at desc)
      from public.author_books b where b.space_id = v_space.id
    ), '[]'::jsonb) end,
    -- The page's published boks, to say which are in a book.
    'boks', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id::text, 'title', x.title) order by x.created_at desc)
      from (
        select b.id, b.title, b.created_at from public.published_boks b
        where (v_space.id is not null and exists (select 1 from public.boks_space_public_boks(v_space) p where p.bok_id = b.id))
           or (v_space.id is null and b.author_user_id = v_uid)
        order by b.created_at desc limit 400
      ) x
    ), '[]'::jsonb),
    'sellers', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'buyRu', s.buy_ru, 'buyEn', s.buy_en, 'hosts', to_jsonb(s.hosts)) order by s.id)
      from public.book_sellers s
    ), '[]'::jsonb)
  );
end;
$$;

-- Adds or changes a book. p_book: {id?, slug?, title, availability,
-- description, quote, quoteCredit, quoteUrl, offers: [{url}], works: [bok id]};
-- p_cover: {image: base64, width, height}, required for a new book, else kept.
create or replace function public.save_my_author_book(p_space_id uuid, p_book jsonb, p_cover jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_space public.author_spaces := public.boks_books_space(p_space_id, true);
  v_book public.author_books;
  v_id uuid;
  v_title text := btrim(coalesce(p_book ->> 'title', ''));
  v_availability text := coalesce(nullif(p_book ->> 'availability', ''), 'available');
  v_description text := nullif(btrim(regexp_replace(coalesce(p_book ->> 'description', ''), E'\r\n?', E'\n', 'g')), '');
  v_quote text := nullif(btrim(coalesce(p_book ->> 'quote', '')), '');
  v_credit text := nullif(btrim(coalesce(p_book ->> 'quoteCredit', '')), '');
  v_quote_url text := nullif(btrim(coalesce(p_book ->> 'quoteUrl', '')), '');
  v_slug text;
  v_base text;
  v_n integer := 1;
  v_image bytea;
  v_width integer;
  v_height integer;
  v_url text;
  v_index integer := 0;
  v_work text;
begin
  if v_space.id is null then
    raise exception 'This page is not available.' using errcode = '42501';
  end if;
  begin
    v_id := nullif(p_book ->> 'id', '')::uuid;
  exception when others then
    raise exception 'Unknown book.' using errcode = '22023';
  end;
  if v_title = '' then
    raise exception 'A book needs its title.' using errcode = '22023';
  end if;
  if char_length(v_title) > 160 then
    raise exception 'The title is longer than 160 characters.' using errcode = '22023';
  end if;
  if v_availability not in ('available', 'upcoming') then
    raise exception 'Unknown availability.' using errcode = '22023';
  end if;
  if v_description is not null and char_length(v_description) > 6000 then
    raise exception 'The description is longer than 6000 characters.' using errcode = '22023';
  end if;
  if v_quote is not null and char_length(v_quote) > 1000 then
    raise exception 'The quotation is longer than 1000 characters.' using errcode = '22023';
  end if;
  if v_quote_url is not null and (char_length(v_quote_url) > 900 or v_quote_url !~ '^https?://[^[:space:]<>"]{3,}$') then
    raise exception 'The quotation''s link is not a web address.' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_book -> 'offers', '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_book -> 'offers', '[]'::jsonb)) > 5 then
    raise exception 'At most five shops for a book.' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_book -> 'works', '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_book -> 'works', '[]'::jsonb)) > 80 then
    raise exception 'At most 80 boks in a book.' using errcode = '22023';
  end if;

  if p_cover is not null then
    begin
      v_image := decode(p_cover ->> 'image', 'base64');
      v_width := (p_cover ->> 'width')::integer;
      v_height := (p_cover ->> 'height')::integer;
    exception when others then
      raise exception 'The cover could not be read.' using errcode = '22023';
    end;
    if v_image is null or octet_length(v_image) not between 1000 and 1500000 then
      raise exception 'The cover must be between 1 KB and 1.5 MB.' using errcode = '22023';
    end if;
    if v_width is null or v_height is null or v_width not between 100 and 4000 or v_height not between 100 and 6000 then
      raise exception 'The cover''s size is not that of a book.' using errcode = '22023';
    end if;
  end if;

  perform 1 from public.author_spaces where id = v_space.id for update;

  if v_id is not null then
    select * into v_book from public.author_books where id = v_id and space_id = v_space.id for update;
    if v_book.id is null then
      raise exception 'This book is not on this page.' using errcode = '42501';
    end if;
  else
    if (select count(*) from public.author_books where space_id = v_space.id) >= 60 then
      raise exception 'A page holds at most 60 books.' using errcode = '22023';
    end if;
    if p_cover is null then
      raise exception 'A book needs its cover.' using errcode = '22023';
    end if;
    v_base := left(trim(both '-' from regexp_replace(lower(coalesce(nullif(p_book ->> 'slug', ''), 'book')), '[^a-z0-9]+', '-', 'g')), 50);
    if v_base = '' then
      v_base := 'book';
    end if;
    v_slug := v_base;
    while exists (select 1 from public.author_books where space_id = v_space.id and slug = v_slug) loop
      v_n := v_n + 1;
      v_slug := v_base || '-' || v_n;
    end loop;
    insert into public.author_books (space_id, slug, title, position, created_by)
    values (v_space.id, v_slug, v_title,
      coalesce((select min(position) from public.author_books where space_id = v_space.id), 1) - 1, v_uid)
    returning * into v_book;
  end if;

  update public.author_books set
    title = v_title,
    availability = v_availability,
    description = v_description,
    quote = v_quote,
    quote_credit = case when v_quote is null then null else v_credit end,
    quote_url = case when v_quote is null then null else v_quote_url end,
    updated_at = now()
  where id = v_book.id;

  if p_cover is not null then
    insert into public.author_book_covers (book_id, image, version, updated_at)
    values (v_book.id, v_image, v_book.cover_version + 1, now())
    on conflict (book_id) do update set image = excluded.image, version = excluded.version, updated_at = now();
    update public.author_books
    set cover_version = v_book.cover_version + 1, cover_width = v_width, cover_height = v_height
    where id = v_book.id;
  end if;

  delete from public.author_book_offers where book_id = v_book.id;
  for v_url in select btrim(e ->> 'url') from jsonb_array_elements(coalesce(p_book -> 'offers', '[]'::jsonb)) e loop
    continue when coalesce(v_url, '') = '';
    if char_length(v_url) > 1000 or v_url !~ '^https://[^[:space:]<>"]{3,}$' then
      raise exception 'A shop link must be a secure web address (https://).' using errcode = '22023';
    end if;
    v_index := v_index + 1;
    insert into public.author_book_offers (book_id, seller_id, url, position)
    values (v_book.id, public.boks_book_seller_for(v_url), v_url, v_index);
  end loop;

  delete from public.author_book_works where book_id = v_book.id;
  v_index := 0;
  for v_work in select jsonb_array_elements_text(coalesce(p_book -> 'works', '[]'::jsonb)) loop
    v_index := v_index + 1;
    begin
      v_id := v_work::uuid;
    exception when others then
      raise exception 'Unknown bok in the book.' using errcode = '22023';
    end;
    if not exists (select 1 from public.boks_space_public_boks(v_space) x where x.bok_id = v_id) then
      raise exception 'Only boks published on this page can be listed in its book.' using errcode = '22023';
    end if;
    insert into public.author_book_works (book_id, bok_id, position) values (v_book.id, v_id, v_index)
    on conflict (book_id, bok_id) do nothing;
  end loop;

  select * into v_book from public.author_books where id = v_book.id;
  return jsonb_build_object('spaceId', v_space.id::text, 'book', public.boks_book_full(v_book));
end;
$$;

create or replace function public.delete_my_author_book(p_book_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_book public.author_books;
begin
  select * into v_book from public.author_books where id = p_book_id;
  if v_book.id is null then
    raise exception 'Unknown book.' using errcode = '22023';
  end if;
  perform public.boks_books_space(v_book.space_id, false);
  delete from public.author_books where id = v_book.id;
  return jsonb_build_object('deleted', v_book.id::text,
    'books', (select count(*)::integer from public.author_books where space_id = v_book.space_id));
end;
$$;

-- The gallery's order, as the author set it: every book of the page, once.
create or replace function public.save_my_author_books_order(p_space_id uuid, p_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_space public.author_spaces := public.boks_books_space(p_space_id, false);
  v_index integer := 0;
  v_id uuid;
begin
  if v_space.id is null then
    raise exception 'This page is not available.' using errcode = '42501';
  end if;
  if coalesce(array_length(p_ids, 1), 0) <> (select count(*) from public.author_books where space_id = v_space.id)
     or (select count(distinct x) from unnest(p_ids) x) <> coalesce(array_length(p_ids, 1), 0) then
    raise exception 'The list of books changed in another tab. Reload to see it.' using errcode = '40001';
  end if;
  foreach v_id in array p_ids loop
    v_index := v_index + 1;
    update public.author_books set position = v_index, updated_at = now() where id = v_id and space_id = v_space.id;
    if not found then
      raise exception 'The list of books changed in another tab. Reload to see it.' using errcode = '40001';
    end if;
  end loop;
  return jsonb_build_object('spaceId', v_space.id::text);
end;
$$;

revoke all on function public.get_boks_author_books(text) from public, anon, authenticated;
grant execute on function public.get_boks_author_books(text) to anon, authenticated;
revoke all on function public.get_boks_author_book(text, text) from public, anon, authenticated;
grant execute on function public.get_boks_author_book(text, text) to anon, authenticated;
revoke all on function public.get_boks_book_cover(uuid) from public, anon, authenticated;
grant execute on function public.get_boks_book_cover(uuid) to anon, authenticated;
revoke all on function public.get_boks_author_page(text) from public, anon, authenticated;
grant execute on function public.get_boks_author_page(text) to anon, authenticated;
revoke all on function public.get_my_author_books(uuid) from public, anon, authenticated;
grant execute on function public.get_my_author_books(uuid) to authenticated;
revoke all on function public.save_my_author_book(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_my_author_book(uuid, jsonb, jsonb) to authenticated;
revoke all on function public.delete_my_author_book(uuid) from public, anon, authenticated;
grant execute on function public.delete_my_author_book(uuid) to authenticated;
revoke all on function public.save_my_author_books_order(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.save_my_author_books_order(uuid, uuid[]) to authenticated;
