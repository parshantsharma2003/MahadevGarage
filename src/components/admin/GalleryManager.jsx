import { useEffect, useState } from 'react';
import AdminShell from './AdminShell.jsx';
import { extractStoragePath, supabase } from '../../lib/supabase.js';
import { GALLERY_CATEGORIES } from '../../data/business.js';
import { validateGalleryMeta, validateImageFile } from '../../lib/validation.js';
import { optimizeImageForUpload } from '../../lib/imageOptimizer.js';

function GalleryManagerInner({ existingPhotos = [] }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [files, setFiles] = useState([]);
  const [category, setCategory] = useState('Workshop');
  const [defaultDescription, setDefaultDescription] = useState('');
  const [publishOnUpload, setPublishOnUpload] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [importingExisting, setImportingExisting] = useState(false);
  const [progressText, setProgressText] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [activeCategory, setActiveCategory] = useState('All');
  const [busyId, setBusyId] = useState(null);

  const loadImages = async () => {
    setLoading(true);
    setError('');
    const { data, error: fetchError } = await supabase
      .from('gallery')
      .select('id, title, description, image_url, category, sort_order, published, created_at')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (fetchError) {
      setError(`Could not load gallery items: ${fetchError.message}`);
      setLoading(false);
      return;
    }
    setImages(data || []);
    setLoading(false);
  };

  useEffect(() => {
    loadImages();
  }, []);

  const handleBatchUpload = async (event) => {
    event.preventDefault();
    setError('');
    setFeedback('');

    if (!files.length) {
      setError('Select one or more image files to upload.');
      return;
    }

    setUploading(true);
    let successCount = 0;
    const failedMessages = [];

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      setProgressText(`Processing image ${i + 1} of ${files.length}: ${file.name}`);

      const fileCheck = validateImageFile(file);
      if (!fileCheck.valid) {
        failedMessages.push(`${file.name}: ${fileCheck.error}`);
        continue;
      }

      const baseTitle =
        file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .trim()
          .slice(0, 120) || 'Workshop Photograph';

      const optimized = await optimizeImageForUpload(file);
      const token = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const mainPath = `workshop/${token}.${optimized.mainExt}`;

      const { error: mainErr } = await supabase.storage
        .from('garage-gallery')
        .upload(mainPath, optimized.mainBlob, {
          contentType: optimized.mainContentType,
          cacheControl: '31536000',
          upsert: false,
        });

      if (mainErr) {
        failedMessages.push(`${file.name}: ${mainErr.message}`);
        continue;
      }

      const mainUrl = supabase.storage.from('garage-gallery').getPublicUrl(mainPath).data?.publicUrl;

      const { error: insErr } = await supabase.from('gallery').insert([
        {
          title: baseTitle.length >= 2 ? baseTitle : 'Workshop Photo',
          description: defaultDescription.trim().slice(0, 400),
          category,
          image_url: mainUrl,
          published: publishOnUpload,
          sort_order: (images.length + i + 1) * 10,
        },
      ]);

      if (insErr) {
        await supabase.storage.from('garage-gallery').remove([mainPath]);
        failedMessages.push(`${file.name}: ${insErr.message}`);
        continue;
      }

      successCount += 1;
    }

    setUploading(false);
    setProgressText('');
    setFiles([]);
    setDefaultDescription('');
    const fileInput = document.getElementById('gallery-batch-input');
    if (fileInput) fileInput.value = '';

    if (successCount > 0) {
      setFeedback(
        `Uploaded ${successCount} optimized photograph${successCount === 1 ? '' : 's'} to garage-gallery.`
      );
    }
    if (failedMessages.length > 0) {
      setError(`Some files failed: ${failedMessages.join(' | ')}`);
    }
    await loadImages();
  };

  const togglePublish = async (item) => {
    setError('');
    setBusyId(item.id);
    const nextPublished = !item.published;
    const { error: updErr } = await supabase
      .from('gallery')
      .update({ published: nextPublished })
      .eq('id', item.id);
    setBusyId(null);
    if (updErr) {
      setError(`Could not update visibility: ${updErr.message}`);
      return;
    }
    setImages((prev) =>
      prev.map((row) => (row.id === item.id ? { ...row, published: nextPublished } : row))
    );
  };

  const moveOrder = async (idx, direction) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= images.length) return;
    const current = images[idx];
    const swap = images[targetIdx];

    const currentOrder = current.sort_order ?? idx * 10;
    const swapOrder = swap.sort_order ?? targetIdx * 10;
    const newCurrentOrder = currentOrder === swapOrder ? swapOrder + direction : swapOrder;
    const newSwapOrder = currentOrder === swapOrder ? currentOrder - direction : currentOrder;

    setBusyId(current.id);
    const [r1, r2] = await Promise.all([
      supabase.from('gallery').update({ sort_order: newCurrentOrder }).eq('id', current.id),
      supabase.from('gallery').update({ sort_order: newSwapOrder }).eq('id', swap.id),
    ]);
    setBusyId(null);

    if (r1.error || r2.error) {
      setError(`Could not update sort order: ${(r1.error || r2.error).message}`);
      return;
    }

    setImages((prev) => {
      const next = prev.map((row) => {
        if (row.id === current.id) return { ...row, sort_order: newCurrentOrder };
        if (row.id === swap.id) return { ...row, sort_order: newSwapOrder };
        return row;
      });
      next.sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100));
      return next;
    });
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditDraft({
      title: item.title,
      description: item.description || '',
      category: item.category || 'Workshop',
      sort_order: item.sort_order ?? 100,
      published: Boolean(item.published),
    });
  };

  const saveEdit = async (id) => {
    setError('');
    const check = validateGalleryMeta({ ...editDraft, alt_text: editDraft.title });
    if (!check.valid) {
      setError(Object.values(check.errors).join(' '));
      return;
    }

    const updatedFields = {
      title: check.data.title,
      description: check.data.description,
      category: check.data.category,
      sort_order: check.data.sort_order,
      published: check.data.published,
    };

    setBusyId(id);
    const { error: updError } = await supabase
      .from('gallery')
      .update(updatedFields)
      .eq('id', id);
    setBusyId(null);

    if (updError) {
      setError(`Could not update photo: ${updError.message}`);
      return;
    }

    setImages((prev) => {
      const next = prev.map((row) => (row.id === id ? { ...row, ...updatedFields } : row));
      next.sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100));
      return next;
    });
    setEditingId(null);
    setEditDraft(null);
    setFeedback('Photograph details saved.');
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.title}" permanently from garage-gallery storage?`)) return;
    setError('');
    setBusyId(item.id);

    const { error: delError } = await supabase.from('gallery').delete().eq('id', item.id);
    if (delError) {
      setBusyId(null);
      setError(`Could not delete record: ${delError.message}`);
      return;
    }

    const storagePath = extractStoragePath(item.image_url, 'garage-gallery');
    if (storagePath) {
      const { error: rmError } = await supabase.storage.from('garage-gallery').remove([storagePath]);
      if (rmError) {
        setBusyId(null);
        setImages((prev) => prev.filter((row) => row.id !== item.id));
        setError(`Record deleted, but storage file could not be removed: ${rmError.message}`);
        return;
      }
    }

    setBusyId(null);
    setImages((prev) => prev.filter((row) => row.id !== item.id));
    setFeedback(`Deleted "${item.title}" and its storage file.`);
  };

  const handleImportExisting = async () => {
    if (!existingPhotos.length) return;
    if (
      !window.confirm(
        `Import all ${existingPhotos.length} existing workshop photographs into Supabase Storage (garage-gallery) and public.gallery?`
      )
    ) {
      return;
    }

    setError('');
    setFeedback('');
    setImportingExisting(true);

    const existingTitles = new Set(
      images.map((item) => (item.title || '').trim().toLowerCase())
    );
    let successCount = 0;
    const failedMessages = [];

    for (let i = 0; i < existingPhotos.length; i += 1) {
      const photo = existingPhotos[i];
      if (existingTitles.has((photo.title || '').trim().toLowerCase())) {
        continue;
      }

      setProgressText(`Importing ${i + 1} of ${existingPhotos.length}: ${photo.title}`);

      try {
        const response = await fetch(photo.src);
        if (!response.ok) {
          failedMessages.push(`${photo.title}: HTTP ${response.status}`);
          continue;
        }
        const blob = await response.blob();
        const contentType = blob.type || 'image/webp';
        const ext = contentType === 'image/jpeg' ? 'jpg' : contentType === 'image/png' ? 'png' : 'webp';
        const token = `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`;
        const mainPath = `workshop/${token}.${ext}`;

        const { error: upErr } = await supabase.storage
          .from('garage-gallery')
          .upload(mainPath, blob, {
            contentType,
            cacheControl: '31536000',
            upsert: false,
          });

        if (upErr) {
          failedMessages.push(`${photo.title}: ${upErr.message}`);
          continue;
        }

        const mainUrl = supabase.storage.from('garage-gallery').getPublicUrl(mainPath).data?.publicUrl;

        const { error: insErr } = await supabase.from('gallery').insert([
          {
            title: photo.title.slice(0, 120),
            description: (photo.description || '').slice(0, 400),
            category: photo.category || 'Workshop',
            image_url: mainUrl,
            published: true,
            sort_order: photo.sort_order ?? (i + 1) * 10,
          },
        ]);

        if (insErr) {
          await supabase.storage.from('garage-gallery').remove([mainPath]);
          failedMessages.push(`${photo.title}: ${insErr.message}`);
          continue;
        }

        successCount += 1;
      } catch (err) {
        failedMessages.push(`${photo.title}: ${err?.message || 'Network error'}`);
      }
    }

    setImportingExisting(false);
    setProgressText('');

    if (successCount > 0) {
      setFeedback(
        `Imported ${successCount} workshop photograph${successCount === 1 ? '' : 's'} into garage-gallery and public.gallery.`
      );
    }
    if (failedMessages.length > 0) {
      setError(`Some photos failed to import: ${failedMessages.slice(0, 5).join(' | ')}`);
    }
    await loadImages();
  };

  const publishedCount = images.filter((i) => i.published).length;
  const categoriesInUse = ['All', ...Array.from(new Set(images.map((i) => i.category || 'Workshop')))];
  const visibleImages =
    activeCategory === 'All'
      ? images
      : images.filter((i) => (i.category || 'Workshop') === activeCategory);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-ink-secondary max-w-3xl">
          {images.length > 0
            ? `${images.length} total • ${publishedCount} published • ${images.length - publishedCount} hidden in garage-gallery`
            : 'Upload single or multiple genuine workshop photographs (JPEG, PNG, WebP, or AVIF, max 5 MB each) to the garage-gallery bucket.'}
        </p>
        {images.length > 0 && (
          <button
            type="button"
            onClick={loadImages}
            disabled={loading}
            className="btn-secondary py-2 px-3 text-xs"
          >
            Refresh
          </button>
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

      <form onSubmit={handleBatchUpload} className="bg-canvas border border-border p-6 space-y-4">
        <h2 className="font-display font-bold text-base text-ink border-b border-border pb-3">
          Upload Photographs (Single or Multiple)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="gallery-batch-input" className="field-label">Select Image Files *</label>
            <input
              id="gallery-batch-input"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
              className="field-input text-sm"
            />
            {files.length > 0 && (
              <p className="mt-1.5 text-xs text-ink-secondary">
                {files.length} file{files.length === 1 ? '' : 's'} selected. Titles default from filenames and can be edited below.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="gal-cat" className="field-label">Category</label>
            <select id="gal-cat" value={category} onChange={(e) => setCategory(e.target.value)} className="field-input">
              {GALLERY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="gal-desc-default" className="field-label">Shared Description (optional)</label>
            <input
              id="gal-desc-default"
              value={defaultDescription}
              onChange={(e) => setDefaultDescription(e.target.value)}
              placeholder="e.g. Service bay at Mahadev Garage"
              className="field-input"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
          <input type="checkbox" checked={publishOnUpload} onChange={(e) => setPublishOnUpload(e.target.checked)} className="w-4 h-4 accent-[#b91c1c]" />
          Publish immediately on public gallery page
        </label>

        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={uploading} className="btn-primary disabled:opacity-60">
            {uploading ? 'Uploading...' : 'Upload & Optimize'}
          </button>
          {progressText && <span className="text-xs text-ink-secondary">{progressText}</span>}
        </div>
      </form>

      {loading ? (
        <div className="p-8 bg-canvas border border-border text-sm text-ink-muted">Loading gallery photos...</div>
      ) : images.length === 0 ? (
        <div className="p-8 bg-canvas border border-border text-sm text-ink-secondary space-y-4">
          <p>
            No photographs uploaded to <code className="bg-surface px-1 border border-border text-xs">public.gallery</code> yet.
            The {existingPhotos.length || 37} workshop photographs currently shown on the public{' '}
            <code className="bg-surface px-1 border border-border text-xs">/gallery</code> page are bundled statically until uploaded or imported into Supabase Storage.
          </p>
          {existingPhotos.length > 0 && (
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleImportExisting}
                disabled={importingExisting || uploading}
                className="btn-primary py-2 px-4 text-xs disabled:opacity-60"
              >
                {importingExisting
                  ? 'Importing Photos...'
                  : `Import ${existingPhotos.length} Existing Gallery Photos`}
              </button>
              {importingExisting && progressText && (
                <span className="text-xs text-ink-muted">{progressText}</span>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {categoriesInUse.length > 2 && (
            <div className="flex flex-wrap gap-2 border-b border-border pb-3">
              {categoriesInUse.map((cat) => {
                const count =
                  cat === 'All'
                    ? images.length
                    : images.filter((i) => (i.category || 'Workshop') === cat).length;
                const isSelected = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-display font-semibold border cursor-pointer rounded-[2px] ${
                      isSelected
                        ? 'bg-ink text-white border-ink'
                        : 'bg-canvas text-ink-secondary border-border-strong hover:border-ink hover:text-ink'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleImages.map((item, idx) => (
              <div
                key={item.id}
                className={`bg-canvas border border-border flex flex-col ${
                  busyId === item.id ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <div className="relative aspect-[4/3] bg-surface overflow-hidden">
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 bg-canvas/90 border border-border text-[0.65rem] font-display font-bold tabular-nums text-ink">
                    #{idx + 1} (order {item.sort_order})
                  </span>
                </div>

                {editingId === item.id && editDraft ? (
                  <div className="p-4 space-y-2.5 text-sm">
                    <input value={editDraft.title} onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })} className="field-input py-1.5 text-sm" placeholder="Title *" />
                    <textarea value={editDraft.description} onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })} rows={2} className="field-input py-1.5 text-sm" placeholder="Description" />
                    <div className="flex gap-2">
                      <select value={editDraft.category} onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value })} className="field-input py-1.5 text-sm">
                        {GALLERY_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                      </select>
                      <input type="number" min="0" value={editDraft.sort_order} onChange={(e) => setEditDraft({ ...editDraft, sort_order: e.target.value })} className="field-input py-1.5 text-sm w-20 tabular-nums" />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <input type="checkbox" checked={editDraft.published} onChange={(e) => setEditDraft({ ...editDraft, published: e.target.checked })} className="accent-[#b91c1c]" />
                      Published
                    </label>
                    <div className="flex gap-2 pt-1">
                      <button type="button" onClick={() => saveEdit(item.id)} className="btn-primary py-1.5 px-3 text-xs">Save</button>
                      <button type="button" onClick={() => setEditingId(null)} className="btn-secondary py-1.5 px-3 text-xs">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[0.6875rem] font-display uppercase tracking-[0.08em] text-brand font-semibold">
                          {item.category}
                        </span>
                        <button
                          type="button"
                          onClick={() => togglePublish(item)}
                          className={`text-[0.65rem] font-display font-semibold uppercase px-2 py-0.5 border cursor-pointer ${
                            item.published
                              ? 'bg-[#f1f8f4] border-[#15803d] text-[#14532d]'
                              : 'bg-surface border-border-strong text-ink-muted'
                          }`}
                        >
                          {item.published ? 'Published' : 'Hidden'}
                        </button>
                      </div>
                      <p className="font-semibold text-ink mt-1.5">{item.title}</p>
                      {item.description && <p className="text-xs text-ink-secondary mt-1">{item.description}</p>}
                    </div>

                    <div className="pt-3 border-t border-border flex items-center justify-between text-xs font-semibold">
                      <div className="flex items-center gap-2">
                        {activeCategory === 'All' ? (
                          <>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveOrder(idx, -1)}
                              className="px-2 py-0.5 border border-border-strong text-ink disabled:opacity-40 cursor-pointer"
                              aria-label={`Move ${item.title} earlier`}
                            >
                              &uarr;
                            </button>
                            <button
                              type="button"
                              disabled={idx === visibleImages.length - 1}
                              onClick={() => moveOrder(idx, 1)}
                              className="px-2 py-0.5 border border-border-strong text-ink disabled:opacity-40 cursor-pointer"
                              aria-label={`Move ${item.title} later`}
                            >
                              &darr;
                            </button>
                          </>
                        ) : (
                          <span className="text-[0.65rem] font-normal text-ink-muted">
                            Switch to All to reorder
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <button type="button" onClick={() => startEdit(item)} className="text-ink hover:text-brand cursor-pointer">Edit</button>
                        <button type="button" onClick={() => handleDelete(item)} className="text-brand hover:underline cursor-pointer">Delete</button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function GalleryManager({ existingPhotos = [] }) {
  return (
    <AdminShell active="gallery" title="Gallery Management">
      <GalleryManagerInner existingPhotos={existingPhotos} />
    </AdminShell>
  );
}
