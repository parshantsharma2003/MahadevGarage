import { useEffect, useRef, useState } from 'react';
import { DAMAGE_TYPES } from '../data/business.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';
import { fetchPublishedServicesResult } from '../lib/publicData.js';
import {
  formatCustomerEnquiryError,
  validateEnquiry,
  validateImageFile,
} from '../lib/validation.js';
import { buildWhatsAppHref, getTodayLocalDate } from '../lib/format.js';
import { optimizeImageForUpload } from '../lib/imageOptimizer.js';

const COOLDOWN_MS = 45 * 1000;
const COOLDOWN_KEY = 'mahadev_last_enquiry_ts';
const MAX_PHOTOS = 4;

export default function DentingQuoteForm({
  services = [],
  whatsappNumber = '',
  sourcePage = 'car-denting-painting-gohana',
  onSuccess,
}) {
  const [liveServices, setLiveServices] = useState(services);
  const dentingService = services.find((s) => s.slug === 'car-denting-painting');

  const [form, setForm] = useState({
    customer_name: '',
    phone: '',
    car_model: '',
    damage_type: 'Minor dent',
    service_slug: dentingService?.slug || 'car-denting-painting',
    preferred_date: '',
    message: '',
    company_website: '',
  });
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [minDate, setMinDate] = useState('');
  const openedAtRef = useRef(Date.now());

  useEffect(() => {
    openedAtRef.current = Date.now();
    setMinDate(getTodayLocalDate());

    let cancelled = false;
    (async () => {
      const result = await fetchPublishedServicesResult();
      if (!cancelled && result.source === 'supabase' && result.data.length > 0) {
        setLiveServices(result.data);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (event) => {
    const { name } = event.target;
    let { value } = event.target;

    if (name === 'customer_name') {
      value = value.replace(/[^A-Za-z ]/g, '').replace(/\s{2,}/g, ' ');
    } else if (name === 'phone') {
      value = value.replace(/\D/g, '').slice(0, 10);
    }

    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleFiles = (event) => {
    const incoming = Array.from(event.target.files || []).slice(0, MAX_PHOTOS);
    const bad = incoming.find((f) => !validateImageFile(f).valid);
    if (bad) {
      setFieldErrors((prev) => ({
        ...prev,
        damage_photos: `${bad.name}: ${validateImageFile(bad).error}`,
      }));
      event.target.value = '';
      return;
    }
    setFieldErrors((prev) => ({ ...prev, damage_photos: undefined }));
    setSelectedFiles(incoming);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatusMessage(null);

    if (form.company_website.trim() !== '') {
      setStatusMessage({ type: 'success', text: 'Thank you. Your quote request has been received.' });
      return;
    }

    if (Date.now() - openedAtRef.current < 2500) {
      setStatusMessage({
        type: 'error',
        text: 'Please take a moment to review your details and submit again.',
      });
      return;
    }

    try {
      const lastTs = Number(window.localStorage.getItem(COOLDOWN_KEY) || 0);
      if (lastTs && Date.now() - lastTs < COOLDOWN_MS) {
        const waitSec = Math.ceil((COOLDOWN_MS - (Date.now() - lastTs)) / 1000);
        setStatusMessage({
          type: 'error',
          text: `You just sent a request. Please wait ${waitSec} seconds before submitting another.`,
        });
        return;
      }
    } catch {
      // Ignore storage restrictions
    }

    const selectedService = liveServices.find((s) => s.slug === form.service_slug);
    const baseCheck = validateEnquiry({
      customer_name: form.customer_name,
      phone: form.phone,
      car_model: form.car_model,
      service_id: selectedService?.id || null,
      service_name: selectedService?.name || 'Car Denting & Painting',
      preferred_date: form.preferred_date,
      damage_type: form.damage_type,
      message: form.message,
      source_page: sourcePage,
      damage_photos: [],
    });

    if (!baseCheck.valid) {
      setFieldErrors(baseCheck.errors);
      setStatusMessage({
        type: 'error',
        text: 'Please fix the highlighted fields below.',
      });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      if (!isSupabaseConfigured || !supabase) {
        setStatusMessage({
          type: 'info',
          text: 'Online quote storage is not yet connected. Please send your damage details or photos on WhatsApp or call us directly.',
        });
        return;
      }

      // Attempt optional damage photo upload to enquiry-photos bucket.
      const uploadedPaths = [];
      let photoWarning = '';
      if (selectedFiles.length > 0) {
        const failed = [];
        for (const file of selectedFiles) {
          const optimized = await optimizeImageForUpload(file);
          const path = `quotes/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${optimized.mainExt}`;
          const { error: upErr } = await supabase.storage
            .from('enquiry-photos')
            .upload(path, optimized.mainBlob, {
              contentType: optimized.mainContentType,
              cacheControl: '3600',
              upsert: false,
            });
          if (!upErr) {
            uploadedPaths.push(path);
          } else {
            if (import.meta.env?.DEV) {
              console.error('[DentingQuoteForm] Damage photo upload error:', upErr);
            }
            failed.push(upErr.message || 'Upload failed');
          }
        }
        if (failed.length > 0) {
          photoWarning =
            'Note: Damage photos could not be uploaded right now. You can share them with us on WhatsApp so we can prepare your estimate.';
        }
      }

      const combinedMessage = [
        baseCheck.data.preferred_date ? `Preferred visit date: ${baseCheck.data.preferred_date}` : '',
        uploadedPaths.length > 0 ? `Damage photos uploaded (${uploadedPaths.length}): ${uploadedPaths.join(', ')}` : '',
        baseCheck.data.message,
      ]
        .filter(Boolean)
        .join('\n');

      // Insert only columns that exist in live public.enquiries and never set status from client.
      const payload = {
        customer_name: baseCheck.data.customer_name,
        phone: baseCheck.data.phone,
        car_model: baseCheck.data.car_model,
        service_id: baseCheck.data.service_id,
        service_name: baseCheck.data.service_name,
        damage_type: baseCheck.data.damage_type,
        message: combinedMessage,
      };

      const { error } = await supabase.from('enquiries').insert([payload]);

      if (error) {
        setStatusMessage({
          type: 'error',
          text: formatCustomerEnquiryError(
            'DentingQuoteForm',
            error,
            payload,
            'Could not save your quote request right now. Please try again in a moment, or reach us directly on WhatsApp or phone.'
          ),
        });
        return;
      }

      try {
        window.localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
      } catch {
        // Ignore storage restrictions
      }

      setStatusMessage({
        type: 'success',
        text: [
          uploadedPaths.length > 0
            ? `Quote request received with ${uploadedPaths.length} damage photo${uploadedPaths.length === 1 ? '' : 's'}. We will review and call you back with a free estimate.`
            : 'Quote request received. We will contact you shortly to arrange a free inspection and estimate.',
          photoWarning,
        ]
          .filter(Boolean)
          .join(' '),
      });

      setForm({
        customer_name: '',
        phone: '',
        car_model: '',
        damage_type: 'Minor dent',
        service_slug: dentingService?.slug || 'car-denting-painting',
        preferred_date: '',
        message: '',
        company_website: '',
      });
      setSelectedFiles([]);
      const inputEl = document.getElementById(`damage-photos-${sourcePage}`);
      if (inputEl) inputEl.value = '';
      openedAtRef.current = Date.now();
      onSuccess?.();
    } catch (err) {
      if (import.meta.env?.DEV) {
        console.error('[DentingQuoteForm] Unexpected submission error:', err);
      }
      setStatusMessage({
        type: 'error',
        text: 'A network error occurred. Please check your connection and try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const selectedServiceName =
    liveServices.find((s) => s.slug === form.service_slug)?.name || 'Car Denting & Painting';

  const waHref = buildWhatsAppHref(
    whatsappNumber,
    `Hello Mahadev Mechanical Car Garage, I would like a free estimate for ${selectedServiceName}${form.damage_type ? ` (${form.damage_type})` : ''}${form.car_model ? ` for my ${form.car_model}` : ''}.`
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="bg-canvas border border-border p-6 sm:p-7 space-y-4">
      <div className="hidden" aria-hidden="true">
        <label htmlFor={`dp-hp-${sourcePage}`}>Website</label>
        <input
          id={`dp-hp-${sourcePage}`}
          type="text"
          name="company_website"
          tabIndex={-1}
          autoComplete="off"
          value={form.company_website}
          onChange={handleChange}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`dp-name-${sourcePage}`} className="field-label">
            Customer Name <span className="text-brand">*</span>
          </label>
          <input
            id={`dp-name-${sourcePage}`}
            name="customer_name"
            type="text"
            required
            minLength={2}
            maxLength={100}
            pattern="[A-Za-z]+(?: [A-Za-z]+)*"
            title="Use letters and spaces only"
            placeholder="Letters and spaces only"
            value={form.customer_name}
            onChange={handleChange}
            className="field-input"
            aria-invalid={Boolean(fieldErrors.customer_name)}
          />
          {fieldErrors.customer_name && (
            <p className="mt-1 text-xs text-brand font-medium">{fieldErrors.customer_name}</p>
          )}
        </div>

        <div>
          <label htmlFor={`dp-phone-${sourcePage}`} className="field-label">
            Phone Number <span className="text-brand">*</span>
          </label>
          <input
            id={`dp-phone-${sourcePage}`}
            name="phone"
            type="tel"
            inputMode="numeric"
            required
            minLength={10}
            maxLength={10}
            pattern="[0-9]{10}"
            title="Enter an exact 10-digit mobile number"
            placeholder="10-digit mobile number"
            value={form.phone}
            onChange={handleChange}
            className="field-input tabular-nums"
            aria-invalid={Boolean(fieldErrors.phone)}
          />
          {fieldErrors.phone && (
            <p className="mt-1 text-xs text-brand font-medium">{fieldErrors.phone}</p>
          )}
        </div>

        <div>
          <label htmlFor={`dp-car-${sourcePage}`} className="field-label">
            Car Brand &amp; Model
          </label>
          <input
            id={`dp-car-${sourcePage}`}
            name="car_model"
            type="text"
            maxLength={120}
            placeholder="e.g. Hyundai i20 2022"
            value={form.car_model}
            onChange={handleChange}
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor={`dp-damage-${sourcePage}`} className="field-label">
            Type of Damage
          </label>
          <select
            id={`dp-damage-${sourcePage}`}
            name="damage_type"
            value={form.damage_type}
            onChange={handleChange}
            className="field-input"
          >
            {DAMAGE_TYPES.map((dt) => (
              <option key={dt} value={dt}>
                {dt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`dp-service-${sourcePage}`} className="field-label">
            Required Service
          </label>
          <select
            id={`dp-service-${sourcePage}`}
            name="service_slug"
            value={form.service_slug}
            onChange={handleChange}
            className="field-input"
          >
            {liveServices.map((service) => (
              <option key={service.slug} value={service.slug}>
                {service.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`dp-date-${sourcePage}`} className="field-label">
            Preferred Visit Date (Optional)
          </label>
          <input
            id={`dp-date-${sourcePage}`}
            name="preferred_date"
            type="date"
            min={minDate || undefined}
            value={form.preferred_date}
            onChange={handleChange}
            className="field-input"
            aria-invalid={Boolean(fieldErrors.preferred_date)}
          />
          {fieldErrors.preferred_date && (
            <p className="mt-1 text-xs text-brand font-medium">{fieldErrors.preferred_date}</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`damage-photos-${sourcePage}`} className="field-label">
            Damage Photographs (Optional, up to {MAX_PHOTOS} images, max 5 MB each)
          </label>
          <input
            id={`damage-photos-${sourcePage}`}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={handleFiles}
            className="field-input text-sm"
          />
          {selectedFiles.length > 0 && (
            <p className="mt-1 text-xs text-ink-secondary">
              {selectedFiles.length} photo{selectedFiles.length === 1 ? '' : 's'} selected ({selectedFiles.map((f) => f.name).join(', ')}). Uploaded privately for workshop inspection only.
            </p>
          )}
          {fieldErrors.damage_photos && (
            <p className="mt-1 text-xs text-brand font-medium">{fieldErrors.damage_photos}</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`dp-msg-${sourcePage}`} className="field-label">
            Additional Message
          </label>
          <textarea
            id={`dp-msg-${sourcePage}`}
            name="message"
            rows={3}
            maxLength={1500}
            placeholder="Describe which panels are affected, colour shade, or whether it is accident damage."
            value={form.message}
            onChange={handleChange}
            className="field-input resize-y"
          />
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`px-4 py-3 text-sm border-l-3 ${
            statusMessage.type === 'success'
              ? 'bg-[#f1f8f4] border-[#15803d] text-[#14532d]'
              : statusMessage.type === 'info'
                ? 'bg-surface border-ink text-ink'
                : 'bg-brand-subtle border-brand text-[#7f1d1d]'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button type="submit" disabled={submitting} className="btn-primary disabled:opacity-60">
          {submitting ? 'Sending request...' : 'Request Free Estimate'}
        </button>

        {waHref && (
          <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn-secondary">
            Send Photos on WhatsApp
          </a>
        )}
      </div>

      <p className="text-xs text-ink-muted">
        Damage photographs and contact details are kept private and viewed only by authorized workshop staff.
      </p>
    </form>
  );
}
