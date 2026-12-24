import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const STAFF_SYNTHETIC_EMAIL_DOMAIN = 'staff.aiufest.local';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseUrl = (() => {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return rawUrl.replace(/\/+$/, '').replace(/\/rest\/v1.*$/i, '');
  }
})();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export function toSyntheticStaffEmail(userId: string): string {
  const clean = userId.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  return `${clean}@${STAFF_SYNTHETIC_EMAIL_DOMAIN}`;
}
