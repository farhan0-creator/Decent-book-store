import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    applySeo({
      title: 'Reset Password — Decent Book Store',
      description: 'Complete your password recovery securely for Decent Book Store.',
      canonicalPath: '/reset-password',
      noindex: true,
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!token) {
      setError('This password reset link is missing its token. Please request a fresh reset link.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError('Password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The two passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
      setSuccessMsg(res.message || 'Your password has been updated.');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setError(err?.message || 'Unable to reset password. The link may have expired.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <Link
        to="/account"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A463F] hover:text-[#1A1917] mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Account Sign In</span>
      </Link>

      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex items-center gap-2 text-[#1F4E46] mb-2">
          <KeyRound className="w-5 h-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">Password Recovery</span>
        </div>

        <h1 className="font-serif text-2xl font-semibold text-[#1A1917]">Set New Password</h1>
        <p className="mt-1.5 text-xs text-[#4A463F] leading-relaxed">
          Choose a strong password (at least 8 characters including letters and numbers). Completing a reset signs out existing sessions.
        </p>

        {!token && (
          <div className="mt-4 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>No reset token was found in this link. Request a new password reset from your account page.</span>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg ? (
          <div className="mt-5 space-y-4">
            <div className="p-4 rounded-xl bg-[#1F4E46]/10 border border-[#1F4E46]/25 text-xs text-[#1F4E46] flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
            <Link
              to="/account"
              className="w-full min-h-[44px] rounded-xl bg-[#1F4E46] text-white text-sm font-semibold hover:bg-[#173B35] inline-flex items-center justify-center"
            >
              Continue to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="reset-new-pw" className="block text-xs font-medium text-[#4A463F] mb-1">
                New Password
              </label>
              <input
                id="reset-new-pw"
                type="password"
                required
                minLength={8}
                disabled={!token}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 chars, letters + numbers"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm disabled:opacity-50"
              />
            </div>

            <div>
              <label htmlFor="reset-confirm-pw" className="block text-xs font-medium text-[#4A463F] mb-1">
                Confirm New Password
              </label>
              <input
                id="reset-confirm-pw"
                type="password"
                required
                minLength={8}
                disabled={!token}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm disabled:opacity-50"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !token}
              className="w-full min-h-[44px] rounded-xl bg-[#1F4E46] text-white text-sm font-semibold hover:bg-[#173B35] disabled:opacity-60"
            >
              {submitting ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ResetPasswordPage;
