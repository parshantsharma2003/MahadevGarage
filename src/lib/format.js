/**
 * Formatting and safe link builders for Mahadev Mechanical Car Garage.
 */

export function formatINR(amount) {
  if (amount === null || amount === undefined || amount === '' || Number.isNaN(Number(amount))) {
    return 'Price on inspection';
  }
  const value = Math.round(Number(amount));
  if (value < 0) return 'Price on inspection';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatPriceMeta(service) {
  const rawPrice = service?.price;
  if (
    rawPrice !== null &&
    rawPrice !== undefined &&
    rawPrice !== '' &&
    !Number.isNaN(Number(rawPrice))
  ) {
    return {
      label: service.price_label?.trim() || 'Starting from',
      value: formatINR(rawPrice),
      hasNumericPrice: true,
    };
  }
  const customLabel = service?.price_label?.trim();
  if (customLabel && /free estimate/i.test(customLabel)) {
    return {
      label: 'Price',
      value: 'Get a Free Estimate',
      hasNumericPrice: false,
    };
  }
  return {
    label: customLabel || 'Estimate',
    value: 'Price on inspection',
    hasNumericPrice: false,
  };
}

export function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '');
}

export function buildTelHref(phone) {
  const cleaned = String(phone || '').trim();
  if (!cleaned) return '';
  const digits = digitsOnly(cleaned);
  if (digits.length < 10) return '';
  if (cleaned.startsWith('+')) return `tel:+${digits}`;
  if (digits.length === 10) return `tel:+91${digits}`;
  return `tel:+${digits}`;
}

export function buildWhatsAppHref(whatsapp, message = '') {
  const digits = digitsOnly(whatsapp);
  if (digits.length < 10) return '';
  const fullNumber = digits.length === 10 ? `91${digits}` : digits;
  const text = message
    ? `?text=${encodeURIComponent(message)}`
    : '';
  return `https://wa.me/${fullNumber}${text}`;
}

export function isSafeHttpsUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeMapsEmbedUrl(url) {
  if (!isSafeHttpsUrl(url)) return false;
  try {
    const parsed = new URL(url.trim());
    return (
      (parsed.hostname === 'www.google.com' ||
        parsed.hostname === 'google.com' ||
        parsed.hostname === 'www.google.co.in') &&
      parsed.pathname.startsWith('/maps/embed')
    );
  } catch {
    return false;
  }
}

export function formatDisplayDate(isoDate) {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDisplayDateTime(isoDate) {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDisplayTime(timeStr) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || '').trim());
  if (!match) return String(timeStr || '');
  const hour24 = Number(match[1]);
  const minute = match[2];
  if (Number.isNaN(hour24) || hour24 < 0 || hour24 > 23) return String(timeStr || '');
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${minute} ${period}`;
}

export function getTodayLocalDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}
