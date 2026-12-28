import { getTodayLocalDate, isSafeHttpsUrl, isSafeMapsEmbedUrl, slugify } from './format.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function sanitizeText(input, { maxLength = 200, multiline = false } = {}) {
  let value = String(input ?? '');
  if (multiline) {
    value = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  } else {
    value = value.replace(/[\x00-\x1F\x7F]/g, ' ');
  }
  return value.trim().slice(0, maxLength);
}

export function parseLines(input, { maxItems = 20, maxItemLength = 200 } = {}) {
  return String(input ?? '')
    .split('\n')
    .map((line) => sanitizeText(line, { maxLength: maxItemLength }))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function validateEnquiry(raw) {
  const errors = {};
  const customer_name = sanitizeText(raw.customer_name, { maxLength: 100 }).replace(/\s+/g, ' ');
  const phone = sanitizeText(raw.phone, { maxLength: 20 });
  const car_model = sanitizeText(raw.car_model, { maxLength: 120 });
  const service_id_raw = sanitizeText(raw.service_id, { maxLength: 64 });
  const service_id = UUID_REGEX.test(service_id_raw) ? service_id_raw : null;
  const service_name = sanitizeText(raw.service_name, { maxLength: 120 });
  const message = sanitizeText(raw.message, { maxLength: 1500, multiline: true });
  const preferred_date = sanitizeText(raw.preferred_date, { maxLength: 20 });
  const source_page = sanitizeText(raw.source_page || 'contact', { maxLength: 80 });
  const damage_type = sanitizeText(raw.damage_type, { maxLength: 120 });
  const damage_photos = Array.isArray(raw.damage_photos)
    ? raw.damage_photos
        .map((p) => sanitizeText(p, { maxLength: 300 }))
        .filter(Boolean)
        .slice(0, 4)
    : [];

  if (customer_name.length < 2) {
    errors.customer_name = 'Please enter your full name (at least 2 letters).';
  } else if (!/^[A-Za-z]+(?: [A-Za-z]+)*$/.test(customer_name)) {
    errors.customer_name = 'Name can contain only letters and spaces (no numbers or symbols).';
  }

  if (!/^[0-9]{10}$/.test(phone)) {
    errors.phone = 'Mobile number must be exactly 10 digits (numbers only).';
  }

  if (preferred_date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(preferred_date)) {
      errors.preferred_date = 'Please choose a valid date.';
    } else if (preferred_date < getTodayLocalDate()) {
      errors.preferred_date = 'Preferred visit date cannot be in the past. Please choose today or a future date.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      customer_name,
      phone,
      car_model,
      service_id,
      service_name,
      preferred_date: preferred_date || null,
      message,
      source_page,
      damage_type,
      damage_photos,
      status: 'New',
      admin_notes: '',
    },
  };
}

