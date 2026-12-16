import { NextRequest, NextResponse } from 'next/server';
import { getAuthUserAndApiKey } from '@/lib/server/getUserApiKey';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';

export const maxDuration = 60;

const SUNO_BASE = 'https://api.sunoapi.org';
const BUCKET = 'media';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const IMAGE_EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// The live API returns camelCase; its docs describe snake_case
type SunoItem = {
  id?: string;
  audioUrl?: string;
  audio_url?: string;
  imageUrl?: string;
  image_url?: string;
};

async function download(url: string): Promise<{ type: string; body: ArrayBuffer }> {
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`Source returned HTTP ${res.status}`);
  const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const body = await res.arrayBuffer();
  if (body.byteLength === 0) throw new Error('Source file is empty');
  return { type, body };
}

/* POST — copy a generated track's audio and cover into Supabase Storage */
export async function POST(req: NextRequest) {
  const auth = await getAuthUserAndApiKey(req);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!auth.apiKey) return NextResponse.json({ error: 'SUNO_API_KEY not configured' }, { status: 503 });

  let body: { taskId?: unknown; sunoId?: unknown };
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }
  const { taskId, sunoId } = body;
  if (typeof taskId !== 'string' || !taskId || typeof sunoId !== 'string' || !UUID.test(sunoId)) {
    return NextResponse.json({ error: 'taskId and sunoId are required' }, { status: 400 });
  }

  const storage = getSupabaseAdmin().storage.from(BUCKET);
  const save = async (name: string, file: ArrayBuffer, contentType: string) => {
    const path = `${auth.userId}/${name}`;
    const { error } = await storage.upload(path, file, { contentType, upsert: true, cacheControl: '31536000' });
    if (error) throw new Error(error.message);
    return storage.getPublicUrl(path).data.publicUrl;
  };

  try {
    // Source URLs come from Suno, never from the client
    const infoRes = await fetch(
      `${SUNO_BASE}/api/v1/generate/record-info?taskId=${encodeURIComponent(taskId)}`,
      { headers: { Authorization: `Bearer ${auth.apiKey}` }, cache: 'no-store', signal: AbortSignal.timeout(15_000) },
    );
    const info = await infoRes.json();
    const items: SunoItem[] = info?.data?.response?.sunoData ?? [];
    const item = items.find(i => i.id === sunoId);
    const sourceAudio = item?.audioUrl || item?.audio_url;
    if (!sourceAudio) return NextResponse.json({ error: 'Audio not found' }, { status: 404 });

    const audio = await download(sourceAudio);
    if (/^text\/|json|html|xml/.test(audio.type)) throw new Error(`Unexpected audio type ${audio.type}`);
    const audioUrl = await save(`${sunoId}.mp3`, audio.body, 'audio/mpeg');

    // A missing cover must not block saving the audio
    let imageUrl: string | undefined;
    const sourceImage = item?.imageUrl || item?.image_url;
    if (sourceImage) {
      try {
        const image = await download(sourceImage);
        const ext = IMAGE_EXT[image.type];
        if (ext) imageUrl = await save(`${sunoId}.${ext}`, image.body, image.type);
      } catch (err) {
        console.error('[archive] cover failed:', err);
      }
    }

    return NextResponse.json({ code: 200, data: { audioUrl, imageUrl } });
  } catch (err) {
    console.error('[archive] failed:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Archive failed' }, { status: 502 });
  }
}
