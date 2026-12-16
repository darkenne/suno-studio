-- Migration: Daily track limit shared by all guests (anonymous users)
-- Run this in the Supabase SQL Editor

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
