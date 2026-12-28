import { useEffect, useState } from 'react';
import AdminShell from './AdminShell.jsx';
import { supabase } from '../../lib/supabase.js';
import { formatDisplayDate } from '../../lib/format.js';

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({
    totalEnquiries: 0,
    newEnquiries: 0,
    pendingEnquiries: 0,
    completedEnquiries: 0,
    publishedServices: 0,
    galleryImages: 0,
  });
  const [recentEnquiries, setRecentEnquiries] = useState([]);

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const [enqRes, svcRes, galRes, recentRes] = await Promise.all([
        supabase.from('enquiries').select('id, status'),
        supabase.from('services').select('id', { count: 'exact', head: true }).eq('published', true),
        supabase.from('gallery').select('id', { count: 'exact', head: true }),
        supabase
          .from('enquiries')
          .select('id, customer_name, phone, car_model, service_name, status, created_at')
          .order('created_at', { ascending: false })
          .limit(6),
      ]);

      if (enqRes.error || svcRes.error || galRes.error || recentRes.error) {
        const firstErr = enqRes.error || svcRes.error || galRes.error || recentRes.error;
        setError(`Could not load dashboard metrics: ${firstErr.message}`);
        setLoading(false);
        return;
      }

      const allEnq = enqRes.data || [];
      setStats({
        totalEnquiries: allEnq.length,
        newEnquiries: allEnq.filter((e) => e.status === 'New').length,
        pendingEnquiries: allEnq.filter((e) => e.status === 'Contacted' || e.status === 'In Progress').length,
        completedEnquiries: allEnq.filter((e) => e.status === 'Completed').length,
        publishedServices: svcRes.count ?? 0,
        galleryImages: galRes.count ?? 0,
      });
      setRecentEnquiries(recentRes.data || []);
    } catch {
      setError('A network error occurred while loading live metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const metricCards = [
    { label: 'Total Enquiries', value: stats.totalEnquiries, accent: false },
    { label: 'New Enquiries', value: stats.newEnquiries, accent: true },
    { label: 'Pending Enquiries', value: stats.pendingEnquiries, note: 'Contacted + In Progress', accent: false },
    { label: 'Completed Enquiries', value: stats.completedEnquiries, accent: false },
    { label: 'Published Services', value: stats.publishedServices, accent: false },
    { label: 'Total Gallery Images', value: stats.galleryImages, accent: false },
  ];

  const statusLabel = (s) => {
    const map = {
      New: 'New',
      Contacted: 'Contacted',
      'In Progress': 'In Progress',
      Completed: 'Completed',
      Cancelled: 'Cancelled',
    };
    return map[s] || s;
  };

  return (
    <AdminShell active="dashboard" title="Dashboard Overview">
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-ink-secondary">
            Live database summary from Supabase PostgreSQL. No placeholder or fabricated counts.
          </p>
          <button type="button" onClick={loadDashboard} className="btn-secondary py-2 px-3.5 text-xs">
            Refresh Metrics
          </button>
        </div>

        {error && (
          <div role="alert" className="p-4 bg-brand-subtle border-l-3 border-brand text-sm text-[#7f1d1d]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {metricCards.map((m) => (
              <div key={m.label} className="bg-canvas border border-border p-6">
                <p className="text-xs uppercase tracking-[0.08em] text-ink-muted font-display font-semibold">
                  {m.label}
                </p>
                <p className="mt-3 text-sm text-ink-muted">Loading...</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {metricCards.map((m) => (
              <div
                key={m.label}
                className={`bg-canvas border border-border p-6 ${m.accent ? 'border-l-4 border-l-brand' : ''}`}
              >
                <p className="text-[0.7rem] uppercase tracking-[0.1em] text-ink-muted font-display font-semibold">
                  {m.label}
                </p>
                <p className={`mt-2 font-display font-bold text-4xl tabular-nums ${m.accent ? 'text-brand' : 'text-ink'}`}>
                  {m.value}
                </p>
                {m.note && <p className="mt-1 text-xs text-ink-secondary">{m.note}</p>}
              </div>
            ))}
          </div>
        )}

        {/* Recent Enquiries Table */}
        <section className="bg-canvas border border-border">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-4">
            <h2 className="font-display font-bold text-base text-ink">Recent Enquiries</h2>
            <a href="/admin/enquiries" className="text-xs font-display font-semibold text-brand hover:underline no-underline">
              Manage all enquiries &rarr;
            </a>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-surface text-[0.7rem] font-display uppercase tracking-[0.08em] text-ink-secondary border-b border-border">
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Car Model</th>
                  <th className="px-5 py-3">Service</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {!loading && recentEnquiries.map((item) => (
                  <tr key={item.id} className="hover:bg-surface/60">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-ink">{item.customer_name}</p>
                      <p className="text-xs text-ink-muted tabular-nums">{item.phone}</p>
                    </td>
                    <td className="px-5 py-3.5 text-ink-secondary">{item.car_model || '—'}</td>
                    <td className="px-5 py-3.5 text-ink">{item.service_name || 'General enquiry'}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-block px-2 py-0.5 text-[0.7rem] font-display font-semibold uppercase border border-border-strong bg-surface text-ink">
                        {statusLabel(item.status)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-ink-muted tabular-nums">
                      {formatDisplayDate(item.created_at)}
                    </td>
                  </tr>
                ))}
                {!loading && recentEnquiries.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-ink-muted">
                      No customer enquiries recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <a href="/admin/services" className="p-5 bg-canvas border border-border no-underline hover:border-ink transition-colors">
            <p className="font-display font-bold text-ink">Services &amp; Prices &rarr;</p>
            <p className="text-xs text-ink-secondary mt-1">Add, edit, upload photo, or change SEO fields.</p>
          </a>
          <a href="/admin/gallery" className="p-5 bg-canvas border border-border no-underline hover:border-ink transition-colors">
            <p className="font-display font-bold text-ink">Gallery Photos &rarr;</p>
            <p className="text-xs text-ink-secondary mt-1">Batch upload, reorder, publish, or remove photos.</p>
          </a>
          <a href="/admin/enquiries" className="p-5 bg-canvas border border-border no-underline hover:border-ink transition-colors">
            <p className="font-display font-bold text-ink">Customer Enquiries &rarr;</p>
            <p className="text-xs text-ink-secondary mt-1">Search, filter, update status, call or WhatsApp.</p>
          </a>
          <a href="/admin/settings" className="p-5 bg-canvas border border-border no-underline hover:border-ink transition-colors">
            <p className="font-display font-bold text-ink">Workshop Settings &rarr;</p>
            <p className="text-xs text-ink-secondary mt-1">Phone, WhatsApp, Maps, hours, and social links.</p>
          </a>
        </div>
      </div>
    </AdminShell>
  );
}
