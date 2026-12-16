import type { AdvancedFormValues, Track } from '@/types';

/** Suno returns "[Instrumental]" instead of lyrics when a take has no vocals. */
export function isInstrumentalPrompt(prompt: string | undefined): boolean {
  return /^\[instrumental\]$/i.test((prompt ?? '').trim());
}

/** True when the take has no vocals, even if vocals were requested. */
export function isInstrumentalTrack(track: Pick<Track, 'instrumental' | 'prompt'>): boolean {
  return track.instrumental || isInstrumentalPrompt(track.prompt);
}

/** Lyrics text from the create form (custom / advanced mode only). */
export function submittedLyricsFromForm(
  values: AdvancedFormValues,
  promptIndex: number,
): string | undefined {
  if (values.vocalType === 'instrumental' || values.origin === 'simple') return undefined;
  const isMulti = values.promptMode === 'multi';
  const p = isMulti ? values.prompts[promptIndex % values.prompts.length] : null;
  const text = (isMulti ? p?.lyrics : values.lyrics) ?? '';
  const t = text.trim();
  return t || undefined;
}
