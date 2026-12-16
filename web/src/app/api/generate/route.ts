import { NextRequest, NextResponse } from 'next/server';
import { getAuthUserAndApiKey } from '@/lib/server/getUserApiKey';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';

const SUNO_BASE = 'https://api.sunoapi.org';
/** Tracks all guests together can create per day with the shared key. */
const GUEST_DAILY_TRACKS = 20;
/** Suno always creates two tracks per request. */
const TRACKS_PER_REQUEST = 2;

async function releaseGuestTracks() {
  const { error } = await getSupabaseAdmin().rpc('release_guest_tracks', { p_tracks: TRACKS_PER_REQUEST });
  if (error) console.error('[generate] guest release failed:', error.message);
}

export async function POST(req: NextRequest) {
  const auth = await getAuthUserAndApiKey(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { apiKey } = auth;

  if (!apiKey) {
    return NextResponse.json({ error: 'SUNO_API_KEY not configured' }, { status: 503 });
  }

  const body = await req.json();

  // Guests with their own Suno key spend their own credits
  const isLimited = auth.isGuest && !auth.hasOwnKey;
  if (isLimited) {
    const { data: reserved, error } = await getSupabaseAdmin().rpc('reserve_guest_tracks', {
      p_tracks: TRACKS_PER_REQUEST,
      p_limit: GUEST_DAILY_TRACKS,
    });
    if (error) {
      console.error('[generate] guest limit check failed:', error.message);
      return NextResponse.json({ error: 'GUEST_LIMIT_UNAVAILABLE', msg: 'Guest mode is unavailable right now' }, { status: 503 });
    }
    if (!reserved) {
      return NextResponse.json({
        error: 'GUEST_DAILY_LIMIT',
        msg: `Guests have used today's ${GUEST_DAILY_TRACKS} tracks. Try again tomorrow or sign in with Google.`,
      }, { status: 429 });
    }
  }

  try {
    const res = await fetch(`${SUNO_BASE}/api/v1/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (isLimited && (!res.ok || data?.code !== 200)) await releaseGuestTracks();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    if (isLimited) await releaseGuestTracks();
    throw err;
  }
}
