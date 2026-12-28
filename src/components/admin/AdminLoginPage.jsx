import { useEffect, useState } from 'react';
import {
  getAuthRedirectUrl,
  hasAuthCallbackParams,
  initialAuthParams,
  isSupabaseConfigured,
  supabase,
  verifyAdminProfile,
} from '../../lib/supabase.js';

function formatAuthError(signInError) {
  const code = (signInError?.code || '').toLowerCase();
  const msg = (signInError?.message || '').toLowerCase();

  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'Invalid email or password.';
  }
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return 'This email address has not been confirmed in Supabase Auth yet.';
  }
  if (code === 'over_request_rate_limit' || msg.includes('too many requests')) {
    return 'Too many sign-in attempts. Please wait a minute and try again.';
  }
  return signInError?.message || 'Unable to sign in. Please check your credentials and try again.';
}

export default function AdminLoginPage() {
  const [mode, setMode] = useState('login'); // login | reset
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    // Forward any Supabase invite, email confirmation, or recovery link params to /admin/callback
    if (hasAuthCallbackParams(initialAuthParams)) {
      window.location.replace(`/admin/callback${initialAuthParams.search}${initialAuthParams.hash}`);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const reason = params.get('reason');
    if (reason === 'unauthorized') {
      setError('This account is not authorized to access the workshop admin dashboard.');
    }

    if (!isSupabaseConfigured || !supabase) {
      setCheckingSession(false);
      return;
    }

    (async () => {
      const { data } = await supabase.auth.getSession();
      const sessionUser = data?.session?.user;
      if (sessionUser) {
        const { isAdmin } = await verifyAdminProfile(sessionUser.id);
        if (isAdmin) {
          window.location.replace('/admin/dashboard');
          return;
        }
        await supabase.auth.signOut();
      }
      setCheckingSession(false);
    })();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');

    if (!isSupabaseConfigured || !supabase) {
      setError(
        'Supabase environment variables are not configured. Set PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY to sign in.'
      );
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your administrator email and password.');
      return;
    }

    setLoading(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (signInError || !data?.session?.user) {
        setError(formatAuthError(signInError));
        return;
      }

      const { isAdmin, error: roleError } = await verifyAdminProfile(data.session.user.id);
      if (!isAdmin) {
        await supabase.auth.signOut();
        setError(roleError || 'This account does not have administrator privileges.');
        return;
      }

      window.location.replace('/admin/dashboard');
    } catch {
      setError('Unable to reach Supabase Auth. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');

    if (!isSupabaseConfigured || !supabase) {
      setError(
        'Supabase environment variables are not configured. Set PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
      );
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Enter your administrator email address first.');
      return;
    }

    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: getAuthRedirectUrl('/admin/callback'),
      });
      if (resetError) {
        setError(formatAuthError(resetError));
        return;
      }
      setNotice(
        'If an account exists for this email, a password recovery link has been sent. Open it to set a new password.'
      );
    } catch {
      setError('Unable to send reset email right now. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-6 text-sm text-ink-secondary">
        Checking session...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-12 bg-surface">
      <div className="w-full max-w-md bg-canvas border border-border">
        <div className="h-[3px] bg-brand w-full" aria-hidden="true" />
        <div className="p-7 sm:p-9">
          <div className="flex items-center gap-3 mb-7">
            <span className="w-9 h-9 bg-ink text-white flex items-center justify-center font-display font-bold text-lg border-t-2 border-brand">
              M
            </span>
            <div>
              <p className="font-display font-bold text-base uppercase tracking-[0.03em] text-ink leading-none">
                Mahadev Garage
              </p>
              <p className="text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted mt-1">
                Authorized Admin Login
              </p>
            </div>
          </div>

          <h1 className="text-2xl font-bold text-ink">
            {mode === 'login' ? 'Sign in' : 'Reset password'}
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            {mode === 'login'
              ? 'Admin access is restricted to provisioned accounts. Public registration is disabled.'
              : 'Request a password recovery link redirected to this app.'}
          </p>

          {!isSupabaseConfigured && (
            <div className="mt-5 p-3.5 bg-surface border border-border-strong text-xs text-ink-secondary leading-relaxed">
              <strong className="text-ink block mb-1">Environment setup required</strong>
              Set <code className="bg-canvas px-1 border border-border">PUBLIC_SUPABASE_URL</code> and{' '}
              <code className="bg-canvas px-1 border border-border">PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
              <code className="bg-canvas px-1 border border-border">.env</code> (and in Vercel Environment Variables).
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="admin-email" className="field-label">
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@yourdomain.com"
                  className="field-input"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="admin-password" className="field-label mb-0">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError('');
                      setNotice('');
                    }}
                    className="text-xs font-medium text-brand hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="field-input pr-16"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 px-3 text-xs font-display font-semibold text-ink-muted hover:text-ink cursor-pointer"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 bg-brand-subtle border-l-2 border-brand text-xs text-[#7f1d1d] font-medium"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="p-3 bg-[#f1f8f4] border-l-2 border-[#15803d] text-xs text-[#14532d] font-medium"
                >
                  {notice}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !isSupabaseConfigured}
                className="btn-primary w-full disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handlePasswordReset} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="admin-reset-email" className="field-label">
                  Admin Email
                </label>
                <input
                  id="admin-reset-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@yourdomain.com"
                  className="field-input"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 bg-brand-subtle border-l-2 border-brand text-xs text-[#7f1d1d] font-medium"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="p-3 bg-[#f1f8f4] border-l-2 border-[#15803d] text-xs text-[#14532d] font-medium"
                >
                  {notice}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !isSupabaseConfigured}
                className="btn-primary w-full disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? 'Sending link...' : 'Send Recovery Link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className="btn-secondary w-full text-xs"
              >
                Back to Sign In
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-border flex items-center justify-between text-xs text-ink-muted">
            <a href="/" className="hover:text-ink no-underline">
              &larr; Public website
            </a>
            <span>Supabase Auth &amp; RLS</span>
          </div>
        </div>
      </div>
    </div>
  );
}
