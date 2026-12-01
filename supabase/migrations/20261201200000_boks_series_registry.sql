-- One registry of every Series (docs/series-registry.md), step 1.
--
-- Until now a Series was known in three places: `components/boks/poetry/poems.ts`
-- and `series-catalogue.ts` in code (classics, Прохоров, Мальо-Субботина),
-- `author_space_works.series_piece` in the database (authors who publish from
-- their page), and nowhere at all for a link-only folder on the server. This
-- table names each of them once. In this step nothing reads it to draw the
-- shelf or to open a piece: it is filled from those three places and checked
-- against them (`scripts/series-registry/`), so the site is exactly as before.
create table if not exists public.series (
  id uuid primary key default gen_random_uuid(),
  -- The bok this Series is read as, once there is one. A link-only demo has none.
  bok_id uuid unique references public.reels (id) on delete set null,
  format text not null check (format in ('poem', 'cinema')),
  -- The manifest's format version. Every manifest written before this
  -- registry is version 1; the players keep reading every version ever written.
  format_version integer not null default 1 check (format_version >= 1),
  -- Where the package (manifest and media) lives: `public` is a folder of this
  -- repository's public/ (classics, `poetry/<slug>` or `cinema/<slug>`),
  -- `link-only` a folder of /opt/boks/link-only on the server.
  storage text not null check (storage in ('public', 'link-only')),
  storage_key text not null check (storage_key ~ '^[A-Za-z0-9_/-]{3,80}$'),
  -- draft: made, shown to nobody; link: opens only by its link; published: on
  -- the shelf and in the feed; hidden: taken off by the team, kept; withdrawn:
  -- taken off by the author or replaced by a newer Series (`replaced_by`).
  state text not null default 'draft'
    check (state in ('draft', 'link', 'published', 'hidden', 'withdrawn')),
  language text not null default 'ru' check (language ~ '^[a-z]{2,3}$'),
  title text not null check (char_length(title) between 1 and 300),
  author_name text not null check (char_length(author_name) between 1 and 200),
  author_space_id uuid references public.author_spaces (id) on delete set null,
  duration_seconds integer check (duration_seconds >= 0),
  scenes integer check (scenes >= 0),
  moments integer check (moments >= 0),
  premiered_on date,
  replaced_by uuid references public.series (id) on delete set null,
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (storage, storage_key)
);

create index if not exists series_state_idx on public.series (state);
create index if not exists series_space_idx on public.series (author_space_id);

-- Read and written only through functions (ADR 0011); none is public yet.
alter table public.series enable row level security;
revoke all on table public.series from public, anon, authenticated;
