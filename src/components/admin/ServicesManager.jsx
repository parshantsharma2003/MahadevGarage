import { useEffect, useState } from 'react';
import AdminShell from './AdminShell.jsx';
import { extractStoragePath, supabase } from '../../lib/supabase.js';
import { DEFAULT_SERVICES } from '../../data/business.js';
import { formatPriceMeta, slugify } from '../../lib/format.js';
import { validateImageFile, validateService } from '../../lib/validation.js';
import { optimizeImageForUpload } from '../../lib/imageOptimizer.js';

const EMPTY_FORM = {
  id: null,
  name: '',
  slug: '',
  description: '',
  price: '',
  price_label: 'Starting from',
  featuresText: '',
  image_url: '',
  seo_title: '',
  seo_description: '',
  published: true,
};

function toLiveServicePayload(validated) {
  return {
    name: validated.name,
    slug: validated.slug,
    description: validated.description,
    price: validated.price,
    price_label: validated.price_label,
    features: validated.features,
    image_url: validated.image_url,
    seo_title: validated.seo_title,
    seo_description: validated.seo_description,
    published: validated.published,
  };
}

function ServicesManagerInner() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [originalImageUrl, setOriginalImageUrl] = useState('');

  const loadServices = async () => {
    setLoading(true);
    setError('');
    const { data, error: fetchError } = await supabase
      .from('services')
      .select(
        'id, name, slug, description, price, price_label, features, image_url, seo_title, seo_description, published, created_at, updated_at'
      )
      .order('created_at', { ascending: true })
      .order('name', { ascending: true });

    if (fetchError) {
      setError(`Could not load services: ${fetchError.message}`);
      setLoading(false);
      return;
    }
    setServices(data || []);
    setLoading(false);
  };

  useEffect(() => {
    loadServices();
  }, []);

  const openNew = () => {
    setForm({ ...EMPTY_FORM });
    setOriginalImageUrl('');
    setFieldErrors({});
    setSlugTouched(false);
    setFeedback('');
    setEditing(true);
  };

  const openEdit = (service) => {
    setForm({
      id: service.id,
      name: service.name || '',
      slug: service.slug || '',
      description: service.description || '',
      price: service.price ?? '',
      price_label: service.price_label || '',
      featuresText: Array.isArray(service.features) ? service.features.join('\n') : '',
      image_url: service.image_url || '',
      seo_title: service.seo_title || '',
      seo_description: service.seo_description || '',
      published: Boolean(service.published),
    });
    setOriginalImageUrl(service.image_url || '');
    setFieldErrors({});
    setSlugTouched(true);
    setFeedback('');
    setEditing(true);
  };

  const handleField = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((prev) => {
      const next = { ...prev, [name]: type === 'checkbox' ? checked : value };
      if (name === 'name' && !slugTouched && !prev.id) {
        next.slug = slugify(value);
      }
      return next;
    });
    if (name === 'slug') setSlugTouched(true);
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleServiceImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setFeedback('');

    const check = validateImageFile(file);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setUploadingImage(true);
    try {
      const optimized = await optimizeImageForUpload(file);
      const storagePath = `services/${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${optimized.mainExt}`;
      const { error: uploadError } = await supabase.storage
        .from('service-images')
        .upload(storagePath, optimized.mainBlob, {
          contentType: optimized.mainContentType,
          cacheControl: '31536000',
          upsert: false,
        });

      if (uploadError) {
        setError(`Service image upload failed: ${uploadError.message}`);
        return;
      }

      const { data: urlData } = supabase.storage.from('service-images').getPublicUrl(storagePath);
      if (urlData?.publicUrl) {
        setForm((prev) => ({
          ...prev,
          image_url: urlData.publicUrl,
        }));
        setFeedback('Service image uploaded to service-images bucket. Click Save Service to apply.');
      }
    } finally {
      setUploadingImage(false);
      event.target.value = '';
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');
    setFeedback('');
    const result = validateService(form);
    if (!result.valid) {
      setFieldErrors(result.errors);
      setError('Please fix the highlighted validation errors.');
      return;
    }

    const payload = toLiveServicePayload(result.data);
    setSaving(true);
    const query = form.id
      ? supabase.from('services').update(payload).eq('id', form.id)
      : supabase.from('services').insert([payload]);

    const { error: saveError } = await query;
    setSaving(false);

    if (saveError) {
      setError(
        saveError.code === '23505'
          ? 'A service with this URL slug already exists. Choose a unique slug.'
          : `Failed to save service: ${saveError.message}`
      );
      return;
    }

    setFeedback(form.id ? 'Service updated successfully.' : 'New service added successfully.');

    // Clean up replaced storage file in service-images so orphans do not accumulate
    if (originalImageUrl && originalImageUrl !== (payload.image_url || '')) {
      const oldPath = extractStoragePath(originalImageUrl, 'service-images');
      if (oldPath) {
        await supabase.storage.from('service-images').remove([oldPath]);
      }
    }

    setOriginalImageUrl('');
    setEditing(false);
    await loadServices();
  };

  const togglePublish = async (service) => {
    setError('');
    const nextPublished = !service.published;
    const { error: updError } = await supabase
      .from('services')
      .update({ published: nextPublished })
      .eq('id', service.id);

    if (updError) {
      setError(`Could not update visibility: ${updError.message}`);
      return;
    }
    setServices((prev) =>
      prev.map((row) => (row.id === service.id ? { ...row, published: nextPublished } : row))
    );
    setFeedback(`"${service.name}" is now ${nextPublished ? 'published' : 'unpublished'}.`);
  };

  const handleDelete = async (service) => {
    if (!window.confirm(`Delete "${service.name}" permanently? This action cannot be undone.`)) return;
    setError('');
    const { error: delError } = await supabase.from('services').delete().eq('id', service.id);
    if (delError) {
      setError(`Could not delete service: ${delError.message}`);
      return;
    }
    const storagePath = extractStoragePath(service.image_url, 'service-images');
    if (storagePath) {
      await supabase.storage.from('service-images').remove([storagePath]);
    }
    setServices((prev) => prev.filter((row) => row.id !== service.id));
    setFeedback(`Deleted "${service.name}".`);
  };

  const handleImportDefaults = async () => {
    if (!window.confirm(`Import all ${DEFAULT_SERVICES.length} existing website services into public.services?`)) return;
    setError('');
    setFeedback('');
    setImporting(true);

    const rows = DEFAULT_SERVICES.map((svc) => ({
      name: svc.name,
      slug: svc.slug,
      description: svc.description,
      price: svc.price,
      price_label: svc.price_label,
      features: Array.isArray(svc.features) ? svc.features : [],
      image_url: svc.image_url || null,
      seo_title: svc.seo_title || '',
      seo_description: svc.seo_description || '',
      published: true,
    }));

    const { error: importError } = await supabase
      .from('services')
      .upsert(rows, { onConflict: 'slug', ignoreDuplicates: true });

    setImporting(false);

    if (importError) {
      setError(`Could not import services: ${importError.message}`);
      return;
    }

    setFeedback(`Imported ${rows.length} services into public.services. You can now edit prices, descriptions, photos, and visibility here.`);
    await loadServices();
  };

  const existingSlugs = new Set(services.map((s) => s.slug));
  const missingDefaultsCount = DEFAULT_SERVICES.filter((d) => !existingSlugs.has(d.slug)).length;
  const publishedCount = services.filter((s) => s.published).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-ink-secondary max-w-2xl">
          {services.length > 0
            ? `${services.length} total • ${publishedCount} published • ${services.length - publishedCount} hidden`
            : 'Manage services, prices, SEO metadata, and images in public.services.'}
        </p>
        {!editing && (
          <div className="flex flex-wrap gap-2">
            {services.length > 0 && missingDefaultsCount > 0 && (
              <button
                type="button"
                onClick={handleImportDefaults}
                disabled={importing}
                className="btn-secondary py-2 px-3.5 text-xs disabled:opacity-60"
              >
                {importing ? 'Importing...' : `Import Missing (${missingDefaultsCount})`}
              </button>
            )}
            <button type="button" onClick={openNew} className="btn-primary">
              + Add Service
            </button>
          </div>
        )}
      </div>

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

      {editing ? (
        <form onSubmit={handleSave} className="bg-canvas border border-border p-6 space-y-6" noValidate>
          <div className="flex items-center justify-between border-b border-border pb-4">
            <h2 className="font-display font-bold text-lg text-ink">
              {form.id ? `Edit Service: ${form.name}` : 'Add New Service'}
            </h2>
            <button type="button" onClick={() => setEditing(false)} className="text-sm text-ink-secondary hover:text-ink cursor-pointer">
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="svc-name" className="field-label">Service Name *</label>
              <input id="svc-name" name="name" value={form.name} onChange={handleField} className="field-input" required />
              {fieldErrors.name && <p className="text-xs text-brand mt-1">{fieldErrors.name}</p>}
            </div>

            <div>
              <label htmlFor="svc-slug" className="field-label">URL Slug *</label>
              <input id="svc-slug" name="slug" value={form.slug} onChange={handleField} className="field-input font-mono text-sm" required />
              {fieldErrors.slug && <p className="text-xs text-brand mt-1">{fieldErrors.slug}</p>}
            </div>

            <div>
              <label htmlFor="svc-price" className="field-label">Price (₹)</label>
              <input
                id="svc-price"
                name="price"
                type="number"
                min="0"
                step="1"
                value={form.price}
                onChange={handleField}
                placeholder="Blank = Get a Free Estimate / inspection"
                className="field-input tabular-nums"
              />
              {fieldErrors.price && <p className="text-xs text-brand mt-1">{fieldErrors.price}</p>}
            </div>

            <div>
              <label htmlFor="svc-price-label" className="field-label">Price Label</label>
              <input
                id="svc-price-label"
                name="price_label"
                value={form.price_label}
                onChange={handleField}
                placeholder="Starting from / Price: Get a Free Estimate"
                className="field-input"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="svc-desc" className="field-label">Description *</label>
              <textarea id="svc-desc" name="description" rows={3} value={form.description} onChange={handleField} className="field-input" />
              {fieldErrors.description && <p className="text-xs text-brand mt-1">{fieldErrors.description}</p>}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="svc-features" className="field-label">Features (one per line)</label>
              <textarea id="svc-features" name="featuresText" rows={6} value={form.featuresText} onChange={handleField} className="field-input text-sm" />
            </div>
          </div>

          <div className="pt-5 border-t border-border space-y-4">
            <h3 className="font-display font-bold text-sm uppercase tracking-[0.06em] text-ink">
              Main Service Photograph (service-images bucket)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <div className="space-y-3">
                <div>
                  <label htmlFor="svc-upload" className="field-label">Upload Photograph (JPEG/PNG/WebP/AVIF, max 5 MB)</label>
                  <input
                    id="svc-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    disabled={uploadingImage}
                    onChange={handleServiceImageUpload}
                    className="field-input text-sm"
                  />
                  {uploadingImage && <p className="text-xs text-ink-muted mt-1">Optimizing &amp; uploading image...</p>}
                </div>

                <div>
                  <label htmlFor="svc-img-url" className="field-label">Image HTTPS URL</label>
                  <input id="svc-img-url" name="image_url" type="url" value={form.image_url} onChange={handleField} placeholder="https://..." className="field-input text-sm" />
                  {fieldErrors.image_url && <p className="text-xs text-brand mt-1">{fieldErrors.image_url}</p>}
                </div>
              </div>

              <div>
                {form.image_url ? (
                  <div className="border border-border bg-surface">
                    <img src={form.image_url} alt={form.name} className="w-full aspect-[4/3] object-cover" />
                    <div className="p-2 flex justify-between items-center text-xs bg-canvas border-t border-border">
                      <span className="text-ink-muted">Uploaded image preview</span>
                      <button type="button" onClick={() => setForm((p) => ({ ...p, image_url: '' }))} className="text-brand font-semibold cursor-pointer">
                        Clear URL
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="border border-dashed border-border-strong bg-surface p-8 text-center text-xs text-ink-muted">
                    No uploaded photo set. Public pages will fall back to the built-in workshop image if available.
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-border space-y-4">
            <h3 className="font-display font-bold text-sm uppercase tracking-[0.06em] text-ink">
              SEO Metadata
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="svc-seo-title" className="field-label">SEO Title (max 120 chars)</label>
                <input id="svc-seo-title" name="seo_title" maxLength={120} value={form.seo_title} onChange={handleField} placeholder="Auto-generated if blank" className="field-input text-sm" />
              </div>
              <div>
                <label htmlFor="svc-seo-desc" className="field-label">SEO Description (max 320 chars)</label>
                <textarea id="svc-seo-desc" name="seo_description" rows={2} maxLength={320} value={form.seo_description} onChange={handleField} placeholder="Auto-generated if blank" className="field-input text-sm" />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-3 border-t border-border">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
              <input type="checkbox" name="published" checked={form.published} onChange={handleField} className="w-4 h-4 accent-[#b91c1c]" />
              Published (visible on public website)
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button type="submit" disabled={saving || uploadingImage} className="btn-primary disabled:opacity-60">
              {saving ? 'Saving...' : 'Save Service'}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="btn-secondary">
              Cancel
            </button>
          </div>
        </form>
      ) : loading ? (
        <div className="p-8 bg-canvas border border-border text-sm text-ink-muted">Loading services...</div>
      ) : (
        <div className="overflow-x-auto bg-canvas border border-border">
          <table className="w-full text-left border-collapse min-w-[660px]">
            <thead>
              <tr className="border-b-2 border-ink bg-surface text-xs font-display uppercase tracking-[0.07em] text-ink">
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {services.map((service) => {
                const price = formatPriceMeta(service);
                return (
                  <tr key={service.id} className="hover:bg-surface/60">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        {service.image_url ? (
                          <img
                            src={service.image_url}
                            alt=""
                            loading="lazy"
                            className="w-12 h-9 object-cover border border-border bg-surface shrink-0"
                          />
                        ) : (
                          <span className="w-12 h-9 border border-dashed border-border-strong bg-surface shrink-0 flex items-center justify-center text-[0.6rem] text-ink-muted uppercase">
                            None
                          </span>
                        )}
                        <div>
                          <p className="font-semibold text-ink">{service.name}</p>
                          <p className="text-xs text-ink-muted">
                            {service.slug === 'car-denting-painting' ? '/car-denting-painting-gohana' : `/services/${service.slug}`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-display font-bold text-ink tabular-nums">
                      {price.value}
                      <span className="block text-[0.7rem] font-normal text-ink-muted">{price.label}</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => togglePublish(service)}
                        className={`px-2.5 py-1 text-xs font-display font-semibold uppercase tracking-wide border cursor-pointer ${
                          service.published
                            ? 'bg-[#f1f8f4] border-[#15803d] text-[#14532d]'
                            : 'bg-surface border-border-strong text-ink-muted'
                        }`}
                      >
                        {service.published ? 'Published' : 'Unpublished'}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right space-x-3 whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(service)} className="text-ink font-semibold hover:text-brand cursor-pointer">
                        Edit
                      </button>
                      <button type="button" onClick={() => handleDelete(service)} className="text-brand font-semibold hover:underline cursor-pointer">
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
              {services.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-ink-secondary space-y-4">
                    <p>
                      No services found in <code className="bg-surface px-1 border border-border text-xs">public.services</code> yet.
                      The public website currently displays the 6 built-in baseline services until you save them in Supabase.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={handleImportDefaults}
                        disabled={importing}
                        className="btn-primary py-2 px-4 text-xs disabled:opacity-60"
                      >
                        {importing ? 'Importing...' : `Import ${DEFAULT_SERVICES.length} Existing Services`}
                      </button>
                      <button type="button" onClick={openNew} className="btn-secondary py-2 px-4 text-xs">
                        + Add Blank Service
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function ServicesManager() {
  return (
    <AdminShell active="services" title="Services & Pricing">
      <ServicesManagerInner />
    </AdminShell>
  );
}
