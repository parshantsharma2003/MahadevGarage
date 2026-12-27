import { DEFAULT_SERVICES, DEFAULT_SITE_SETTINGS } from '../data/business.js';
import { isSupabaseConfigured, supabase } from './supabase.js';

const DEFAULT_SERVICE_BY_SLUG = new Map(DEFAULT_SERVICES.map((item) => [item.slug, item]));

const LIVE_SERVICE_COLUMNS =
  'id, name, slug, description, price, price_label, features, image_url, seo_title, seo_description, published, created_at, updated_at';

const LIVE_GALLERY_COLUMNS =
  'id, title, description, image_url, category, sort_order, published, created_at';

const LIVE_SETTINGS_COLUMNS =
  'id, phone, whatsapp, address, maps_url, opening_hours, social_links, updated_at';

function normalizeOpeningHours(raw) {
  if (Array.isArray(raw)) {
    return raw.filter((row) => row && typeof row === 'object' && row.day);
  }
  if (raw && typeof raw === 'object') {
    const entries = Object.entries(raw);
    if (entries.length === 0) return [];
    return entries
      .map(([day, val]) => {
        if (typeof val === 'string') {
          if (/closed/i.test(val)) return { day, open: '', close: '', closed: true };
          const parts = val.split(/[-–]/).map((p) => p.trim());
          if (parts.length === 2) return { day, open: parts[0], close: parts[1], closed: false };
        }
        if (val && typeof val === 'object') {
          return {
            day,
            open: String(val.open || ''),
            close: String(val.close || ''),
            closed: Boolean(val.closed),
          };
        }
        return null;
      })
      .filter(Boolean);
  }
  return [];
}

function hydrateServiceRow(row) {
  const fallback = DEFAULT_SERVICE_BY_SLUG.get(row.slug);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category || fallback?.category || 'Workshop Service',
    description: row.description || fallback?.description || '',
    full_description: row.full_description || fallback?.full_description || row.description || '',
    price: row.price ?? null,
    price_label: row.price_label || fallback?.price_label || '',
    duration_label: row.duration_label || fallback?.duration_label || '',
    features: Array.isArray(row.features) ? row.features : [],
    process_steps: Array.isArray(row.process_steps)
      ? row.process_steps
      : fallback?.process_steps || [],
    important_notes: row.important_notes || fallback?.important_notes || '',
    image_key: row.image_key || fallback?.image_key || 'full-car-service',
    image_url: row.image_url || null,
    image_alt:
      row.image_alt ||
      fallback?.image_alt ||
      `${row.name} at Mahadev Mechanical Car Garage`,
    seo_title: row.seo_title || fallback?.seo_title || '',
    seo_description: row.seo_description || fallback?.seo_description || '',
    is_featured: row.is_featured ?? true,
    published: Boolean(row.published),
    sort_order: row.sort_order ?? fallback?.sort_order ?? 100,
    created_at: row.created_at || null,
    updated_at: row.updated_at || null,
  };
}

/**
 * Reusable service data layer — returns explicit source/error state so callers
 * never confuse a failed or empty Supabase query with live database records.
 */
export async function fetchPublishedServicesResult() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: [],
      error: 'Supabase is not configured. Check PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
      source: 'unconfigured',
    };
  }

  try {
    const { data, error } = await supabase
      .from('services')
      .select(LIVE_SERVICE_COLUMNS)
      .eq('published', true)
      .order('created_at', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      return { data: [], error: error.message, source: 'error' };
    }

    const hydrated = (data || []).map(hydrateServiceRow);
    hydrated.sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100) || a.name.localeCompare(b.name));
    return { data: hydrated, error: null, source: 'supabase' };
  } catch (err) {
    return { data: [], error: err?.message || 'Network error loading services.', source: 'error' };
  }
}

