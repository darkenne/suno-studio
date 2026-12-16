-- Migration: Allow fractional credits (Suno balances can be e.g. 729.5)
-- Run this in the Supabase SQL Editor

ALTER TABLE public.user_settings
  ALTER COLUMN credits_purchased TYPE numeric(12, 2);

ALTER TABLE public.credit_usage
  ALTER COLUMN credits_used    TYPE numeric(12, 2),
  ALTER COLUMN remaining_after TYPE numeric(12, 2);
