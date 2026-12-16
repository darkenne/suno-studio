import { createClient } from './client';

/** Authorization header with the current access token (refreshed by Supabase when expired). */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data } = await createClient().auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}
