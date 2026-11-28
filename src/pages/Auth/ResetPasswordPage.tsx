import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import { updatePassword } from '../../lib/supabase/api/auth';
import { useAuthStore } from '../../store/useAuthStore';

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isInitializing } = useAuthStore();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Use a password with at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Both password fields must match.');
      return;
    }

    setIsSaving(true);
    try {
      await updatePassword(password);
      setIsSuccess(true);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Unable to update your password.');
    } finally {
      setIsSaving(false);
    }
  };

  const card = (content: React.ReactNode) => (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6 bg-[#F8F8F8]">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#EAEAEA] p-8 shadow-sm">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 mb-6 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </Link>
        {content}
      </div>
    </div>
  );

  if (isInitializing) {
    return card(<p className="text-sm text-neutral-500">Checking your reset link...</p>);
  }

  if (!isSupabaseConfigured || !isAuthenticated) {
    return card(
      <div className="text-center py-4">
        <h2 className="text-xl font-extrabold text-[#111111] tracking-tight mb-2">Reset link unavailable</h2>
        <p className="text-xs text-neutral-500 mb-6">
          This link is invalid or has expired. Request a new password reset email to continue.
        </p>
        <Button variant="primary" size="lg" onClick={() => navigate('/forgot-password', { replace: true })} className="w-full">
          Request a new link
        </Button>
      </div>
    );
  }

  if (isSuccess) {
    return card(
      <div className="text-center py-4">
        <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-extrabold text-[#111111] tracking-tight mb-2">Password updated</h2>
        <p className="text-xs text-neutral-500 mb-6">You can now sign in with your new password.</p>
        <Button variant="primary" size="lg" onClick={() => navigate('/login', { replace: true })} className="w-full">
          Go to Sign In
        </Button>
      </div>
    );
  }

  return card(
    <div>
      <h2 className="text-2xl font-extrabold text-[#111111] tracking-tight mb-2">Choose a new password</h2>
      <p className="text-xs text-neutral-500 mb-6 leading-relaxed">
        Use at least 8 characters. This link can only be used once.
      </p>

      {error && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="new-password" className="block text-xs font-semibold text-neutral-700 mb-1.5">
            New Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="new-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-neutral-200 focus:outline-none focus:border-[#7865F5]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-neutral-400 transition-colors hover:text-[#7865F5]"
            >
              {showPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="confirm-password" className="block text-xs font-semibold text-neutral-700 mb-1.5">
            Confirm Password
          </label>
          <input
            id="confirm-password"
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Repeat your new password"
            className="w-full text-sm px-4 py-2.5 rounded-xl border border-neutral-200 focus:outline-none focus:border-[#7865F5]"
          />
        </div>

        <Button variant="primary" size="lg" type="submit" isLoading={isSaving} className="w-full mt-2">
          Update Password
        </Button>
      </form>
    </div>
  );
};
