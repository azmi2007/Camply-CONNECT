import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { LoginForm } from '../../features/auth/login/LoginForm';
import { getAuthorizedDashboardRoute } from '../../features/permissions/permissions';
import { CheckCircle2 } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginWithCredentials } = useAuthStore();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
      const { user, roles } = result.context;
      if (user.account_status !== 'ACTIVE') {
        navigate('/account-status', { replace: true });
        return;
      }

      const approvedRoles = roles.filter((assignment) =>
        assignment.verification_status === 'APPROVED'
      );
      if (approvedRoles.length > 1) {
        navigate('/select-role', { replace: true });
      } else if (approvedRoles.length === 1) {
        navigate(getAuthorizedDashboardRoute(
          approvedRoles[0].role,
          result.context.adminPermissions
        ), { replace: true });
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
    <div className="min-h-[calc(100vh-72px)] flex items-stretch">
      {/* Left Column: Brand Showcase */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#111111] dark:bg-[#101114] text-white p-12 flex-col justify-between relative overflow-hidden border-r border-transparent dark:border-[#2C2F38]">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#7865F5]/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-neutral-800/40 rounded-full blur-2xl" />

        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-2 mb-12">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-white">
              <svg className="w-5 h-5 text-[#7865F5]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M4 19L12 5L20 19" />
                <circle cx="4" cy="19" r="2" fill="#7865F5" />
                <circle cx="12" cy="5" r="2" fill="#FFFFFF" />
                <circle cx="20" cy="19" r="2" fill="#7865F5" />
              </svg>
            </div>
            <span className="font-extrabold text-xl tracking-tight text-white">
              CAMPLY<span className="text-[#7865F5]">.</span>
            </span>
          </Link>

          <div className="max-w-md">
            <h2 className="text-4xl font-extrabold tracking-tight text-white leading-tight mb-4">
              Your Campus. <br />
              Your People. <br />
              Your Future.
            </h2>
            <p className="text-neutral-400 text-sm leading-relaxed mb-8">
              One account for students, alumni, lecturers, and administrators. Your assigned access is checked after sign-in.
            </p>

            <div className="space-y-3">
              <div className="flex items-center gap-3 text-xs text-neutral-300">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                <span><strong>Students:</strong> Discover internships, mentorship & campus events.</span>
              </div>
              <div className="flex items-center gap-3 text-xs text-neutral-300">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                <span><strong>Alumni:</strong> Mentor undergraduates & publish career vacancies.</span>
              </div>
              <div className="flex items-center gap-3 text-xs text-neutral-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Lecturers:</strong> Host academic summits & publish announcements.</span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 pt-8 border-t border-white/10 text-xs text-neutral-400">
          <p>Access is based on roles and verification recorded by the institution.</p>
        </div>
      </div>

      {/* Right Column: Unified login */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-white dark:bg-[#181A20]">
        <div className="w-full max-w-md">
          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111111] dark:text-[#F5F5F5] tracking-tight">
              Sign in to CAMPLY
            </h1>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Sign in with your account email or institutional identifier.
            </p>
          </div>

          <LoginForm
            isLoading={isLoading}
            error={error}
            successMessage={successMessage}
            onSubmit={handleLogin}
          />

          <p className="text-center text-xs text-neutral-600 dark:text-neutral-400 mt-6">
            New to CAMPLY?{' '}
            <Link to="/register" className="text-[#111111] dark:text-[#F5F5F5] font-bold hover:underline">
              Create a student or alumni account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
