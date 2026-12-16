create table if not exists public.studio_snapshots (
  workspace_id text primary key,
  user_id text,
  tracks jsonb not null default '[]'::jsonb,
  playlists jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create unique index if not exists studio_snapshots_user_id_idx
  on public.studio_snapshots(user_id)
  where user_id is not null;

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists studio_snapshots_set_updated_at on public.studio_snapshots;
create trigger studio_snapshots_set_updated_at
before update on public.studio_snapshots
for each row
execute function public.set_updated_at();

-- Per-user settings (API key, credits)
create table if not exists public.user_settings (
  user_id           text primary key,
  suno_api_key      text,
  credits_purchased numeric(12, 2) not null default 0,
  updated_at        timestamptz not null default now()
);

drop trigger if exists user_settings_set_updated_at on public.user_settings;
create trigger user_settings_set_updated_at
before update on public.user_settings
for each row
execute function public.set_updated_at();

-- Per-user credit usage log
create table if not exists public.credit_usage (
  id              bigserial primary key,
  user_id         text not null,
  credits_used    numeric(12, 2) not null,
  remaining_after numeric(12, 2) not null,
  created_at      timestamptz not null default now()
);

create index if not exists credit_usage_user_created_idx
  on public.credit_usage(user_id, created_at desc);

-- Block direct access with the public (anon) key; API routes use the service role
alter table public.studio_snapshots enable row level security;
alter table public.user_settings    enable row level security;
alter table public.credit_usage     enable row level security;

revoke all on public.studio_snapshots, public.user_settings, public.credit_usage
  from anon, authenticated;

-- Daily track limit shared by all guests (anonymous users)
CREATE TABLE IF NOT EXISTS public.guest_usage (
  day    date PRIMARY KEY,
  tracks integer NOT NULL DEFAULT 0
);

ALTER TABLE public.guest_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_usage FROM anon, authenticated;

-- Adds p_tracks to today's total (Korea time) unless that would exceed p_limit.
-- A single statement, so concurrent requests cannot exceed the limit.
CREATE OR REPLACE FUNCTION public.reserve_guest_tracks(p_tracks integer, p_limit integer)
RETURNS boolean AS $$
  WITH reserved AS (
    INSERT INTO public.guest_usage AS g (day, tracks)
    SELECT (now() AT TIME ZONE 'Asia/Seoul')::date, p_tracks
    WHERE p_tracks <= p_limit
    ON CONFLICT (day) DO UPDATE SET tracks = g.tracks + excluded.tracks
      WHERE g.tracks + excluded.tracks <= p_limit
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM reserved);
$$ LANGUAGE sql SET search_path = '';

-- Gives tracks back when Suno rejects the request
CREATE OR REPLACE FUNCTION public.release_guest_tracks(p_tracks integer)
RETURNS void AS $$
  UPDATE public.guest_usage SET tracks = greatest(tracks - p_tracks, 0)
  WHERE day = (now() AT TIME ZONE 'Asia/Seoul')::date;
$$ LANGUAGE sql SET search_path = '';

REVOKE ALL ON FUNCTION public.reserve_guest_tracks(integer, integer), public.release_guest_tracks(integer)
  FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_guest_tracks(integer, integer), public.release_guest_tracks(integer)
  TO service_role;