export function validateService(raw) {
  const errors = {};
  const name = sanitizeText(raw.name, { maxLength: 120 });
  const slug = slugify(raw.slug || name);
  const category = sanitizeText(raw.category || 'Mechanical', { maxLength: 40 });
  const description = sanitizeText(raw.description, { maxLength: 320 });
  const full_description = sanitizeText(raw.full_description, {
    maxLength: 4000,
    multiline: true,
  });
  const price_label = sanitizeText(raw.price_label, { maxLength: 60 });
  const duration_label = sanitizeText(raw.duration_label, { maxLength: 60 });
  const important_notes = sanitizeText(raw.important_notes, {
    maxLength: 1000,
    multiline: true,
  });
  const image_key = sanitizeText(raw.image_key || 'full-car-service', { maxLength: 60 });
  const image_url = sanitizeText(raw.image_url, { maxLength: 500 });
  const image_alt = sanitizeText(raw.image_alt, { maxLength: 240 });
  const storage_path = sanitizeText(raw.storage_path, { maxLength: 300 });
  const seo_title = sanitizeText(raw.seo_title, { maxLength: 120 });
  const seo_description = sanitizeText(raw.seo_description, { maxLength: 320 });

  let price = null;
  if (raw.price !== '' && raw.price !== null && raw.price !== undefined) {
    const parsedPrice = Number(raw.price);
    if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
      errors.price = 'Price must be a whole non-negative number (or leave blank).';
    } else {
      price = parsedPrice;
    }
  }

  const sort_order = Number.isInteger(Number(raw.sort_order))
    ? Math.max(0, Math.min(9999, Number(raw.sort_order)))
    : 100;

  if (name.length < 2) errors.name = 'Service name must be at least 2 characters.';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    errors.slug = 'URL slug may only contain lowercase letters, numbers, and hyphens.';
  }
  if (description.length < 10) {
    errors.description = 'Description must be at least 10 characters.';
  }
  if (image_url && !isSafeHttpsUrl(image_url)) {
    errors.image_url = 'Image URL must begin with https://';
  }

  const features = Array.isArray(raw.features)
    ? raw.features.map((f) => sanitizeText(f, { maxLength: 200 })).filter(Boolean)
    : parseLines(raw.featuresText, { maxItems: 20, maxItemLength: 200 });

  const process_steps = Array.isArray(raw.process_steps)
    ? raw.process_steps.map((s) => sanitizeText(s, { maxLength: 220 })).filter(Boolean)
    : parseLines(raw.processStepsText, { maxItems: 12, maxItemLength: 220 });

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      name,
      slug,
      category,
      description,
      full_description,
      price,
      price_label: price_label || (price === null ? 'Price on inspection' : 'Starting from'),
      duration_label,
      features,
      process_steps,
      important_notes,
      image_key,
      image_url: image_url || null,
      image_alt: image_alt || `${name} at Mahadev Mechanical Car Garage`,
      storage_path,
      seo_title,
      seo_description,
      is_featured: Boolean(raw.is_featured),
      published: Boolean(raw.published),
      sort_order,
    },
  };
}

export function validateGalleryMeta(raw) {
  const errors = {};
  const title = sanitizeText(raw.title, { maxLength: 120 });
  const description = sanitizeText(raw.description, { maxLength: 400 });
  const alt_text = sanitizeText(raw.alt_text || title, { maxLength: 240 });
  const category = sanitizeText(raw.category || 'Workshop', { maxLength: 40 });
  const sort_order = Number.isInteger(Number(raw.sort_order))
    ? Math.max(0, Math.min(9999, Number(raw.sort_order)))
    : 100;

  if (title.length < 2) errors.title = 'Title must be at least 2 characters.';
  if (alt_text.length < 5) {
    errors.alt_text = 'Descriptive alt text is required (at least 5 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      title,
      description,
      alt_text,
      category,
      published: Boolean(raw.published),
      sort_order,
    },
  };
}

export function validateImageFile(file) {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  const maxBytes = 5 * 1024 * 1024; // 5 MB

  if (!file) return { valid: false, error: 'Please select an image file.' };
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Only JPEG, PNG, WebP, or AVIF images are allowed.' };
  }
  if (file.size > maxBytes) {
    return { valid: false, error: 'Image size must be 5 MB or smaller.' };
  }
  return { valid: true, error: null };
}

