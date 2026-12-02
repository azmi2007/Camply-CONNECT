import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { authService } from '../../features/auth/authService';
import { isSupabaseConfigured } from '../../lib/supabase/client';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = email.trim();
    if (!value) return;

    setError(null);
    if (!isSupabaseConfigured) {
      setError('Password recovery requires a connected Supabase project.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await authService.requestPasswordReset(value);
      if (!result.success) {
        setError(result.error || 'Unable to send a password reset link.');
        return;
      }
      setIsSubmitted(true);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6 bg-[#F8F8F8] dark:bg-[#101114]">
      <div className="w-full max-w-md bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-8 shadow-sm">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft aria-hidden="true" className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </Link>

        {!isSubmitted ? (
          <div>
            <h2 className="text-2xl font-extrabold text-[#111111] dark:text-white tracking-tight mb-2">
              Reset Your Password
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-6 leading-relaxed">
              Enter your university email address and we'll send you a secure link to reset your account password.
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
                  htmlFor="reset-email"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
                >
                  University Email Address
                </label>
                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@university.edu"
                    className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
                  />
                </div>
              </div>

              <Button variant="primary" size="lg" type="submit" isLoading={isLoading} className="w-full mt-2">
                Send Reset Link
              </Button>
            </form>
          </div>
        ) : (
          <div className="text-center py-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 aria-hidden="true" className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-neutral-900 dark:text-white">Check Your Inbox</h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 mb-6">
              If an account matches <strong>{email}</strong>, a reset link will arrive in its inbox.
            </p>
            <Button variant="secondary" size="md" onClick={() => setIsSubmitted(false)} className="w-full">
              Resend Link
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
