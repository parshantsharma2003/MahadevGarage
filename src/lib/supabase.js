import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.PUBLIC_SUPABASE_URL || '').trim();
const supabasePublishableKey = (
  import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.PUBLIC_SUPABASE_ANON_KEY ||
  ''
).trim();

const configuredSiteUrl = (import.meta.env.PUBLIC_SITE_URL || '').trim().replace(/\/$/, '');

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabasePublishableKey &&
    /^https:\/\//.test(supabaseUrl) &&
    supabasePublishableKey.length > 15
);

/**
 * Snapshot Supabase auth callback parameters synchronously BEFORE createClient()
 * parses/clears the URL hash when detectSessionInUrl is enabled.
 * Kept strictly in memory (never written to localStorage or logged).
 */
function captureInitialAuthParams() {
  if (typeof window === 'undefined') {
    return {
      search: '',
      hash: '',
      type: '',
      code: '',
      tokenHash: '',
      hasAccessToken: false,
      error: '',
      errorCode: '',
      errorDescription: '',
    };
  }

  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const pick = (key) => searchParams.get(key) || hashParams.get(key) || '';

  return {
    search: window.location.search,
    hash: window.location.hash,
    type: pick('type').toLowerCase(),
    code: searchParams.get('code') || '',
    tokenHash: pick('token_hash'),
    hasAccessToken: hashParams.has('access_token'),
    error: pick('error'),
    errorCode: pick('error_code'),
    errorDescription: pick('error_description'),
  };
}

export const initialAuthParams = captureInitialAuthParams();

export function hasAuthCallbackParams(params = initialAuthParams) {
  return Boolean(
    params.hasAccessToken ||
      params.code ||
      params.tokenHash ||
      params.type === 'invite' ||
      params.type === 'recovery' ||
      params.type === 'signup' ||
      params.type === 'email' ||
      params.error ||
      params.errorCode
  );
}

/**
 * Return the active application origin (e.g. http://localhost:4321 in Astro dev,
 * or https://mahadevgarage.vercel.app in production) — never hardcoded localhost:3000.
 */
export function getAppOrigin() {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '');
  }
  return configuredSiteUrl;
}

export function getAuthRedirectUrl(path = '/admin/callback') {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getAppOrigin()}${normalizedPath}`;
}

/**
 * Shared public Supabase client using ONLY the publishable (anonymous) key.
 * All privileged operations are strictly protected by PostgreSQL Row Level Security.
 * Never place a service_role key or database password in frontend code.
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'mahadev-garage-admin-auth',
      },
    })
  : null;

/**
 * Extract the object path inside a Supabase Storage public URL for cleanup on delete.
 */
export function extractStoragePath(publicUrl, bucket) {
  if (!publicUrl || !bucket) return '';
  try {
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = publicUrl.indexOf(marker);
    if (idx === -1) return '';
    return decodeURIComponent(publicUrl.slice(idx + marker.length).split('?')[0]);
  } catch {
    return '';
  }
}

/**
 * Verify whether the currently authenticated user has role = 'admin' in public.profiles.
 * Uses the live browser Supabase client and enforces existing RLS policies.
 */
export async function verifyAdminProfile(userId) {
  if (!supabase || !userId) {
    return { isAdmin: false, error: 'Not authenticated.' };
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    return {
      isAdmin: false,
      error: `Could not verify admin role in public.profiles: ${error.message}`,
    };
  }

  if (!profile || profile.role !== 'admin') {
    return {
      isAdmin: false,
      error: 'This account does not have administrator privileges in public.profiles.',
    };
  }

  return { isAdmin: true, profile, error: null };
}
