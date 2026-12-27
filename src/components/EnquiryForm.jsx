import { useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';
import { fetchPublishedServicesResult } from '../lib/publicData.js';
import { formatCustomerEnquiryError, validateEnquiry } from '../lib/validation.js';
import { buildWhatsAppHref, getTodayLocalDate } from '../lib/format.js';

const COOLDOWN_MS = 45 * 1000;
const COOLDOWN_KEY = 'mahadev_last_enquiry_ts';

export default function EnquiryForm({
  services = [],
  defaultServiceSlug = '',
  sourcePage = 'contact',
  whatsappNumber = '',
  compact = false,
}) {
  const [liveServices, setLiveServices] = useState(services);
  const initialService = services.find((s) => s.slug === defaultServiceSlug);

  const [form, setForm] = useState({
    customer_name: '',
    phone: '',
    car_model: '',
    service_slug: initialService?.slug || '',
    preferred_date: '',
    message: '',
    company_website: '', // honeypot for bots
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [minDate, setMinDate] = useState('');
  const openedAtRef = useRef(Date.now());

  useEffect(() => {
    openedAtRef.current = Date.now();
    // Compute today's local YYYY-MM-DD at runtime so static builds never bake a stale date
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
      // Allow only letters and spaces (block numbers and symbols on type & paste)
      value = value.replace(/[^A-Za-z ]/g, '').replace(/\s{2,}/g, ' ');
    } else if (name === 'phone') {
      // Allow only digits, strictly capped at 10 numbers
      value = value.replace(/\D/g, '').slice(0, 10);
    }

    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatusMessage(null);

    if (form.company_website.trim() !== '') {
      setStatusMessage({
        type: 'success',
        text: 'Thank you. Your enquiry has been received.',
      });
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
          text: `You just sent an enquiry. Please wait ${waitSec} seconds before submitting another.`,
        });
        return;
      }
    } catch {
      // Ignore storage restrictions
    }

    const selectedService = liveServices.find((s) => s.slug === form.service_slug);
    const result = validateEnquiry({
      customer_name: form.customer_name,
      phone: form.phone,
      car_model: form.car_model,
      service_id: selectedService?.id || null,
      service_name: selectedService?.name || '',
      preferred_date: form.preferred_date,
      message: form.message,
      source_page: sourcePage,
    });

    if (!result.valid) {
      setFieldErrors(result.errors);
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
          text: 'Online enquiry storage is not yet connected. Configure Supabase environment variables (see SETUP.md) or contact the workshop directly.',
        });
        return;
      }

      // Preserve preferred visit date inside message because live public.enquiries has no preferred_date column.
      const combinedMessage = [
        result.data.preferred_date ? `Preferred visit date: ${result.data.preferred_date}` : '',
        result.data.message,
      ]
        .filter(Boolean)
        .join('\n');

      // Insert only columns that exist in live public.enquiries and never set status from client.
      const payload = {
        customer_name: result.data.customer_name,
        phone: result.data.phone,
        car_model: result.data.car_model,
        service_id: result.data.service_id,
        service_name: result.data.service_name,
        damage_type: result.data.damage_type || '',
        message: combinedMessage,
      };

      const { error } = await supabase.from('enquiries').insert([payload]);

      if (error) {
        setStatusMessage({
          type: 'error',
          text: formatCustomerEnquiryError('EnquiryForm', error, payload),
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
        text: 'Enquiry received. We will contact you on the phone number provided to confirm availability and pricing.',
      });
      setForm({
        customer_name: '',
        phone: '',
        car_model: '',
        service_slug: initialService?.slug || '',
        preferred_date: '',
        message: '',
        company_website: '',
      });
      openedAtRef.current = Date.now();
    } catch (err) {
      if (import.meta.env?.DEV) {
        console.error('[EnquiryForm] Unexpected submission error:', err);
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
    liveServices.find((s) => s.slug === form.service_slug)?.name || 'Car Servicing';
  const waHref = buildWhatsAppHref(
    whatsappNumber,
    `Hello Mahadev Mechanical Car Garage, I would like to enquire about ${selectedServiceName}${form.car_model ? ` for my ${form.car_model}` : ''}.`
  );

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={`bg-canvas border border-border ${compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'}`}
    >
      <div className="hidden" aria-hidden="true">
        <label htmlFor={`company-website-${sourcePage}`}>Company Website</label>
        <input
          id={`company-website-${sourcePage}`}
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
          <label htmlFor={`enq-name-${sourcePage}`} className="field-label">
            Full Name <span className="text-brand">*</span>
          </label>
          <input
            id={`enq-name-${sourcePage}`}
            name="customer_name"
            type="text"
            required
            minLength={2}
            maxLength={100}
            pattern="[A-Za-z]+(?: [A-Za-z]+)*"
            title="Use letters and spaces only"
            autoComplete="name"
            placeholder="Your name (letters only)"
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
          <label htmlFor={`enq-phone-${sourcePage}`} className="field-label">
            Mobile Number <span className="text-brand">*</span>
          </label>
          <input
            id={`enq-phone-${sourcePage}`}
            name="phone"
            type="tel"
            inputMode="numeric"
            required
            minLength={10}
            maxLength={10}
            pattern="[0-9]{10}"
            title="Enter an exact 10-digit mobile number"
            autoComplete="tel-national"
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
          <label htmlFor={`enq-car-${sourcePage}`} className="field-label">
            Car Make, Model &amp; Year
          </label>
          <input
            id={`enq-car-${sourcePage}`}
            name="car_model"
            type="text"
            maxLength={120}
            placeholder="e.g. Swift Dzire 2019"
            value={form.car_model}
            onChange={handleChange}
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor={`enq-service-${sourcePage}`} className="field-label">
            Service Needed
          </label>
          <select
            id={`enq-service-${sourcePage}`}
            name="service_slug"
            value={form.service_slug}
            onChange={handleChange}
            className="field-input"
          >
            <option value="">General enquiry / inspection</option>
            {liveServices.map((service) => (
              <option key={service.slug} value={service.slug}>
                {service.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`enq-date-${sourcePage}`} className="field-label">
            Preferred Visit Date (Optional)
          </label>
          <input
            id={`enq-date-${sourcePage}`}
            name="preferred_date"
            type="date"
            min={minDate || undefined}
            value={form.preferred_date}
            onChange={handleChange}
            className="field-input max-w-xs"
            aria-invalid={Boolean(fieldErrors.preferred_date)}
          />
          {fieldErrors.preferred_date && (
            <p className="mt-1 text-xs text-brand font-medium">{fieldErrors.preferred_date}</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`enq-message-${sourcePage}`} className="field-label">
            Issue or Notes
          </label>
          <textarea
            id={`enq-message-${sourcePage}`}
            name="message"
            rows={compact ? 3 : 4}
            maxLength={1500}
            placeholder="Briefly describe your service requirements or vehicle concern."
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
          className={`mt-5 px-4 py-3 text-sm border-l-3 ${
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

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="btn-primary disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting ? 'Submitting...' : 'Submit Service Enquiry'}
        </button>

        {waHref && (
          <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn-secondary">
            Enquire on WhatsApp
          </a>
        )}
      </div>

      <p className="mt-4 text-xs text-ink-muted">
        Your contact details are private and used only to respond to your enquiry.
      </p>
    </form>
  );
}