export function validateSiteSettings(raw) {
  const errors = {};
  const business_name = sanitizeText(raw.business_name, { maxLength: 120 });
  const tagline = sanitizeText(raw.tagline, { maxLength: 220 });
  const phone = sanitizeText(raw.phone, { maxLength: 20 });
  const whatsapp = sanitizeText(raw.whatsapp, { maxLength: 20 });
  const email = sanitizeText(raw.email, { maxLength: 160 });
  const address = sanitizeText(raw.address, { maxLength: 300 });
  const city = sanitizeText(raw.city, { maxLength: 80 });
  const state = sanitizeText(raw.state, { maxLength: 80 });
  const postal_code = sanitizeText(raw.postal_code, { maxLength: 20 });
  const landmark = sanitizeText(raw.landmark, { maxLength: 200 });
  const maps_url = sanitizeText(raw.maps_url, { maxLength: 500 });
  const maps_embed_url = sanitizeText(raw.maps_embed_url, { maxLength: 700 });

  const socialInput = raw.social_links || {};
  const instagram = sanitizeText(socialInput.instagram, { maxLength: 500 });
  const facebook = sanitizeText(socialInput.facebook, { maxLength: 500 });
  const youtube = sanitizeText(socialInput.youtube, { maxLength: 500 });
  const google_review = sanitizeText(socialInput.google_review, { maxLength: 500 });

  if (business_name.length < 2) errors.business_name = 'Business name is required.';
  if (phone && !/^[0-9+() -]{8,20}$/.test(phone)) errors.phone = 'Enter a valid phone number.';
  if (whatsapp && !/^[0-9+() -]{8,20}$/.test(whatsapp)) {
    errors.whatsapp = 'Enter a valid WhatsApp number.';
  }
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.email = 'Enter a valid email.';
  if (maps_url && !isSafeHttpsUrl(maps_url)) errors.maps_url = 'Maps link must start with https://';
  if (maps_embed_url && !isSafeMapsEmbedUrl(maps_embed_url)) {
    errors.maps_embed_url =
      'Use a valid Google Maps embed URL (https://www.google.com/maps/embed...).';
  }
  if (instagram && !isSafeHttpsUrl(instagram)) {
    errors.instagram = 'Instagram link must start with https://';
  }
  if (facebook && !isSafeHttpsUrl(facebook)) {
    errors.facebook = 'Facebook link must start with https://';
  }
  if (youtube && !isSafeHttpsUrl(youtube)) {
    errors.youtube = 'YouTube link must start with https://';
  }
  if (google_review && !isSafeHttpsUrl(google_review)) {
    errors.google_review = 'Google Review link must start with https://';
  }

  const opening_hours = Array.isArray(raw.opening_hours)
    ? raw.opening_hours.map((row) => ({
        day: sanitizeText(row.day, { maxLength: 24 }),
        open: sanitizeText(row.open, { maxLength: 16 }),
        close: sanitizeText(row.close, { maxLength: 16 }),
        closed: Boolean(row.closed),
      }))
    : [];

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      id: 1,
      business_name,
      tagline,
      phone,
      whatsapp,
      email,
      address,
      city,
      state,
      postal_code,
      landmark,
      maps_url,
      maps_embed_url,
      opening_hours,
      social_links: {
        instagram,
        facebook,
        youtube,
        google_review,
      },
    },
  };
}

export function csvEscape(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Log full Supabase enquiry/storage error details in development only and return
 * a safe, friendly message for customers without exposing database internals.
 */
export function formatCustomerEnquiryError(
  context,
  error,
  payload,
  fallbackMessage = 'Could not save your enquiry right now. Please try again in a moment, or contact us directly by phone or WhatsApp.'
) {
  if (import.meta.env?.DEV) {
    console.error(`[${context}] Supabase enquiry error:`, {
      code: error?.code ?? null,
      message: error?.message ?? String(error || 'Unknown error'),
      details: error?.details ?? null,
      hint: error?.hint ?? null,
      status: error?.status ?? null,
      payloadKeys: payload && typeof payload === 'object' ? Object.keys(payload) : undefined,
    });
  }

  const msg = String(error?.message || '').toLowerCase();

  if (msg.includes('too many enquiries')) {
    return 'You have submitted several enquiries recently. Please wait a little while before trying again, or call us directly.';
  }
  if (msg.includes('10-digit') || msg.includes('valid phone')) {
    return 'Please enter a valid 10-digit mobile number.';
  }
  if (msg.includes('letters and spaces')) {
    return 'Please use letters and spaces only in the Name field.';
  }
  if (msg.includes('past')) {
    return 'Preferred visit date cannot be in the past. Please choose today or a future date.';
  }

  return fallbackMessage;
}
