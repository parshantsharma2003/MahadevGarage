import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

export default function GalleryGrid({ initialItems = [] }) {
  const [items, setItems] = useState(initialItems);
  const [activeCategory, setActiveCategory] = useState('All');
  const [lightboxIndex, setLightboxIndex] = useState(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let cancelled = false;

    (async () => {
      const { data, error } = await supabase
        .from('gallery')
        .select('id, title, description, alt_text, image_url, thumb_url, category, sort_order, created_at')
        .eq('published', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (cancelled || error || !data || data.length === 0) return;

      const remoteItems = data.map((row) => ({
        id: row.id,
        title: row.title,
        alt_text: row.alt_text || row.title,
        description: row.description || '',
        category: row.category || 'Workshop',
        src: row.image_url,
        thumb: row.thumb_url || row.image_url,
        width: 1200,
        height: 900,
        source: 'supabase',
      }));

      setItems(remoteItems);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const categories = ['All', ...Array.from(new Set(items.map((item) => item.category)))];
  const filtered =
    activeCategory === 'All'
      ? items
      : items.filter((item) => item.category === activeCategory);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setLightboxIndex(null);
      if (event.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      }
      if (event.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + filtered.length) % filtered.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filtered.length]);

  const activePhoto = lightboxIndex !== null ? filtered[lightboxIndex] : null;
  const hasRealPhotos = items.some((item) => item.source === 'supabase' || item.source === 'real');

  return (
    <div>
      {!hasRealPhotos && (
        <div className="mb-6 p-4 bg-surface border border-border border-l-3 border-l-brand text-sm text-ink-secondary">
          <strong className="text-ink font-semibold">Temporary preview gallery:</strong> These representative workshop images are placeholders until genuine photographs of Mahadev Mechanical Car Garage are uploaded to the <code className="bg-canvas px-1 border border-border text-xs">garage-gallery</code> bucket.
        </div>
      )}

      <div
        role="tablist"
        aria-label="Filter workshop photographs"
        className="flex flex-wrap gap-2 mb-8 border-b border-border pb-4"
      >
        {categories.map((category) => {
          const isSelected = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setActiveCategory(category);
                setLightboxIndex(null);
              }}
              className={`px-4 py-2 text-[0.8125rem] font-display font-semibold tracking-[0.02em] border transition-colors cursor-pointer rounded-[2px] ${
                isSelected
                  ? 'bg-ink text-white border-ink'
                  : 'bg-canvas text-ink-secondary border-border-strong hover:border-ink hover:text-ink'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((item, idx) => (
          <figure key={item.id} className="group border border-border bg-canvas flex flex-col">
            <button
              type="button"
              onClick={() => setLightboxIndex(idx)}
              className="relative overflow-hidden aspect-[4/3] w-full bg-surface cursor-zoom-in block p-0 border-0 text-left"
              aria-label={`View larger image: ${item.title}`}
            >
              <img
                src={item.thumb || item.src}
                alt={item.alt_text}
                width={item.width || 1200}
                height={item.height || 900}
                loading={idx < 3 ? 'eager' : 'lazy'}
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              {item.source === 'local' && (
                <span className="absolute top-2.5 left-2.5 bg-dark/80 text-white text-[0.625rem] font-display font-semibold uppercase tracking-[0.08em] px-2 py-0.5">
                  Temporary Placeholder
                </span>
              )}
            </button>
            <figcaption className="p-4 flex flex-col gap-1 border-t border-border">
              <span className="text-[0.6875rem] font-display font-semibold uppercase tracking-[0.1em] text-brand">
                {item.category}
              </span>
              <span className="font-display font-semibold text-[0.95rem] text-ink">
                {item.title}
              </span>
              {item.description && (
                <span className="text-[0.8125rem] text-ink-secondary leading-snug mt-0.5">
                  {item.description}
                </span>
              )}
            </figcaption>
          </figure>
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="py-12 text-center text-ink-muted border border-border bg-surface">
          No photographs available in this category yet.
        </p>
      )}

      {activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          className="fixed inset-0 z-50 bg-dark/92 flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-5xl w-full bg-dark border border-dark-border"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-dark-border text-dark-text">
              <div className="min-w-0 pr-4">
                <p className="text-[0.7rem] font-display uppercase tracking-[0.1em] text-brand font-semibold">
                  {activePhoto.category}
                </p>
                <p className="font-display font-semibold text-sm sm:text-base text-white truncate">
                  {activePhoto.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                className="px-3 py-1.5 border border-dark-border text-white text-xs font-display uppercase tracking-wider hover:bg-dark-surface cursor-pointer"
                aria-label="Close image viewer"
              >
                Close (Esc)
              </button>
            </div>

            <div className="bg-black flex items-center justify-center max-h-[72vh] overflow-hidden">
              <img
                src={activePhoto.src}
                alt={activePhoto.alt_text}
                className="max-h-[72vh] w-auto object-contain"
              />
            </div>

            <div className="px-4 py-3 border-t border-dark-border flex flex-wrap items-center justify-between gap-3 text-sm text-dark-muted">
              <p className="max-w-2xl">{activePhoto.description || activePhoto.alt_text}</p>
              {filtered.length > 1 && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex - 1 + filtered.length) % filtered.length)
                    }
                    className="px-3 py-1.5 border border-dark-border text-white text-xs font-display cursor-pointer hover:bg-dark-surface"
                  >
                    Previous
                  </button>
                  <span className="text-xs tabular-nums px-1">
                    {lightboxIndex + 1} / {filtered.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex((lightboxIndex + 1) % filtered.length)}
                    className="px-3 py-1.5 border border-dark-border text-white text-xs font-display cursor-pointer hover:bg-dark-surface"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
