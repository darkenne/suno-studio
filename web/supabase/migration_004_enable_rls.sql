-- Migration: Block direct table access with the public (anon) key
-- Run this in the Supabase SQL Editor
--
-- The browser only uses Supabase for auth. All table access goes through the
-- API routes with the service role key, which bypasses RLS, so no policies are needed.

ALTER TABLE public.studio_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_usage     ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.studio_snapshots, public.user_settings, public.credit_usage
  FROM anon, authenticated;
