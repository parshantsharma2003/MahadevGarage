import { useEffect, useState } from 'react';
import AdminShell from './AdminShell.jsx';
import { supabase } from '../../lib/supabase.js';
import { DEFAULT_SITE_SETTINGS } from '../../data/business.js';
import { validateSiteSettings } from '../../lib/validation.js';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function buildInitialHours(existing) {
  const byDay = new Map((Array.isArray(existing) ? existing : []).map((row) => [row.day, row]));
  return WEEKDAYS.map((day) => ({
    day,
    open: byDay.get(day)?.open || '',
    close: byDay.get(day)?.close || '',
    closed: Boolean(byDay.get(day)?.closed),
  }));
}

function SettingsManagerInner() {
  const [form, setForm] = useState({
    ...DEFAULT_SITE_SETTINGS,
    opening_hours: buildInitialHours([]),
    social_links: { instagram: '', facebook: '', youtube: '', google_review: '' },
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [reviews, setReviews] = useState([]);
  const [reviewForm, setReviewForm] = useState({
    customer_name: '',
    vehicle: '',
    rating: 5,
    comment: '',
    source: 'Google Review',
    reviewed_on: '',
    published: false,
  });

  const loadAll = async () => {
    setLoading(true);
    setError('');

    const [settingsRes, reviewsRes] = await Promise.all([
      supabase.from('business_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('customer_reviews').select('*').order('created_at', { ascending: false }),
    ]);

    if (settingsRes.data) {
      setForm({
        ...DEFAULT_SITE_SETTINGS,
        ...settingsRes.data,
        opening_hours: buildInitialHours(settingsRes.data.opening_hours),
        social_links: {
          instagram: '',
          facebook: '',
          youtube: '',
          google_review: '',
          ...(settingsRes.data.social_links && typeof settingsRes.data.social_links === 'object'
            ? settingsRes.data.social_links
            : {}),
        },
      });
    }
    if (reviewsRes.data) setReviews(reviewsRes.data);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleField = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSocialField = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({
      ...prev,
      social_links: { ...prev.social_links, [name]: value },
    }));
  };

  const handleHourChange = (idx, key, value) => {
    setForm((prev) => ({
      ...prev,
      opening_hours: prev.opening_hours.map((row, i) => (i === idx ? { ...row, [key]: value } : row)),
    }));
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    setError('');
    setFeedback('');

    const populatedHours = form.opening_hours.filter(
      (row) => row.closed || (row.open.trim() && row.close.trim())
    );

    const check = validateSiteSettings({ ...form, opening_hours: populatedHours });
    if (!check.valid) {
      setError(Object.values(check.errors).join(' '));
      return;
    }

    setSaving(true);
    const { error: saveError } = await supabase
      .from('business_settings')
      .upsert(check.data, { onConflict: 'id' });
    setSaving(false);

    if (saveError) {
      setError(`Could not save settings: ${saveError.message}`);
      return;
    }

    setFeedback('Business settings saved. Trigger a Vercel redeploy to refresh static public HTML.');
  };

  const addReview = async (event) => {
    event.preventDefault();
    setError('');
    setFeedback('');

    if (reviewForm.customer_name.trim().length < 2 || reviewForm.comment.trim().length < 10) {
      setError('Enter the real customer name and at least 10 characters of verified feedback.');
      return;
    }

    const { error: insError } = await supabase.from('customer_reviews').insert([
      {
        customer_name: reviewForm.customer_name.trim(),
        vehicle: reviewForm.vehicle.trim(),
        rating: Number(reviewForm.rating),
        comment: reviewForm.comment.trim(),
        source: reviewForm.source.trim() || 'Google Review',
        reviewed_on: reviewForm.reviewed_on || null,
        published: Boolean(reviewForm.published),
      },
    ]);

    if (insError) {
      setError(`Could not add review: ${insError.message}`);
      return;
    }

    setReviewForm({
      customer_name: '',
      vehicle: '',
      rating: 5,
      comment: '',
      source: 'Google Review',
      reviewed_on: '',
      published: false,
    });
    setFeedback('Verified review saved.');
    await loadAll();
  };

  const toggleReview = async (rev) => {
    await supabase
      .from('customer_reviews')
      .update({ published: !rev.published })
      .eq('id', rev.id);
    await loadAll();
  };

  const deleteReview = async (rev) => {
    if (!window.confirm(`Delete review by ${rev.customer_name}?`)) return;
    await supabase.from('customer_reviews').delete().eq('id', rev.id);
    await loadAll();
  };

  if (loading) {
    return <div className="p-8 bg-canvas border border-border text-sm text-ink-muted">Loading settings...</div>;
  }

  return (
    <div className="space-y-8">
      <p className="text-sm text-ink-secondary max-w-2xl">
        Update business phone, WhatsApp, email, address, Google Maps URL, opening hours, social links, and verified customer reviews.
      </p>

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
            <label htmlFor="set-name" className="field-label">Business Name *</label>
            <input id="set-name" name="business_name" value={form.business_name} onChange={handleField} className="field-input" required />
          </div>
          <div>
            <label htmlFor="set-tagline" className="field-label">Tagline</label>
            <input id="set-tagline" name="tagline" value={form.tagline} onChange={handleField} className="field-input" />
          </div>
          <div>
            <label htmlFor="set-phone" className="field-label">Business Phone</label>
            <input id="set-phone" name="phone" value={form.phone} onChange={handleField} placeholder="+91 ..." className="field-input tabular-nums" />
          </div>
          <div>
            <label htmlFor="set-wa" className="field-label">WhatsApp Number</label>
            <input id="set-wa" name="whatsapp" value={form.whatsapp} onChange={handleField} placeholder="91..." className="field-input tabular-nums" />
          </div>
          <div>
            <label htmlFor="set-email" className="field-label">Email</label>
            <input id="set-email" name="email" type="email" value={form.email} onChange={handleField} placeholder="contact@..." className="field-input" />
          </div>
          <div>
            <label htmlFor="set-landmark" className="field-label">Landmark</label>
            <input id="set-landmark" name="landmark" value={form.landmark} onChange={handleField} className="field-input" />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="set-address" className="field-label">Full Address</label>
            <input id="set-address" name="address" value={form.address} onChange={handleField} className="field-input" />
          </div>
          <div>
            <label htmlFor="set-city" className="field-label">City</label>
            <input id="set-city" name="city" value={form.city} onChange={handleField} className="field-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="set-state" className="field-label">State</label>
              <input id="set-state" name="state" value={form.state} onChange={handleField} className="field-input" />
            </div>
            <div>
              <label htmlFor="set-pin" className="field-label">PIN Code</label>
              <input id="set-pin" name="postal_code" value={form.postal_code} onChange={handleField} className="field-input tabular-nums" />
            </div>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="set-maps" className="field-label">Google Maps URL (https://...)</label>
            <input id="set-maps" name="maps_url" type="url" value={form.maps_url} onChange={handleField} className="field-input text-sm" />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="set-embed" className="field-label">Google Maps Embed iframe src (optional)</label>
            <input id="set-embed" name="maps_embed_url" type="url" value={form.maps_embed_url} onChange={handleField} placeholder="https://www.google.com/maps/embed?..." className="field-input text-sm" />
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
          <h2 className="font-display font-bold text-base text-ink mb-2">Opening Hours</h2>
          <p className="text-xs text-ink-muted mb-4">Leave times blank for days you do not want to display publicly.</p>
          <div className="space-y-2">
            {form.opening_hours.map((row, idx) => (
              <div key={row.day} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border-b border-border/60 pb-2">
                <span className="sm:col-span-3 text-sm font-medium text-ink">{row.day}</span>
                <input
                  type="text"
                  value={row.open}
                  disabled={row.closed}
                  onChange={(e) => handleHourChange(idx, 'open', e.target.value)}
                  placeholder="09:00"
                  aria-label={`${row.day} opening time`}
                  className="sm:col-span-3 field-input py-1.5 text-sm disabled:bg-surface tabular-nums"
                />
                <input
                  type="text"
                  value={row.close}
                  disabled={row.closed}
                  onChange={(e) => handleHourChange(idx, 'close', e.target.value)}
                  placeholder="19:30"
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

      <div className="bg-canvas border border-border p-6 space-y-5">
        <div>
          <h2 className="font-display font-bold text-lg text-ink">Verified Customer Reviews</h2>
          <p className="text-sm text-ink-secondary">
            Add only real, verified feedback copied from actual visits or Google Reviews.
          </p>
        </div>

        <form onSubmit={addReview} className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-5 border-b border-border">
          <input value={reviewForm.customer_name} onChange={(e) => setReviewForm({ ...reviewForm, customer_name: e.target.value })} placeholder="Customer name *" className="field-input text-sm" required />
          <input value={reviewForm.vehicle} onChange={(e) => setReviewForm({ ...reviewForm, vehicle: e.target.value })} placeholder="Vehicle (optional)" className="field-input text-sm" />
          <select value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: e.target.value })} className="field-input text-sm">
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}
          </select>
          <input type="date" value={reviewForm.reviewed_on} onChange={(e) => setReviewForm({ ...reviewForm, reviewed_on: e.target.value })} className="field-input text-sm" />
          <textarea value={reviewForm.comment} onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })} rows={2} placeholder="Verified customer review text *" className="md:col-span-2 field-input text-sm" required />
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input type="checkbox" checked={reviewForm.published} onChange={(e) => setReviewForm({ ...reviewForm, published: e.target.checked })} className="accent-[#b91c1c]" />
            Publish on homepage
          </label>
          <div className="md:text-right">
            <button type="submit" className="btn-secondary py-2 px-4 text-xs">Add Verified Review</button>
          </div>
        </form>

        {reviews.length === 0 ? (
          <p className="text-sm text-ink-muted">No verified reviews added yet.</p>
        ) : (
          <div className="divide-y divide-border">
            {reviews.map((rev) => (
              <div key={rev.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-ink">
                    {rev.customer_name} <span className="text-ink-muted font-normal">({rev.rating}/5)</span>
                  </p>
                  <p className="text-xs text-ink-secondary mt-0.5">{rev.comment}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-xs font-semibold">
                  <button type="button" onClick={() => toggleReview(rev)} className="text-ink hover:text-brand cursor-pointer">
                    {rev.published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button type="button" onClick={() => deleteReview(rev)} className="text-brand hover:underline cursor-pointer">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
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
