import { useEffect, useState } from 'react';
import {
  initialAuthParams,
  isSupabaseConfigured,
  supabase,
  verifyAdminProfile,
} from '../../lib/supabase.js';

const MIN_PASSWORD_LENGTH = 8;

function formatCallbackError(rawCode, rawMessage) {
  const code = (rawCode || '').toLowerCase();
  const msg = (rawMessage || '').toLowerCase();

  if (code === 'otp_expired' || msg.includes('expired') || msg.includes('invalid')) {
    return 'This invitation or recovery link is invalid or has expired. Ask an administrator to send a new link or request a fresh password reset.';
  }
  if (code === 'access_denied') {
    return 'Access was denied for this authentication link.';
  }
  return rawMessage || 'Could not complete authentication from this link.';
}

function clearSensitiveUrlParams() {
  if (typeof window === 'undefined') return;
  if (window.location.search || window.location.hash) {
    window.history.replaceState({}, document.title, window.location.pathname);
  }
}

export default function AdminAuthCallback() {
  // processing | set_password | confirmed | error | unauthorized
  const [phase, setPhase] = useState('processing');
  const [flowType, setFlowType] = useState(initialAuthParams.type || '');
  const [userEmail, setUserEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    let active = true;
    let recoveryEventSeen = false;

    const { data: authSub } =
      supabase?.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY') {
          recoveryEventSeen = true;
        }
      }) || { data: null };

    const handleCallback = async () => {
      if (!isSupabaseConfigured || !supabase) {
        if (!active) return;
        setPhase('error');
        setError(
          'Supabase environment variables are not configured. Set PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
        );
        return;
      }

      if (initialAuthParams.error || initialAuthParams.errorCode) {
        clearSensitiveUrlParams();
        if (!active) return;
        setPhase('error');
        setError(
          formatCallbackError(
            initialAuthParams.errorCode || initialAuthParams.error,
            initialAuthParams.errorDescription
          )
        );
        return;
      }

      try {
        let session = null;
        let detectedType = initialAuthParams.type;

        // 1. Handle token_hash email template links (invite / recovery / signup / email)
        if (initialAuthParams.tokenHash && detectedType) {
          const { data, error: otpError } = await supabase.auth.verifyOtp({
            token_hash: initialAuthParams.tokenHash,
            type: detectedType,
          });
          if (otpError) {
            throw otpError;
          }
          session = data?.session || null;
        } else {
          // 2. For implicit hash tokens or PKCE ?code=..., let detectSessionInUrl complete first
          const { data: existingData } = await supabase.auth.getSession();
          session = existingData?.session || null;

          // If ?code= is present and no session was auto-created yet, exchange it explicitly
          if (!session && initialAuthParams.code) {
            const { data: exData, error: exError } = await supabase.auth.exchangeCodeForSession(
              initialAuthParams.code
            );
            if (exError) {
              throw exError;
            }
            session = exData?.session || null;
          }

          // Final brief check in case the implicit hash listener settled right after getSession()
          if (!session && initialAuthParams.hasAccessToken) {
            await new Promise((resolve) => setTimeout(resolve, 150));
            const { data: retryData } = await supabase.auth.getSession();
            session = retryData?.session || null;
          }
        }

        clearSensitiveUrlParams();

        if (!session?.user) {
          if (!active) return;
          setPhase('error');
          setError(
            'No active authentication session was found. The link may have expired or already been used.'
          );
          return;
        }

        // Verify admin role in public.profiles without modifying any permissions or schema
        const { isAdmin, error: roleError } = await verifyAdminProfile(session.user.id);
        if (!isAdmin) {
          await supabase.auth.signOut();
          if (!active) return;
          setPhase('unauthorized');
          setError(
            roleError ||
              'Your account is verified, but it does not have administrator privileges in public.profiles.'
          );
          return;
        }

        if (!active) return;
        setUserEmail(session.user.email || '');

        if (recoveryEventSeen && !detectedType) {
          detectedType = 'recovery';
        }
        setFlowType(detectedType);

        if (detectedType === 'invite' || detectedType === 'recovery') {
          setPhase('set_password');
          return;
        }

        // Email confirmation (signup / email) or generic verified admin callback
        setPhase('confirmed');
        setStatusMessage('Email confirmed and administrator access verified. Redirecting to dashboard...');
        setTimeout(() => {
          window.location.replace('/admin/dashboard');
        }, 1200);
      } catch (err) {
        clearSensitiveUrlParams();
        if (!active) return;
        setPhase('error');
        setError(formatCallbackError(err?.code, err?.message));
      }
    };

    handleCallback();

    return () => {
      active = false;
      authSub?.subscription?.unsubscribe?.();
    };
  }, []);

  const handleSetPassword = async (event) => {
    event.preventDefault();
    setError('');

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter the same password.');
      return;
    }

    setSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message || 'Could not update your password. Please try again.');
        return;
      }

      setPhase('confirmed');
      setStatusMessage(
        flowType === 'invite'
          ? 'Your administrator password has been set. Redirecting to the dashboard...'
          : 'Your password has been updated. Redirecting to the dashboard...'
      );
      setTimeout(() => {
        window.location.replace('/admin/dashboard');
      }, 1200);
    } catch {
      setError('A network error occurred while saving your password. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    if (supabase) await supabase.auth.signOut();
    window.location.replace('/admin/login');
  };

  const isInvite = flowType === 'invite';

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
                Admin Authentication
              </p>
            </div>
          </div>

          {phase === 'processing' && (
            <div className="space-y-2">
              <h1 className="text-xl font-bold text-ink">Verifying your link...</h1>
              <p className="text-sm text-ink-secondary">
                Confirming your Supabase authentication session and administrator role.
              </p>
            </div>
          )}

          {phase === 'set_password' && (
            <>
              <h1 className="text-2xl font-bold text-ink">
                {isInvite ? 'Set your admin password' : 'Reset your password'}
              </h1>
              <p className="mt-2 text-sm text-ink-secondary">
                {isInvite
                  ? 'Your invitation is verified. Choose a strong password to finish activating your administrator account.'
                  : 'Choose a new strong password for your administrator account.'}
              </p>
              {userEmail && (
                <p className="mt-3 px-3 py-2 bg-surface border border-border text-xs text-ink">
                  Account: <strong className="font-semibold">{userEmail}</strong>
                </p>
              )}

              <form onSubmit={handleSetPassword} className="mt-5 space-y-4" noValidate>
                <div>
                  <label htmlFor="new-admin-password" className="field-label">
                    New Password
                  </label>
                  <input
                    id="new-admin-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={`Minimum ${MIN_PASSWORD_LENGTH} characters`}
                    className="field-input"
                  />
                </div>

                <div>
                  <label htmlFor="confirm-admin-password" className="field-label">
                    Confirm Password
                  </label>
                  <input
                    id="confirm-admin-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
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

                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary w-full disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {saving ? 'Saving password...' : isInvite ? 'Set Password & Continue' : 'Update Password'}
                </button>

                <button
                  type="button"
                  onClick={handleCancel}
                  className="btn-secondary w-full text-xs"
                >
                  Cancel &amp; Sign Out
                </button>
              </form>
            </>
          )}

          {phase === 'confirmed' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold text-ink">Access verified</h1>
              <div
                role="status"
                className="p-3.5 bg-[#f1f8f4] border-l-3 border-[#15803d] text-sm text-[#14532d]"
              >
                {statusMessage}
              </div>
              <a href="/admin/dashboard" className="btn-primary w-full">
                Go to Dashboard
              </a>
            </div>
          )}

          {(phase === 'error' || phase === 'unauthorized') && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold text-ink">
                {phase === 'unauthorized' ? 'Admin access required' : 'Link could not be verified'}
              </h1>
              <div
                role="alert"
                className="p-3.5 bg-brand-subtle border-l-2 border-brand text-sm text-[#7f1d1d]"
              >
                {error}
              </div>
              <a href="/admin/login" className="btn-primary w-full">
                Back to Admin Login
              </a>
            </div>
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
