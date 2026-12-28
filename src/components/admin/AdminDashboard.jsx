import { useEffect, useState } from 'react';
import AdminShell from './AdminShell.jsx';
import { supabase } from '../../lib/supabase.js';
import { getEnquiryStatusBadge } from '../../data/business.js';
import { formatDisplayDate } from '../../lib/format.js';

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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

  const loadDashboard = async ({ isRefresh = false } = {}) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      // Single enquiries query derives both KPI counts and recent rows (saves 2 redundant requests).
      const [enqRes, svcRes, galRes] = await Promise.all([
        supabase
          .from('enquiries')
          .select('id, customer_name, phone, car_model, service_name, status, created_at')
          .order('created_at', { ascending: false }),
        supabase.from('services').select('id', { count: 'exact', head: true }).eq('published', true),
        supabase.from('gallery').select('id', { count: 'exact', head: true }),
      ]);

      if (enqRes.error || svcRes.error || galRes.error) {
        const firstErr = enqRes.error || svcRes.error || galRes.error;
        setError(`Could not load dashboard metrics: ${firstErr.message}`);
        return;
      }

      const allEnq = enqRes.data || [];
      const newCount = allEnq.filter((e) => e.status === 'New').length;

      setStats({
        totalEnquiries: allEnq.length,
        newEnquiries: newCount,
        pendingEnquiries: allEnq.filter(
          (e) => e.status === 'Contacted' || e.status === 'In Progress'
        ).length,
        completedEnquiries: allEnq.filter((e) => e.status === 'Completed').length,
        publishedServices: svcRes.count ?? 0,
        galleryImages: galRes.count ?? 0,
      });
      setRecentEnquiries(allEnq.slice(0, 6));

      window.dispatchEvent(
        new CustomEvent('mahadev:enquiries-count', { detail: { newCount } })
      );
    } catch {
      setError('A network error occurred while loading live metrics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const metricCards = [
    { label: 'Total Enquiries', value: stats.totalEnquiries, href: '/admin/enquiries', accent: false },
    { label: 'New Enquiries', value: stats.newEnquiries, href: '/admin/enquiries?status=New', accent: true },
    { label: 'Pending Enquiries', value: stats.pendingEnquiries, note: 'Contacted + In Progress', href: '/admin/enquiries?status=In%20Progress', accent: false },
    { label: 'Completed Enquiries', value: stats.completedEnquiries, href: '/admin/enquiries?status=Completed', accent: false },
    { label: 'Published Services', value: stats.publishedServices, href: '/admin/services', accent: false },
    { label: 'Total Gallery Images', value: stats.galleryImages, href: '/admin/gallery', accent: false },
  ];

  return (
    <AdminShell active="dashboard" title="Dashboard Overview">
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-ink-secondary">
            Live database summary from Supabase PostgreSQL. Click any metric or enquiry row to jump straight in.
          </p>
          <button
            type="button"
            onClick={() => loadDashboard({ isRefresh: true })}
            disabled={refreshing || loading}
            className="btn-secondary py-2 px-3.5 text-xs disabled:opacity-60"
          >
            {refreshing ? 'Refreshing...' : 'Refresh Metrics'}
          </button>
        </div>

        {error && (
          <div role="alert" className="p-4 bg-brand-subtle border-l-3 border-brand text-sm text-[#7f1d1d] flex items-center justify-between gap-3">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')} className="text-xs font-semibold underline shrink-0 cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {metricCards.map((m) => (
            <a
              key={m.label}
              href={m.href}
              className={`block bg-canvas border border-border p-6 no-underline hover:border-ink transition-colors ${
                m.accent ? 'border-l-4 border-l-brand' : ''
              }`}
            >
              <p className="text-[0.7rem] uppercase tracking-[0.1em] text-ink-muted font-display font-semibold">
                {m.label}
              </p>
              {loading ? (
                <div className="mt-3 h-9 w-16 bg-surface animate-pulse" aria-hidden="true" />
              ) : (
                <p
                  className={`mt-2 font-display font-bold text-4xl tabular-nums ${
                    m.accent ? 'text-brand' : 'text-ink'
                  }`}
                >
                  {m.value}
                </p>
              )}
              {m.note && <p className="mt-1 text-xs text-ink-secondary">{m.note}</p>}
            </a>
          ))}
        </div>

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
                {!loading &&
                  recentEnquiries.map((item) => {
                    const badge = getEnquiryStatusBadge(item.status);
                    return (
                      <tr
                        key={item.id}
                        onClick={() => {
                          window.location.href = `/admin/enquiries?id=${encodeURIComponent(item.id)}`;
                        }}
                        className="hover:bg-surface/70 cursor-pointer transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-ink">{item.customer_name}</p>
                          <p className="text-xs text-ink-muted tabular-nums">{item.phone}</p>
                        </td>
                        <td className="px-5 py-3.5 text-ink-secondary">{item.car_model || '—'}</td>
                        <td className="px-5 py-3.5 text-ink">{item.service_name || 'General enquiry'}</td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className={`inline-block px-2 py-0.5 text-[0.7rem] font-display font-semibold uppercase border ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right text-xs text-ink-muted tabular-nums whitespace-nowrap">
                          {formatDisplayDate(item.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                {loading && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-ink-muted">
                      Loading recent enquiries...
                    </td>
                  </tr>
                )}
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
            <p className="text-xs text-ink-secondary mt-1">Add, edit, import, upload photo, or change SEO fields.</p>
          </a>
          <a href="/admin/gallery" className="p-5 bg-canvas border border-border no-underline hover:border-ink transition-colors">
            <p className="font-display font-bold text-ink">Gallery Photos &rarr;</p>
            <p className="text-xs text-ink-secondary mt-1">Batch upload, import, filter, reorder, or remove photos.</p>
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
