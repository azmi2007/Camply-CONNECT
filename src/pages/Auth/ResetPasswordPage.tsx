import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { authService } from '../../features/auth/authService';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!supabase || !isSupabaseConfigured) {
      setError('Password reset requires a configured Supabase project.');
      setIsReady(true);
      return;
    }

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      else if (!data.session) setError('This reset link is invalid or has expired. Request a new one.');
      setIsReady(true);
    });

    return () => {
      active = false;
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
      setError('The passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await authService.updatePassword(password);
      if (!result.success) {
        setError(result.error || 'Unable to update your password.');
        return;
      }
      setIsComplete(true);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6 bg-[#F8F8F8] dark:bg-[#101114]">
      <section className="w-full max-w-md bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-8">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white mb-6">
          <ArrowLeft aria-hidden="true" className="w-3.5 h-3.5" />
          Back to sign in
        </Link>

        {isComplete ? (
          <div className="text-center">
            <CheckCircle2 aria-hidden="true" className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
            <h1 className="text-xl font-bold text-neutral-900 dark:text-white">Password updated</h1>
            <p className="mt-2 mb-6 text-sm text-neutral-500 dark:text-neutral-400">
              Sign in with your new password.
            </p>
            <Button type="button" onClick={() => navigate('/login', { replace: true })} className="w-full">
              Return to sign in
            </Button>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold text-neutral-900 dark:text-white">Choose a new password</h1>
            <p className="mt-2 mb-6 text-sm text-neutral-500 dark:text-neutral-400">
              Use at least 8 characters.
            </p>
            {error && (
              <p role="alert" className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0" />
                {error}
              </p>
            )}
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                New password
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Confirm password
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
                />
              </label>
              <Button type="submit" isLoading={isLoading || !isReady} className="w-full">
                Update password
              </Button>
            </form>
          </>
        )}
      </section>
    </main>
  );
};
