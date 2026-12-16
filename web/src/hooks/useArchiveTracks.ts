'use client';
import { useEffect, useRef, useState } from 'react';
import { getAuthHeaders } from '@/lib/supabase/authHeaders';
import type { Track } from '@/types';

type ArchivedUrls = { audioUrl: string; imageUrl?: string };

const ARCHIVE_PREFIX = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/`;
// Suno deletes generated files after 14 days
const SOURCE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const ATTEMPTS = 3;
const RETRY_DELAY_MS = 5000;

function needsArchive(t: Track): boolean {
  return !!t.taskId && !!t.audioUrl
    && !t.audioUrl.startsWith(ARCHIVE_PREFIX)
    && Date.now() - new Date(t.createdAt).getTime() < SOURCE_TTL_MS;
}

async function archiveTrack(t: Track): Promise<ArchivedUrls> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch('/api/storage/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) },
        body: JSON.stringify({ taskId: t.taskId, sunoId: t.sunoId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      return json.data;
    } catch (err) {
      if (attempt >= ATTEMPTS) throw err;
      await new Promise(r => setTimeout(r, RETRY_DELAY_MS));
    }
  }
}

/**
 * Copies tracks that still point at Suno's temporary files into our storage, one at a time.
 * Tracks that fail are tried again on the next visit while the source still exists.
 */
export function useArchiveTracks(
  tracks: Track[],
  enabled: boolean,
  onArchived: (id: string, urls: ArchivedUrls) => void,
  onFailed: (track: Track) => void,
) {
  const triedRef = useRef(new Set<string>());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!enabled || busy) return;
    const next = tracks.find(t => !triedRef.current.has(t.id) && needsArchive(t));
    if (!next) return;
    triedRef.current.add(next.id);
    setBusy(true);
    archiveTrack(next)
      .then(urls => onArchived(next.id, urls))
      .catch(err => {
        console.error('[archive]', next.id, err);
        onFailed(next);
      })
      .finally(() => setBusy(false));
  }, [tracks, enabled, busy, onArchived, onFailed]);
}
