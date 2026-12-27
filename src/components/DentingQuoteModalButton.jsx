import { useEffect, useState } from 'react';
import DentingQuoteForm from './DentingQuoteForm.jsx';

export default function DentingQuoteModalButton({
  services = [],
  whatsappNumber = '',
  label = 'Request a Quote',
  className = 'btn-primary',
  sourcePage = 'car-denting-painting-modal',
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="denting-quote-modal-title"
          className="fixed inset-0 z-50 bg-dark/80 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-canvas border border-border my-auto max-h-[92vh] overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="h-[3px] bg-brand w-full" aria-hidden="true" />
            <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4 sticky top-0 bg-canvas z-10">
              <div>
                <p className="text-[0.6875rem] font-display font-semibold uppercase tracking-[0.1em] text-brand">
                  Car Denting &amp; Painting
                </p>
                <h2 id="denting-quote-modal-title" className="font-display font-bold text-lg text-ink">
                  Request a Free Estimate
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-3 py-1.5 border border-border-strong text-xs font-display font-semibold text-ink hover:border-ink cursor-pointer"
              >
                Close (Esc)
              </button>
            </div>

            <div className="p-2 sm:p-3 bg-surface">
              <DentingQuoteForm
                services={services}
                whatsappNumber={whatsappNumber}
                sourcePage={sourcePage}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
