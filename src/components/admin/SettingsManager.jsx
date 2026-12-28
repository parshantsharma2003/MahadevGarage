import { useEffect, useState } from 'react';
import AdminShell from './AdminShell.jsx';
import { supabase } from '../../lib/supabase.js';
import { DEFAULT_SITE_SETTINGS } from '../../data/business.js';
import { isSafeHttpsUrl } from '../../lib/format.js';
import { sanitizeText } from '../../lib/validation.js';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function buildInitialHours(existing) {
  if (Array.isArray(existing)) {
    const byDay = new Map(existing.map((row) => [row.day, row]));
    return WEEKDAYS.map((day) => ({
      day,
      open: byDay.get(day)?.open || '',
      close: byDay.get(day)?.close || '',
      closed: Boolean(byDay.get(day)?.closed),
    }));
  }
  if (existing && typeof existing === 'object') {
    return WEEKDAYS.map((day) => {
      const val = existing[day];
      if (typeof val === 'string') {
        if (/closed/i.test(val)) return { day, open: '', close: '', closed: true };
        const parts = val.split(/[-–]/).map((p) => p.trim());
        if (parts.length === 2) return { day, open: parts[0], close: parts[1], closed: false };
      }
      return { day, open: val?.open || '', close: val?.close || '', closed: Boolean(val?.closed) };
    });
  }
  return WEEKDAYS.map((day) => ({ day, open: '', close: '', closed: false }));
}

