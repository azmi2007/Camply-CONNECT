import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { authService } from '../../features/auth/authService';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';
import { useAuthStore } from '../../store/useAuthStore';

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!supabase || !isSupabaseConfigured) {
      setError('Password reset requires a configured Supabase project.');
      setIsReady(true);
      return;
    }

    const client = supabase;
    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (
        (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN' || event === 'INITIAL_SESSION') &&
        session
      ) {
        setError(null);
        setHasSession(true);
        setIsReady(true);
      }
    });

    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) {
        setError(sessionError.message);
        setIsReady(true);
        return;
      }
      if (data.session) {
        setError(null);
        setHasSession(true);
        setIsReady(true);
        return;
      }

      // Allow PKCE code exchange (?code=...) or hash recovery tokens to settle
      // before reporting an unavailable reset link.
      const hasRecoveryParams =
        window.location.search.includes('code=') ||
        window.location.hash.includes('access_token=') ||
        window.location.hash.includes('type=recovery');

      if (!hasRecoveryParams) {
        setError('This reset link is invalid or has expired. Request a new one.');
        setIsReady(true);
      } else {
        window.setTimeout(() => {
          if (!active) return;
          void client.auth.getSession().then(({ data: retryData }) => {
            if (!active) return;
            if (retryData.session) {
              setError(null);
              setHasSession(true);
            } else {
              setError('This reset link is invalid or has expired. Request a new one.');
            }
            setIsReady(true);
          });
        }, 1200);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Use at least 8 characters for your new password.');
      return;
    }
    if (password !== confirmation) {
      setError('Both password fields must match.');
      return;
    }

    setIsSaving(true);
    try {
      const result = await authService.updatePassword(password);
      if (!result.success) {
        setError(result.error || 'Unable to update your password.');
        return;
      }
      await useAuthStore.getState().logout();
      setIsComplete(true);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6 bg-[#F8F8F8] dark:bg-[#101114]">
      <section className="w-full max-w-md bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-8 shadow-sm">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft aria-hidden="true" className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </Link>

        {!isReady ? (
          <p role="status" className="text-sm text-neutral-500 dark:text-neutral-400">
            Checking your reset link...
          </p>
        ) : isComplete ? (
          <div className="text-center py-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 aria-hidden="true" className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-extrabold text-neutral-900 dark:text-white tracking-tight mb-2">
              Password updated
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-6">
              You can now sign in with your new password.
            </p>
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => navigate('/login', { replace: true })}
              className="w-full"
            >
              Go to Sign In
            </Button>
          </div>
        ) : !hasSession ? (
          <div className="text-center py-4">
            <h1 className="text-xl font-extrabold text-neutral-900 dark:text-white tracking-tight mb-2">
              Reset link unavailable
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-6">
              {error || 'This link is invalid or has expired. Request a new password reset email to continue.'}
            </p>
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => navigate('/forgot-password', { replace: true })}
              className="w-full"
            >
              Request a new link
            </Button>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold text-neutral-900 dark:text-white tracking-tight mb-2">
              Choose a new password
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-6 leading-relaxed">
              Use at least 8 characters. This link can only be used once.
            </p>

            {error && (
              <p
                role="alert"
                className="mb-4 p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2"
              >
                <AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </p>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
                >
                  New Password
                </label>
                <div className="relative">
                  <Lock
                    aria-hidden="true"
                    className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  />
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full text-sm pl-10 pr-11 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-neutral-500 transition-colors hover:text-[#7865F5] dark:hover:text-[#A99BFF]"
                  >
                    {showPassword ? (
                      <Eye aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <EyeOff aria-hidden="true" className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
                >
                  Confirm Password
                </label>
                <input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  placeholder="Repeat your new password"
                  className="w-full text-sm px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
                />
              </div>

              <Button variant="primary" size="lg" type="submit" isLoading={isSaving} className="w-full mt-2">
                Update Password
              </Button>
            </form>
          </>
        )}
      </section>
    </main>
  );
};
