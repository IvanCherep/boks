-- Internal catalogue classification for the future Boks Kids feed.
-- A missing or stale classification must be reviewed before Kids eligibility.
create table public.boks_age_ratings (
  id uuid primary key default gen_random_uuid(),
  bok_id uuid unique references public.reels(id) on delete cascade,
  series_id uuid unique references public.series(id) on delete cascade,
  minimum_age smallint not null check (minimum_age in (0, 6, 12, 16, 18)),
  source_md5 text not null check (source_md5 ~ '^[0-9a-f]{32}$'),
  reason text not null check (length(trim(reason)) > 0),
  needs_review boolean not null,
  rubric_version text not null,
  classified_at timestamptz not null default now(),
  check (num_nonnulls(bok_id, series_id) = 1)
);

alter table public.boks_age_ratings enable row level security;
revoke all on table public.boks_age_ratings from public, anon, authenticated;
comment on table public.boks_age_ratings is
  'Internal age suitability estimates. Linked Series inherit the rating of their bok; standalone Series have their own row.';
comment on column public.boks_age_ratings.source_md5 is
  'MD5 of the exact bok text or standalone Series manifest bytes used for classification.';