export async function fetchPublishedServiceBySlug(slug) {
  if (!slug) return { data: null, error: 'Missing service slug.', source: 'error' };
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: null,
      error: 'Supabase is not configured.',
      source: 'unconfigured',
    };
  }

  try {
    const { data, error } = await supabase
      .from('services')
      .select(LIVE_SERVICE_COLUMNS)
      .eq('slug', slug)
      .eq('published', true)
      .maybeSingle();

    if (error) {
      return { data: null, error: error.message, source: 'error' };
    }

    return {
      data: data ? hydrateServiceRow(data) : null,
      error: null,
      source: 'supabase',
    };
  } catch (err) {
    return { data: null, error: err?.message || 'Network error loading service.', source: 'error' };
  }
}

export async function fetchPublishedGalleryResult() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: [],
      error: 'Supabase is not configured.',
      source: 'unconfigured',
    };
  }

  try {
    const { data, error } = await supabase
      .from('gallery')
      .select(LIVE_GALLERY_COLUMNS)
      .eq('published', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      return { data: [], error: error.message, source: 'error' };
    }

    return {
      data: (data || []).map((row) => ({
        ...row,
        alt_text: row.alt_text || `${row.title} at Mahadev Mechanical Car Garage`,
        thumb_url: row.thumb_url || row.image_url,
      })),
      error: null,
      source: 'supabase',
    };
  } catch (err) {
    return { data: [], error: err?.message || 'Network error loading gallery.', source: 'error' };
  }
}

export async function fetchSiteSettingsResult() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: null,
      error: 'Supabase is not configured.',
      source: 'unconfigured',
    };
  }

  try {
    const { data, error } = await supabase
      .from('business_settings')
      .select(LIVE_SETTINGS_COLUMNS)
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      return { data: null, error: error.message, source: 'error' };
    }

    return { data: data || null, error: null, source: 'supabase' };
  } catch (err) {
    return { data: null, error: err?.message || 'Network error loading settings.', source: 'error' };
  }
}

/**
 * Astro build-time helper for business settings.
 * Uses non-empty live Supabase fields and keeps verified defaults when DB fields are blank.
 */
export async function getSiteSettings() {
  const result = await fetchSiteSettingsResult();
  const live = result.data;
  if (!live) {
    return {
      ...DEFAULT_SITE_SETTINGS,
      social_links: { ...DEFAULT_SITE_SETTINGS.social_links },
    };
  }

  const parsedHours = normalizeOpeningHours(live.opening_hours);
  const liveSocial = live.social_links && typeof live.social_links === 'object' ? live.social_links : {};
  const mergedSocial = { ...DEFAULT_SITE_SETTINGS.social_links };
  for (const key of ['instagram', 'facebook', 'youtube', 'google_review']) {
    if (typeof liveSocial[key] === 'string' && liveSocial[key].trim()) {
      mergedSocial[key] = liveSocial[key].trim();
    }
  }

  const normalizedAddress =
    typeof live.address === 'string' && live.address.trim()
      ? live.address.trim().replace(/Gohana Panipat Road/g, 'Gohana-Panipat Road')
      : DEFAULT_SITE_SETTINGS.address;

  return {
    ...DEFAULT_SITE_SETTINGS,
    phone: live.phone?.trim() || DEFAULT_SITE_SETTINGS.phone,
    whatsapp: live.whatsapp?.trim() || DEFAULT_SITE_SETTINGS.whatsapp,
    address: normalizedAddress,
    maps_url: live.maps_url?.trim() || DEFAULT_SITE_SETTINGS.maps_url,
    opening_hours: parsedHours.length > 0 ? parsedHours : DEFAULT_SITE_SETTINGS.opening_hours,
    social_links: mergedSocial,
    updated_at: live.updated_at || null,
  };
}

/**
 * Astro build-time helper for published services.
 * Returns live Supabase rows when present; falls back to verified static baseline
 * only during static generation if the live services table has zero seeded rows yet.
 */
export async function getPublishedServices() {
  const result = await fetchPublishedServicesResult();
  if (result.source === 'supabase' && result.data.length > 0) {
    return result.data;
  }
  return DEFAULT_SERVICES.map((item) => ({ ...item }));
}

export async function getPublishedGalleryImages() {
  const result = await fetchPublishedGalleryResult();
  return result.data;
}

/**
 * The live Supabase schema does not include public.customer_reviews yet.
 * Returns an empty list safely so public pages do not emit PGRST205 errors.
 */
export async function getPublishedReviews() {
  return [];
}