function SettingsManagerInner() {
  const [form, setForm] = useState({
    phone: '',
    whatsapp: '',
    address: '',
    maps_url: '',
    opening_hours: buildInitialHours([]),
    social_links: { instagram: '', facebook: '', youtube: '', google_review: '' },
  });
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadSettings = async () => {
    setLoading(true);
    setError('');

    const { data, error: fetchError } = await supabase
      .from('business_settings')
      .select('id, phone, whatsapp, address, maps_url, opening_hours, social_links, updated_at')
      .eq('id', 1)
      .maybeSingle();

    if (fetchError) {
      setError(`Could not load business settings: ${fetchError.message}`);
      setLoading(false);
      return;
    }

    if (data) {
      setForm({
        phone: data.phone || '',
        whatsapp: data.whatsapp || '',
        address: data.address || '',
        maps_url: data.maps_url || '',
        opening_hours: buildInitialHours(data.opening_hours),
        social_links: {
          instagram: '',
          facebook: '',
          youtube: '',
          google_review: '',
          ...(data.social_links && typeof data.social_links === 'object' ? data.social_links : {}),
        },
      });
      setUpdatedAt(data.updated_at || null);
      setDirty(false);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleField = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setDirty(true);
  };

  const handleSocialField = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({
      ...prev,
      social_links: { ...prev.social_links, [name]: value },
    }));
    setDirty(true);
  };

  const handleHourChange = (idx, key, value) => {
    setForm((prev) => ({
      ...prev,
      opening_hours: prev.opening_hours.map((row, i) => (i === idx ? { ...row, [key]: value } : row)),
    }));
    setDirty(true);
  };

  const applyDailyHours = () => {
    setForm((prev) => ({
      ...prev,
      opening_hours: WEEKDAYS.map((day) => ({
        day,
        open: '09:00',
        close: '19:00',
        closed: false,
      })),
    }));
    setDirty(true);
    setFeedback('Applied 9:00 AM – 7:00 PM to all days. Click Save Settings to persist.');
  };

  const fillVerifiedDefaults = () => {
    setForm({
      phone: DEFAULT_SITE_SETTINGS.phone,
      whatsapp: DEFAULT_SITE_SETTINGS.whatsapp,
      address: DEFAULT_SITE_SETTINGS.address,
      maps_url: DEFAULT_SITE_SETTINGS.maps_url,
      opening_hours: buildInitialHours(DEFAULT_SITE_SETTINGS.opening_hours),
      social_links: { ...DEFAULT_SITE_SETTINGS.social_links },
    });
    setDirty(true);
    setFeedback('Loaded verified business details into the form. Review and click Save Settings.');
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    setError('');
    setFeedback('');

    const phone = sanitizeText(form.phone, { maxLength: 20 });
    const whatsapp = sanitizeText(form.whatsapp, { maxLength: 20 });
    const address = sanitizeText(form.address, { maxLength: 300 });
    const maps_url = sanitizeText(form.maps_url, { maxLength: 500 });
    const social_links = {
      instagram: sanitizeText(form.social_links.instagram, { maxLength: 500 }),
      facebook: sanitizeText(form.social_links.facebook, { maxLength: 500 }),
      youtube: sanitizeText(form.social_links.youtube, { maxLength: 500 }),
      google_review: sanitizeText(form.social_links.google_review, { maxLength: 500 }),
    };

    const errs = [];
    if (phone && !/^[0-9+() -]{8,20}$/.test(phone)) errs.push('Enter a valid phone number.');
    if (whatsapp && !/^[0-9+() -]{8,20}$/.test(whatsapp)) errs.push('Enter a valid WhatsApp number.');
    if (maps_url && !isSafeHttpsUrl(maps_url)) errs.push('Maps URL must start with https://');
    for (const [k, v] of Object.entries(social_links)) {
      if (v && !isSafeHttpsUrl(v)) errs.push(`${k} link must start with https://`);
    }

    if (errs.length > 0) {
      setError(errs.join(' '));
      return;
    }

    const opening_hours = form.opening_hours
      .filter((row) => row.closed || (row.open.trim() && row.close.trim()))
      .map((row) => ({
        day: sanitizeText(row.day, { maxLength: 24 }),
        open: sanitizeText(row.open, { maxLength: 16 }),
        close: sanitizeText(row.close, { maxLength: 16 }),
        closed: Boolean(row.closed),
      }));

    setSaving(true);
    const { error: saveError } = await supabase
      .from('business_settings')
      .upsert(
        {
          id: 1,
          phone,
          whatsapp,
          address,
          maps_url,
          opening_hours,
          social_links,
        },
        { onConflict: 'id' }
      );
    setSaving(false);

    if (saveError) {
      setError(`Could not save settings: ${saveError.message}`);
      return;
    }

    setDirty(false);
    setFeedback('Business settings saved to public.business_settings.');
    await loadSettings();
  };

  if (loading) {
    return <div className="p-8 bg-canvas border border-border text-sm text-ink-muted">Loading settings...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-ink-secondary max-w-2xl">
          Manage live business contact information stored in{' '}
          <code className="bg-canvas px-1 border border-border text-xs">public.business_settings</code>.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {updatedAt && (
            <p className="text-xs text-ink-muted">
              Last updated: {new Date(updatedAt).toLocaleString('en-IN')}
            </p>
          )}
          <button
            type="button"
            onClick={fillVerifiedDefaults}
            className="btn-secondary py-1.5 px-3 text-xs"
          >
            Fill Verified Defaults
          </button>
        </div>
      </div>

      {dirty && (
        <div className="p-3 bg-[#fefce8] border-l-3 border-[#ca8a04] text-xs text-[#713f12] font-medium">
          You have unsaved changes. Click <strong>Save Settings</strong> below to update Supabase.
        </div>
      )}

      {error && (
        <div role="alert" className="p-3.5 bg-brand-subtle border-l-3 border-brand text-sm text-[#7f1d1d]">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="p-3.5 bg-[#f1f8f4] border-l-3 border-[#15803d] text-sm text-[#14532d]">
          {feedback}
        </div>
      )}

      <form onSubmit={saveSettings} className="bg-canvas border border-border p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-phone" className="field-label">Business Phone</label>
            <input id="set-phone" name="phone" value={form.phone} onChange={handleField} placeholder="+91 97295 90800" className="field-input tabular-nums" />
          </div>
          <div>
            <label htmlFor="set-wa" className="field-label">WhatsApp Number</label>
            <input id="set-wa" name="whatsapp" value={form.whatsapp} onChange={handleField} placeholder="918295669463" className="field-input tabular-nums" />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="set-address" className="field-label">Full Address</label>
            <input id="set-address" name="address" value={form.address} onChange={handleField} placeholder="Near JK Garden, Gohana-Panipat Road, Gohana, Haryana, India" className="field-input" />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="set-maps" className="field-label">Google Maps URL (https://...)</label>
            <input id="set-maps" name="maps_url" type="url" value={form.maps_url} onChange={handleField} placeholder="https://share.google/..." className="field-input text-sm" />
          </div>
        </div>

        <div className="pt-4 border-t border-border">
          <h2 className="font-display font-bold text-base text-ink mb-3">Social Media &amp; Review Links</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-ig" className="field-label">Instagram URL</label>
              <input id="set-ig" name="instagram" type="url" value={form.social_links.instagram} onChange={handleSocialField} placeholder="https://instagram.com/..." className="field-input text-sm" />
            </div>
            <div>
              <label htmlFor="set-fb" className="field-label">Facebook URL</label>
              <input id="set-fb" name="facebook" type="url" value={form.social_links.facebook} onChange={handleSocialField} placeholder="https://facebook.com/..." className="field-input text-sm" />
            </div>
            <div>
              <label htmlFor="set-yt" className="field-label">YouTube URL</label>
              <input id="set-yt" name="youtube" type="url" value={form.social_links.youtube} onChange={handleSocialField} placeholder="https://www.youtube.com/@..." className="field-input text-sm" />
            </div>
            <div>
              <label htmlFor="set-review-url" className="field-label">Google Review / Profile URL</label>
              <input id="set-review-url" name="google_review" type="url" value={form.social_links.google_review} onChange={handleSocialField} placeholder="https://share.google/..." className="field-input text-sm" />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-border">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h2 className="font-display font-bold text-base text-ink">Opening Hours</h2>
            <button
              type="button"
              onClick={applyDailyHours}
              className="text-xs font-display font-semibold text-brand hover:underline cursor-pointer"
            >
              Apply 9:00 AM – 7:00 PM to all days
            </button>
          </div>
          <p className="text-xs text-ink-muted mb-4">Leave blank for days you do not want stored.</p>
          <div className="space-y-2">
            {form.opening_hours.map((row, idx) => (
              <div key={row.day} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border-b border-border/60 pb-2">
                <span className="sm:col-span-3 text-sm font-medium text-ink">{row.day}</span>
                <input
                  type="time"
                  value={row.open}
                  disabled={row.closed}
                  onChange={(e) => handleHourChange(idx, 'open', e.target.value)}
                  aria-label={`${row.day} opening time`}
                  className="sm:col-span-3 field-input py-1.5 text-sm disabled:bg-surface tabular-nums"
                />
                <input
                  type="time"
                  value={row.close}
                  disabled={row.closed}
                  onChange={(e) => handleHourChange(idx, 'close', e.target.value)}
                  aria-label={`${row.day} closing time`}
                  className="sm:col-span-3 field-input py-1.5 text-sm disabled:bg-surface tabular-nums"
                />
                <label className="sm:col-span-3 inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.closed}
                    onChange={(e) => handleHourChange(idx, 'closed', e.target.checked)}
                    className="accent-[#b91c1c]"
                  />
                  Closed
                </label>
              </div>
            ))}
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      <div className="bg-surface border border-border p-5 text-sm text-ink-secondary">
        <strong className="text-ink block mb-1">Note on customer reviews table</strong>
        The connected Supabase project does not include a <code className="bg-canvas px-1 border border-border text-xs">public.customer_reviews</code> table yet, so review management is hidden here until you create that table. Public pages continue linking visitors directly to your Google Profile.
      </div>
    </div>
  );
}

export default function SettingsManager() {
  return (
    <AdminShell active="settings" title="Workshop Settings">
      <SettingsManagerInner />
    </AdminShell>
  );
}
