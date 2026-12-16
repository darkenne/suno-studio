-- Migration: Storage bucket for archived audio and covers
-- Run this in the Supabase SQL Editor
--
-- Files are readable by anyone who has the exact URL (paths use random UUIDs).
-- No storage policies are added, so only the service role can upload, list or delete.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('media', 'media', true, 52428800, ARRAY['audio/mpeg', 'image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;
