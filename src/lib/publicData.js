import { DEFAULT_SERVICES, DEFAULT_SITE_SETTINGS } from '../data/business.js';
import { isSupabaseConfigured, supabase } from './supabase.js';

export async function getSiteSettings() {
  if (!isSupabaseConfigured || !supabase) {
    return { ...DEFAULT_SITE_SETTINGS, social_links: { ...DEFAULT_SITE_SETTINGS.social_links } };
  }

  try {
    const { data, error } = await supabase
      .from('business_settings')
      .select(
        'business_name, tagline, phone, whatsapp, email, address, city, state, postal_code, landmark, maps_url, maps_embed_url, opening_hours, social_links'
      )
      .eq('id', 1)
      .maybeSingle();

    if (error || !data) {
      return { ...DEFAULT_SITE_SETTINGS, social_links: { ...DEFAULT_SITE_SETTINGS.social_links } };
    }

    return {
      ...DEFAULT_SITE_SETTINGS,
      ...data,
      opening_hours: Array.isArray(data.opening_hours) ? data.opening_hours : [],
      social_links: {
        ...DEFAULT_SITE_SETTINGS.social_links,
        ...(data.social_links && typeof data.social_links === 'object' ? data.social_links : {}),
      },
    };
  } catch {
    return { ...DEFAULT_SITE_SETTINGS, social_links: { ...DEFAULT_SITE_SETTINGS.social_links } };
  }
}

export async function getPublishedServices() {
  if (!isSupabaseConfigured || !supabase) {
    return DEFAULT_SERVICES.map((item) => ({ ...item }));
  }

  try {
    const { data, error } = await supabase
      .from('services')
      .select(
        'id, slug, name, category, description, full_description, price, price_label, duration_label, features, process_steps, important_notes, image_key, image_url, image_alt, seo_title, seo_description, is_featured, published, sort_order'
      )
      .eq('published', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });

    if (error || !data || data.length === 0) {
      return DEFAULT_SERVICES.map((item) => ({ ...item }));
    }

    return data.map((row) => ({
      ...row,
      features: Array.isArray(row.features) ? row.features : [],
      process_steps: Array.isArray(row.process_steps) ? row.process_steps : [],
    }));
  } catch {
    return DEFAULT_SERVICES.map((item) => ({ ...item }));
  }
}

export async function getPublishedGalleryImages() {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('gallery')
      .select('id, title, description, alt_text, image_url, thumb_url, category, sort_order, created_at')
      .eq('published', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export async function getPublishedReviews() {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('customer_reviews')
      .select('id, customer_name, vehicle, rating, comment, source, reviewed_on')
      .eq('published', true)
      .order('reviewed_on', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}
