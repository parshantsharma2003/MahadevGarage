import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase, verifyAdminProfile } from '../../lib/supabase.js';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', href: '/admin/dashboard' },
  { key: 'services', label: 'Services', href: '/admin/services' },
  { key: 'gallery', label: 'Gallery', href: '/admin/gallery' },
  { key: 'enquiries', label: 'Enquiries', href: '/admin/enquiries' },
  { key: 'settings', label: 'Settings', href: '/admin/settings' },
];

export default function AdminShell({ active = 'dashboard', title = 'Admin Dashboard', children }) {
  const [status, setStatus] = useState('checking'); // checking | authorized
  const [user, setUser] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [newEnquiries, setNewEnquiries] = useState(0);

  useEffect(() => {
    let activeMount = true;

    const redirectToLogin = (reason = '') => {
      const target = reason
        ? `/admin/login?reason=${encodeURIComponent(reason)}`
        : '/admin/login';
      window.location.replace(target);
    };

    const verify = async () => {
      if (!isSupabaseConfigured || !supabase) {
        redirectToLogin('setup');
        return;
      }

      const { data: sessionData, error: sessError } = await supabase.auth.getSession();
      const sessionUser = sessionData?.session?.user;

      if (sessError || !sessionUser) {
        redirectToLogin();
        return;
      }

      const { isAdmin } = await verifyAdminProfile(sessionUser.id);
      if (!isAdmin) {
        await supabase.auth.signOut();
        redirectToLogin('unauthorized');
        return;
      }

      if (!activeMount) return;
      setUser(sessionUser);
      setStatus('authorized');

      // Skip redundant head query on pages that already fetch all enquiries and publish the count
      if (active !== 'dashboard' && active !== 'enquiries') {
        const { count } = await supabase
          .from('enquiries')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'New');
        if (activeMount && typeof count === 'number') setNewEnquiries(count);
      }
    };

    verify();

    const onEnquiryCountUpdate = (event) => {
      const nextCount = event?.detail?.newCount;
      if (activeMount && typeof nextCount === 'number') {
        setNewEnquiries(nextCount);
      }
    };
    window.addEventListener('mahadev:enquiries-count', onEnquiryCountUpdate);

    const authListener = supabase?.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        redirectToLogin();
      }
    });

    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      activeMount = false;
      window.removeEventListener('mahadev:enquiries-count', onEnquiryCountUpdate);
      authListener?.data?.subscription?.unsubscribe?.();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [active]);

  const handleLogout = async () => {
    if (supabase) await supabase.auth.signOut();
    window.location.replace('/admin/login');
  };

  if (status !== 'authorized') {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="bg-canvas border border-border px-6 py-5 text-sm text-ink-secondary">
          Verifying administrator access...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col lg:flex-row">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Light-Theme Sidebar Rail */}
      <aside
        aria-label="Admin navigation"
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-canvas border-r border-border flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-[3px] bg-brand w-full shrink-0" aria-hidden="true" />
        <div className="px-5 h-16 border-b border-border flex items-center justify-between gap-2 shrink-0">
          <a href="/admin/dashboard" className="flex items-center gap-2.5 no-underline">
            <span className="w-8 h-8 bg-ink text-white flex items-center justify-center font-display font-bold text-base border-t-2 border-brand">
              M
            </span>
            <span className="leading-none">
              <span className="block font-display font-bold text-sm uppercase tracking-[0.03em] text-ink">
                Mahadev
              </span>
              <span className="block text-[0.65rem] uppercase tracking-[0.08em] text-ink-muted mt-1">
                Workshop Admin
              </span>
            </span>
          </a>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation sidebar"
            className="lg:hidden px-2 py-1 text-xs border border-border-strong text-ink cursor-pointer"
          >
            Close
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = active === item.key;
            return (
              <a
                key={item.key}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center justify-between px-3.5 py-2.5 text-sm font-display font-semibold no-underline border-l-3 transition-colors ${
                  isActive
                    ? 'bg-surface border-brand text-ink'
                    : 'border-transparent text-ink-secondary hover:bg-surface/70 hover:text-ink'
                }`}
              >
                <span>{item.label}</span>
                {item.key === 'enquiries' && newEnquiries > 0 && (
                  <span className="px-1.5 py-0.5 text-[0.6875rem] bg-brand text-white tabular-nums leading-none">
                    {newEnquiries}
                  </span>
                )}
              </a>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border space-y-3 text-xs bg-surface/50">
          <div className="min-w-0">
            <p className="uppercase tracking-[0.08em] text-[0.625rem] font-display font-semibold text-ink-muted">
              Signed in as
            </p>
            <p className="text-ink font-medium truncate mt-0.5" title={user?.email}>
              {user?.email}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary py-2 px-3 text-xs w-full"
            >
              View Public Site ↗
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2 px-3 text-xs font-display font-semibold border border-border-strong bg-canvas text-ink hover:border-brand hover:text-brand cursor-pointer rounded-[2px]"
            >
              Log Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-canvas border-b border-border px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation sidebar"
              className="lg:hidden inline-flex items-center justify-center px-2.5 py-1.5 border border-border-strong text-xs font-display font-semibold text-ink bg-canvas cursor-pointer"
            >
              Menu
            </button>
            <h1 className="font-display font-bold text-lg sm:text-xl text-ink truncate">
              {title}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="hidden sm:inline-flex items-center px-3 py-1.5 text-xs font-display font-semibold border border-border-strong bg-canvas text-ink hover:border-brand hover:text-brand cursor-pointer rounded-[2px]"
          >
            Log Out
          </button>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full">
          {children}
        </div>
      </div>
    </div>
  );
}
