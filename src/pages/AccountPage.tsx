import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, setMemoryToken } from '../utils/api';
import { applySeo } from '../utils/seo';

export const AccountPage: React.FC = () => {
  const { user, login, loginWithFirebase, register, logout, refreshUser, savedEntries, readingLists } = useAuth();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(searchParams.get('authError') || '');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Profile edit state
  const [profileName, setProfileName] = useState(user?.fullName || '');
  const [favGenres, setFavGenres] = useState<string>(
    (user?.preferences?.favoriteGenres || []).join(', ')
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileStatus, setProfileStatus] = useState('');

  useEffect(() => {
    applySeo({
      title: user ? 'My Account — Profile & Preferences' : 'Sign In or Create Account',
      description: 'Manage your Decent Book Store reader profile, reading preferences, and synchronized collections.',
      canonicalPath: '/account',
      noindex: true,
    });
  }, [user]);

  useEffect(() => {
    if (user) {
      setProfileName(user.fullName);
      setFavGenres((user.preferences?.favoriteGenres || []).join(', '));
    }
  }, [user]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else if (mode === 'register') {
        await register(fullName, email, password);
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

  const handleSocialSignIn = async (provider: 'google' | 'apple') => {
    setError('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      await loginWithFirebase(provider);
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before completing authentication.');
      } else if (provider === 'apple' && (code.includes('operation-not-allowed') || code.includes('invalid-credential') || !code)) {
        setError('Sign in with Apple requires Apple Services ID & Key configuration in Apple Developer and Firebase Authentication.');
      } else {
        setError(err.message || `Unable to sign in with ${provider === 'google' ? 'Google' : 'Apple'} right now.`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus('');
    try {
      await apiFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: profileName,
          preferences: {
            ...user?.preferences,
            favoriteGenres: favGenres
              .split(',')
              .map((s) => s.trim().toLowerCase())
              .filter(Boolean),
          },
        }),
      });
      await refreshUser();
      setProfileStatus('Profile preferences saved.');
    } catch (err: any) {
      setProfileStatus(err.message || 'Could not update profile.');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus('');
    try {
      const res = await apiFetch<{ message: string; token?: string }>('/api/me/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (res.token) {
        setMemoryToken(res.token);
      }
      setCurrentPassword('');
      setNewPassword('');
      setProfileStatus(res.message);
    } catch (err: any) {
      setProfileStatus(err.message || 'Failed to update password.');
    }
  };

  const handleLogoutAllDevices = async () => {
    try {
      await apiFetch('/api/me/logout-all', { method: 'POST' });
    } finally {
      await logout();
    }
  };

  if (user) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2DDD3] pb-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">
              Reader Account · {user.provider}
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#1A1917] mt-1">{user.fullName}</h1>
            <p className="text-sm text-[#4A463F]">{user.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {user.role === 'admin' && (
              <Link
                to="/admin"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Admin Control Center</span>
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogoutAllDevices}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-medium text-[#4A463F] hover:text-[#1A1917]"
            >
              Sign Out All Devices
            </button>
            <button
              type="button"
              onClick={logout}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#CFC8BA] bg-white text-xs font-semibold text-[#1A1917] inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link to="/library" className="bg-white border border-[#E2DDD3] rounded-2xl p-5 hover:border-[#1F4E46]/50">
            <p className="text-xs text-[#787268]">Saved Books</p>
            <p className="font-serif text-2xl font-semibold text-[#1A1917] mt-1 tabular-nums">
              {savedEntries.length}
            </p>
          </Link>
          <Link to="/library" className="bg-white border border-[#E2DDD3] rounded-2xl p-5 hover:border-[#1F4E46]/50">
            <p className="text-xs text-[#787268]">Custom Reading Lists</p>
            <p className="font-serif text-2xl font-semibold text-[#1A1917] mt-1 tabular-nums">
              {readingLists.length}
            </p>
          </Link>
        </div>

        {profileStatus && (
          <div className="p-3.5 rounded-xl bg-[#1F4E46]/10 border border-[#1F4E46]/25 text-xs font-medium text-[#1F4E46] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{profileStatus}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form onSubmit={handleProfileSave} className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-[#1A1917]">Profile &amp; Preferences</h2>
            <div>
              <label htmlFor="acc-name" className="block text-xs font-medium text-[#4A463F] mb-1.5">
                Full Name
              </label>
              <input
                id="acc-name"
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                required
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
            <div>
              <label htmlFor="acc-genres" className="block text-xs font-medium text-[#4A463F] mb-1.5">
                Preferred Genres (comma-separated)
              </label>
              <input
                id="acc-genres"
                type="text"
                value={favGenres}
                onChange={(e) => setFavGenres(e.target.value)}
                placeholder="psychology, fiction, philosophy"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold"
            >
              Save Profile
            </button>
          </form>

          <form onSubmit={handlePasswordChange} className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-[#1A1917]">Change Password</h2>
            <div>
              <label htmlFor="acc-curr-pw" className="block text-xs font-medium text-[#4A463F] mb-1.5">
                Current Password
              </label>
              <input
                id="acc-curr-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
            <div>
              <label htmlFor="acc-new-pw" className="block text-xs font-medium text-[#4A463F] mb-1.5">
                New Password (min 8 characters)
              </label>
              <input
                id="acc-new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
                required
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold"
            >
              Update Password
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 sm:p-8 shadow-xs">
        <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Reader Account</p>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] mt-1">
          {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Reset Password'}
        </h1>
        <p className="mt-1.5 text-xs text-[#4A463F]">
          {mode === 'login'
            ? 'Access your saved books and reading lists across devices.'
            : mode === 'register'
            ? 'Browsing is always free — register to synchronize your personal library.'
            : 'Request a password reset for your email account.'}
        </p>

        {/* Mode Switcher */}
        <div className="mt-5 grid grid-cols-2 p-1 bg-[#EFECE5] rounded-xl text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
              setInfoMsg('');
            }}
            className={`py-2 rounded-lg transition-colors ${mode === 'login' ? 'bg-white text-[#1A1917] shadow-xs' : 'text-[#4A463F]'}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
              setInfoMsg('');
            }}
            className={`py-2 rounded-lg transition-colors ${mode === 'register' ? 'bg-white text-[#1A1917] shadow-xs' : 'text-[#4A463F]'}`}
          >
            Register
          </button>
        </div>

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

        <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-fullname" className="block text-xs font-medium text-[#4A463F] mb-1">
                Full Name
              </label>
              <input
                id="auth-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#4A463F] mb-1">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#4A463F] mb-1">
                Password
              </label>
              <input
                id="auth-password"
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
            className="w-full min-h-[44px] rounded-xl bg-[#1F4E46] text-white text-sm font-semibold hover:bg-[#173B35] disabled:opacity-60"
          >
            {submitting
              ? 'Processing...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Account'
              : 'Request Password Reset'}
          </button>
        </form>

        {mode === 'login' && (
          <button
            type="button"
            onClick={() => setMode('forgot')}
            className="mt-3 text-xs text-[#1F4E46] hover:underline block"
          >
            Forgot password?
          </button>
        )}

        {/* External Sign-In Providers */}
        <div className="mt-6 pt-5 border-t border-[#EFECE5] space-y-2.5">
          <p className="text-xs font-medium text-[#787268]">Or continue with</p>

          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSocialSignIn('google')}
            className="w-full min-h-[42px] px-4 rounded-xl border border-[#E2DDD3] bg-white hover:bg-[#F8F6F1] text-xs font-semibold text-[#1A1917] flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.05 21.22 7.21 24 12 24Z" />
              <path fill="#FBBC05" d="M5.02 14.03A7.2 7.2 0 0 1 4.64 12c0-.71.13-1.4.38-2.03V6.83H1.01A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.01 5.17l4.01-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.78 1.01 6.83l4.01 3.14C6 6.94 8.75 4.75 12 4.75Z" />
            </svg>
            <span>Continue with Google</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSocialSignIn('apple')}
            className="w-full min-h-[42px] px-4 rounded-xl border border-[#1A1917] bg-[#1A1917] hover:bg-[#2A2825] text-xs font-semibold text-white flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
            </svg>
            <span>Continue with Apple</span>
          </button>

          <p className="text-[11px] text-[#787268] pt-1 leading-relaxed">
            Registrations create standard reader accounts only. Store administration is strictly reserved for the authorized owner.
          </p>
        </div>
      </div>
    </div>
  );
};
