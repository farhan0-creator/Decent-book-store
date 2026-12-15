import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Lock, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';

const AUTHORIZED_ADMIN_EMAIL = 'mohammednizam7290@gmail.com';

export const AdminLoginPage: React.FC = () => {
  const { user, providers, login, loginWithFirebase, logout } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const email = providers?.primaryAdminEmail || AUTHORIZED_ADMIN_EMAIL;
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    applySeo({
      title: 'Administrator Sign In — Decent Book Store',
      description: 'Protected administration portal restricted strictly to Decent Book Store owner.',
      canonicalPath: '/admin/login',
      noindex: true,
    });
  }, []);

  useEffect(() => {
    if (user && user.role === 'admin' && user.email.toLowerCase() === AUTHORIZED_ADMIN_EMAIL) {
      navigate('/admin', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const loggedIn = await login(email, password, { adminPortal: true });
        if (loggedIn.role === 'admin') {
          navigate('/admin');
        } else {
          setError(`Administrator access is restricted exclusively to ${AUTHORIZED_ADMIN_EMAIL}.`);
        }
      } else {
        const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setInfoMsg(res.message);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSocialAdminLogin = async (provider: 'google' | 'apple') => {
    setError('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const loggedIn = await loginWithFirebase(provider, { adminPortal: true });
      if (loggedIn.role === 'admin') {
        navigate('/admin');
      } else {
        setError(`Only ${AUTHORIZED_ADMIN_EMAIL} is authorized for Administrator access.`);
      }
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before completing authentication.');
      } else if (provider === 'apple' && (code.includes('operation-not-allowed') || code.includes('invalid-credential') || !code)) {
        setError('Sign in with Apple requires Apple Services ID & Key configuration in Apple Developer and Firebase Authentication.');
      } else {
        setError(err.message || 'Unable to verify administrator credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Explicit access-denied state when a non-admin reader visits /admin/login
  if (user && (user.role !== 'admin' || user.email.toLowerCase() !== AUTHORIZED_ADMIN_EMAIL)) {
    return (
      <div className="min-h-screen bg-[#F8F6F1] flex flex-col justify-center px-4 py-12">
        <div className="max-w-md w-full mx-auto">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A463F] hover:text-[#1A1917] mb-6"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Decent Book Store</span>
          </Link>

          <div className="bg-white border border-[#FECACA] rounded-2xl p-6 sm:p-8 shadow-xs">
            <div className="flex items-center gap-2.5 text-[#B91C1C] mb-2">
              <ShieldAlert className="w-5 h-5" />
              <span className="text-xs font-semibold uppercase tracking-wider">Access Restricted</span>
            </div>

            <h1 className="font-serif text-2xl font-semibold text-[#1A1917]">
              Administrator Only
            </h1>
            <p className="mt-2 text-xs text-[#4A463F] leading-relaxed">
              You are currently signed in as <strong className="text-[#1A1917]">{user.email}</strong>.
              Administrator access is permanently locked exclusively to{' '}
              <strong className="text-[#1A1917]">{AUTHORIZED_ADMIN_EMAIL}</strong>.
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  setError('');
                }}
                className="w-full min-h-[44px] rounded-xl bg-[#1A1917] text-white text-xs font-semibold hover:bg-[#2E2C28] inline-flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out &amp; Switch Account</span>
              </button>
              <Link
                to="/"
                className="w-full min-h-[42px] rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-semibold text-[#1A1917] hover:bg-[#EFECE5] inline-flex items-center justify-center"
              >
                Return to Storefront
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F6F1] flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A463F] hover:text-[#1A1917] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Decent Book Store</span>
        </Link>

        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="flex items-center gap-2.5 text-[#1F4E46] mb-2">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">Admin Control Center</span>
          </div>

          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917]">
            {mode === 'forgot' ? 'Reset Admin Password' : 'Administrator Sign In'}
          </h1>
          <p className="mt-1.5 text-xs text-[#4A463F] leading-relaxed">
            Strictly restricted to verified owner{' '}
            <strong className="text-[#1A1917]">{email}</strong>. Unauthenticated setup and all other email accounts are blocked.
          </p>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {infoMsg && (
            <div className="mt-4 p-3 rounded-xl bg-[#1F4E46]/10 border border-[#1F4E46]/25 text-xs text-[#1F4E46]">
              {infoMsg}
            </div>
          )}

          {/* Primary Verified Ownership Login */}
          <div className="mt-5 space-y-2.5">
            <p className="text-xs font-semibold text-[#1A1917]">Verify identity via Google</p>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSocialAdminLogin('google')}
              className="w-full min-h-[46px] px-4 rounded-xl border border-[#1F4E46]/30 bg-[#F8F6F1] hover:bg-[#EFECE5] text-xs font-semibold text-[#1A1917] flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.05 21.22 7.21 24 12 24Z" />
                <path fill="#FBBC05" d="M5.02 14.03A7.2 7.2 0 0 1 4.64 12c0-.71.13-1.4.38-2.03V6.83H1.01A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.01 5.17l4.01-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.78 1.01 6.83l4.01 3.14C6 6.94 8.75 4.75 12 4.75Z" />
              </svg>
              <span>Sign in with Google ({email})</span>
            </button>
          </div>

          <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#787268]">
            <div className="h-px flex-1 bg-[#EFECE5]" />
            <span>or password</span>
            <div className="h-px flex-1 bg-[#EFECE5]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-[#4A463F] mb-1">
                Authorized Administrator Email (Locked)
              </label>
              <input
                id="admin-email"
                type="email"
                value={email}
                readOnly
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#EFECE5]/70 text-sm text-[#4A463F] cursor-not-allowed"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <label htmlFor="admin-password" className="block text-xs font-medium text-[#4A463F] mb-1">
                  Administrator Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-xl bg-[#1F4E46] text-white text-sm font-semibold hover:bg-[#173B35] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Verifying...'
                  : mode === 'forgot'
                  ? 'Request Password Reset'
                  : 'Sign In to Dashboard'}
              </span>
            </button>
          </form>

          {mode === 'login' && (
            <button
              type="button"
              onClick={() => setMode('forgot')}
              className="mt-3 text-xs text-[#1F4E46] hover:underline"
            >
              Forgot password?
            </button>
          )}
          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="mt-3 text-xs text-[#1F4E46] hover:underline"
            >
              Return to sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
