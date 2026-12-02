import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { LoginForm } from '../../features/auth/login/LoginForm';
import {
  getAuthorizedDashboardRoute,
  isReturnRouteAllowed
} from '../../features/permissions/permissions';
import { isSupabaseConfigured } from '../../lib/supabase/client';

const getReturnTo = (state: unknown): string | null => {
  if (!state || typeof state !== 'object') return null;
  const from = (state as { from?: unknown }).from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : null;
};

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginWithCredentials } = useAuthStore();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const returnTo = getReturnTo(location.state);

  const handleLogin = async (identifier: string, password: string) => {
    setError(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      const result = await loginWithCredentials(identifier, password);

      if (!result.success || !result.context) {
        setError(result.error || 'Authentication failed.');
        return;
      }

      setSuccessMessage(`Signed in as ${result.context.user.full_name}.`);
      const { user, roles, adminPermissions } = result.context;
      if (user.account_status !== 'ACTIVE') {
        navigate('/account-status', { replace: true });
        return;
      }

      const approvedRoles = roles.filter(
        (assignment) => assignment.verification_status === 'APPROVED'
      );
      if (approvedRoles.length > 1) {
        navigate('/select-role', { state: returnTo ? { from: returnTo } : undefined, replace: true });
      } else if (approvedRoles.length === 1) {
        const activeRole = approvedRoles[0].role;
        const target =
          returnTo && isReturnRouteAllowed(returnTo, activeRole)
            ? returnTo
            : getAuthorizedDashboardRoute(activeRole, adminPermissions);
        navigate(target, { replace: true });
      } else {
        navigate('/verification-status', { replace: true });
      }
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Unable to sign in right now.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="min-h-[calc(100vh-72px)] bg-[#F6F6F5] px-4 py-8 dark:bg-[#101114] sm:px-6 sm:py-12 lg:flex lg:items-center lg:px-8">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white shadow-[0_18px_48px_-34px_rgba(17,17,17,0.38)] dark:border-[#2C2F38] dark:bg-[#181A20] lg:grid-cols-[0.88fr_1.12fr]">
        <aside className="relative overflow-hidden border-b border-[#EAEAEA] bg-[#111111] px-7 py-8 text-white dark:border-[#2C2F38] dark:bg-[#15171D] sm:px-10 sm:py-12 lg:border-b-0 lg:border-r lg:px-12 lg:py-14">
          <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full border border-white/10" aria-hidden="true" />
          <div className="absolute -bottom-32 -left-20 h-64 w-64 rounded-full border border-white/10" aria-hidden="true" />

          <div className="relative flex h-full flex-col">
            <div className="max-w-sm py-8 lg:my-auto lg:py-0">
              <p className="mb-4 text-xs font-semibold tracking-[0.16em] text-[#B7AEFF] uppercase">Campus network</p>
              <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                Every campus connection, in one place.
              </h1>
              <p className="mt-5 text-sm leading-6 text-neutral-300">
                Sign in to continue your activities, connections, and opportunities relevant to your verified role at CAMPLY.
              </p>
            </div>

            <p className="text-xs leading-5 text-neutral-400">
              For students, alumni, lecturers, and administrators with institution-verified role access.
            </p>
          </div>
        </aside>

        <div className="flex items-center px-6 py-9 sm:px-10 sm:py-12 lg:px-14 lg:py-14">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-8">
              <p className="text-sm font-medium text-[#7865F5]">Welcome back</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#111111] dark:text-[#F5F5F5]">
                Sign in to your account
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#6B6B6B] dark:text-[#A0A0A0]">
                {isSupabaseConfigured
                  ? 'Sign in with your university email or institutional ID (NIM, alumni ID, or NIDN/NIP).'
                  : 'Use your demo email or institutional ID assigned to your role.'}
              </p>
            </div>

            <LoginForm
              isLoading={isLoading}
              error={error}
              successMessage={successMessage}
              onSubmit={handleLogin}
            />

            <p className="mt-7 text-center text-sm text-[#6B6B6B] dark:text-[#A0A0A0]">
              Don't have an account?{' '}
              <Link
                to="/register"
                className="font-semibold text-[#7865F5] underline-offset-4 transition-colors hover:text-[#6752EE] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7865F5] focus-visible:ring-offset-2"
              >
                Create Account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
