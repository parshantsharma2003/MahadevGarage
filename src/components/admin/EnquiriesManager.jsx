import { useEffect, useMemo, useState } from 'react';
import AdminShell from './AdminShell.jsx';
import { supabase } from '../../lib/supabase.js';
import { ENQUIRY_STATUSES } from '../../data/business.js';
import { buildTelHref, buildWhatsAppHref, formatDisplayDate, formatDisplayDateTime } from '../../lib/format.js';
import { csvEscape } from '../../lib/validation.js';

function EnquiriesManagerInner() {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [signedPhotos, setSignedPhotos] = useState([]);
  const [savingId, setSavingId] = useState(null);

  const loadEnquiries = async () => {
    setLoading(true);
    setError('');
    const { data, error: fetchError } = await supabase
      .from('enquiries')
      .select('*')
      .order('created_at', { ascending: false });

    if (fetchError) {
      setError('Could not load enquiries. Verify your profile has role = admin in public.profiles.');
      setLoading(false);
      return;
    }

    setEnquiries(data || []);
    setLoading(false);
  };

  useEffect(() => {
    loadEnquiries();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return enquiries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!query) return true;
      return (
        (item.customer_name || '').toLowerCase().includes(query) ||
        (item.phone || '').toLowerCase().includes(query) ||
        (item.car_model || '').toLowerCase().includes(query) ||
        (item.service_name || '').toLowerCase().includes(query) ||
        (item.damage_type || '').toLowerCase().includes(query) ||
        (item.message || '').toLowerCase().includes(query)
      );
    });
  }, [enquiries, statusFilter, search]);

  const selected = enquiries.find((e) => e.id === selectedId) || null;

  const openDetails = async (item) => {
    setSelectedId(item.id);
    setNotesDraft(item.admin_notes || '');
    setSignedPhotos([]);
    setFeedback('');

    const photoPaths = Array.isArray(item.damage_photos) ? item.damage_photos : [];
    if (photoPaths.length > 0 && supabase) {
      const results = await Promise.all(
        photoPaths.map(async (path) => {
          const { data } = await supabase.storage
            .from('enquiry-photos')
            .createSignedUrl(path, 300);
          return data?.signedUrl ? { path, url: data.signedUrl } : null;
        })
      );
      setSignedPhotos(results.filter(Boolean));
    }
  };

  const updateStatus = async (item, newStatus) => {
    setSavingId(item.id);
    setError('');
    const { error: updError } = await supabase
      .from('enquiries')
      .update({ status: newStatus })
      .eq('id', item.id);
    setSavingId(null);

    if (updError) {
      setError(`Could not update status: ${updError.message}`);
      return;
    }
    const label = ENQUIRY_STATUSES.find((s) => s.value === newStatus)?.label || newStatus;
    setFeedback(`Updated ${item.customer_name}'s status to "${label}".`);
    await loadEnquiries();
  };

  const saveNotes = async () => {
    if (!selected) return;
    setSavingId(selected.id);
    setError('');
    const { error: updError } = await supabase
      .from('enquiries')
      .update({ admin_notes: notesDraft.trim() })
      .eq('id', selected.id);
    setSavingId(null);

    if (updError) {
      setError(`Could not save notes: ${updError.message}`);
      return;
    }
    setFeedback('Admin notes saved.');
    await loadEnquiries();
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete enquiry from ${item.customer_name}? This cannot be undone.`)) return;
    setError('');
    const { error: delError } = await supabase.from('enquiries').delete().eq('id', item.id);
    if (delError) {
      setError(`Could not delete enquiry: ${delError.message}`);
      return;
    }
    const photoPaths = Array.isArray(item.damage_photos) ? item.damage_photos : [];
    if (photoPaths.length > 0) {
      await supabase.storage.from('enquiry-photos').remove(photoPaths);
    }
    if (selectedId === item.id) {
      setSelectedId(null);
      setSignedPhotos([]);
    }
    setFeedback(`Deleted enquiry from ${item.customer_name}.`);
    await loadEnquiries();
  };

  const exportCsv = () => {
    const header = [
      'Submission Date',
      'Customer Name',
      'Phone Number',
      'Car Model',
      'Required Service',
      'Preferred Date',
      'Status',
      'Message',
      'Admin Notes',
    ].map(csvEscape).join(',');

    const rows = filtered.map((row) =>
      [
        row.created_at,
        row.customer_name,
        row.phone,
        row.car_model,
        row.service_name,
        row.preferred_date || '',
        row.status,
        row.message,
        row.admin_notes,
      ]
        .map(csvEscape)
        .join(',')
    );

    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mahadev-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const statusMeta = (status) => {
    const label = ENQUIRY_STATUSES.find((s) => s.value === status)?.label || status;
    switch (status) {
      case 'new': return { label, cls: 'bg-brand-subtle text-brand border-brand' };
      case 'contacted': return { label, cls: 'bg-[#fefce8] text-[#854d0e] border-[#fde047]' };
      case 'in_progress': return { label, cls: 'bg-[#eff6ff] text-[#1d4ed8] border-[#93c5fd]' };
      case 'completed': return { label, cls: 'bg-[#f1f8f4] text-[#14532d] border-[#86efac]' };
      case 'cancelled': return { label, cls: 'bg-surface text-ink-muted border-border-strong' };
      default: return { label, cls: 'bg-surface text-ink border-border-strong' };
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-ink-secondary max-w-2xl">
          Private customer enquiries protected by PostgreSQL Row Level Security. Search, filter by status, open details, update progress, or call/WhatsApp directly.
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={loadEnquiries} className="btn-secondary py-2 px-3 text-xs">
            Refresh
          </button>
          <button type="button" onClick={exportCsv} disabled={filtered.length === 0} className="btn-secondary py-2 px-3 text-xs disabled:opacity-50">
            Export CSV
          </button>
        </div>
      </div>

      <div className="bg-canvas border border-border p-4 flex flex-col sm:flex-row gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customer name, phone, car model, service, or message..."
          aria-label="Search enquiries"
          className="field-input flex-1"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter enquiries by status"
          className="field-input sm:w-52"
        >
          <option value="all">All statuses ({enquiries.length})</option>
          {ENQUIRY_STATUSES.map((st) => (
            <option key={st.value} value={st.value}>
              {st.label} ({enquiries.filter((e) => e.status === st.value).length})
            </option>
          ))}
        </select>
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

      {loading ? (
        <div className="p-8 bg-canvas border border-border text-sm text-ink-muted">Loading enquiries...</div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 overflow-x-auto bg-canvas border border-border">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b-2 border-ink bg-surface text-[0.7rem] font-display uppercase tracking-[0.07em] text-ink">
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Car Model</th>
                  <th className="px-4 py-3">Required Service</th>
                  <th className="px-4 py-3">Message</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {filtered.map((item) => {
                  const badge = statusMeta(item.status);
                  return (
                    <tr
                      key={item.id}
                      onClick={() => openDetails(item)}
                      className={`cursor-pointer transition-colors ${
                        selectedId === item.id ? 'bg-surface' : 'hover:bg-surface/60'
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-ink">{item.customer_name}</p>
                        <p className="text-xs text-ink-secondary tabular-nums">{item.phone}</p>
                      </td>
                      <td className="px-4 py-3.5 text-ink-secondary">{item.car_model || '—'}</td>
                      <td className="px-4 py-3.5 text-ink">{item.service_name || 'General enquiry'}</td>
                      <td className="px-4 py-3.5 text-xs text-ink-secondary max-w-[180px] truncate" title={item.message}>
                        {item.message || '—'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 text-[0.7rem] font-display font-semibold uppercase border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs text-ink-muted tabular-nums whitespace-nowrap">
                        {formatDisplayDate(item.created_at)}
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-ink-muted">
                      No enquiries match your current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <aside className="xl:col-span-4 bg-canvas border border-border p-5 sm:p-6">
            {selected ? (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <h2 className="font-display font-bold text-lg text-ink">{selected.customer_name}</h2>
                    <p className="text-xs text-ink-muted tabular-nums mt-0.5">
                      {formatDisplayDateTime(selected.created_at)}
                    </p>
                  </div>
                  <button type="button" onClick={() => handleDelete(selected)} className="text-xs font-semibold text-brand hover:underline cursor-pointer">
                    Delete
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {buildTelHref(selected.phone) && (
                    <a href={buildTelHref(selected.phone)} className="btn-primary py-2 px-3.5 text-xs tabular-nums">
                      Call
                    </a>
                  )}
                  {buildWhatsAppHref(
                    selected.phone,
                    `Hello ${selected.customer_name}, thank you for contacting Mahadev Mechanical Car Garage regarding ${selected.service_name || 'your car service enquiry'}.`
                  ) && (
                    <a
                      href={buildWhatsAppHref(
                        selected.phone,
                        `Hello ${selected.customer_name}, thank you for contacting Mahadev Mechanical Car Garage regarding ${selected.service_name || 'your car service enquiry'}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary py-2 px-3.5 text-xs"
                    >
                      WhatsApp
                    </a>
                  )}
                </div>

                <dl className="grid grid-cols-2 gap-3 text-sm bg-surface p-4 border border-border">
                  <div>
                    <dt className="text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted font-semibold">Phone</dt>
                    <dd className="text-ink mt-0.5 tabular-nums">{selected.phone}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted font-semibold">Car Model</dt>
                    <dd className="text-ink mt-0.5">{selected.car_model || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted font-semibold">Service</dt>
                    <dd className="text-ink mt-0.5">{selected.service_name || 'General enquiry'}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted font-semibold">Preferred Date</dt>
                    <dd className="text-ink mt-0.5 tabular-nums">{selected.preferred_date || '—'}</dd>
                  </div>
                  {selected.damage_type && (
                    <div className="col-span-2">
                      <dt className="text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted font-semibold">Type of Damage</dt>
                      <dd className="text-ink mt-0.5 font-medium">{selected.damage_type}</dd>
                    </div>
                  )}
                </dl>

                {signedPhotos.length > 0 && (
                  <div>
                    <h3 className="field-label">Customer Damage Photographs (Private)</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {signedPhotos.map((photo, idx) => (
                        <a
                          key={photo.path}
                          href={photo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block border border-border bg-surface overflow-hidden hover:border-ink"
                        >
                          <img
                            src={photo.url}
                            alt={`Customer damage photo ${idx + 1}`}
                            className="w-full h-24 object-cover"
                            loading="lazy"
                          />
                        </a>
                      ))}
                    </div>
                    <p className="text-[0.6875rem] text-ink-muted mt-1">
                      Signed private links expire after 5 minutes.
                    </p>
                  </div>
                )}

                <div>
                  <h3 className="field-label">Customer Message</h3>
                  <p className="text-sm text-ink-secondary bg-surface/60 p-3 border border-border whitespace-pre-wrap">
                    {selected.message || 'No additional message provided.'}
                  </p>
                </div>

                <div>
                  <label htmlFor="enq-status-update" className="field-label">Status</label>
                  <select
                    id="enq-status-update"
                    value={selected.status}
                    disabled={savingId === selected.id}
                    onChange={(e) => updateStatus(selected, e.target.value)}
                    className="field-input"
                  >
                    {ENQUIRY_STATUSES.map((st) => (
                      <option key={st.value} value={st.value}>{st.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="enq-admin-notes" className="field-label">Internal Notes</label>
                  <textarea
                    id="enq-admin-notes"
                    rows={3}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    placeholder="Record estimate quoted, callback outcome, or bay timing..."
                    className="field-input text-sm"
                  />
                  <button
                    type="button"
                    onClick={saveNotes}
                    disabled={savingId === selected.id}
                    className="mt-2 btn-secondary py-2 px-4 text-xs disabled:opacity-60"
                  >
                    {savingId === selected.id ? 'Saving...' : 'Save Notes'}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-ink-muted py-12 text-center">
                Select any enquiry row to view details, update status, call, or message on WhatsApp.
              </p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

export default function EnquiriesManager() {
  return (
    <AdminShell active="enquiries" title="Customer Enquiries">
      <EnquiriesManagerInner />
    </AdminShell>
  );
}
