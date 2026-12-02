import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock3, LogOut, ShieldAlert } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { RoleBadge } from '../../components/ui/RoleBadge';
import { getAuthorizedDashboardRoute } from '../../features/permissions/permissions';
import { useAuthStore } from '../../store/useAuthStore';
import { UserRole, VerificationStatus } from '../../types';

const STATUS_LABELS: Record<VerificationStatus, string> = {
  PENDING: 'Verification Pending',
  APPROVED: 'Verified',
  REJECTED: 'Verification Rejected',
  SUSPENDED: 'Role Suspended'
};

const StatusIcon: React.FC<{ status: VerificationStatus }> = ({ status }) => {
  if (status === 'APPROVED') return <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-emerald-600" />;
  if (status === 'PENDING') return <Clock3 aria-hidden="true" className="w-4 h-4 text-amber-600" />;
  return <AlertCircle aria-hidden="true" className="w-4 h-4 text-rose-600" />;
};

export const RoleSelectionPage: React.FC = () => {
  const navigate = useNavigate();
  const { roleAssignments, adminPermissions, selectActiveRole } = useAuthStore();
  const approvedRoles = roleAssignments.filter(
    (assignment) => assignment.verification_status === 'APPROVED'
  );

  const handleSelect = (role: UserRole) => {
    if (!selectActiveRole(role)) return;
    navigate(getAuthorizedDashboardRoute(role, adminPermissions), { replace: true });
  };

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#F8F8F8] dark:bg-[#101114] px-4 py-12">
      <section className="max-w-xl mx-auto bg-white dark:bg-[#181A20] border border-[#EAEAEA] dark:border-[#2C2F38] rounded-3xl p-7 sm:p-9">
        <h1 className="text-2xl font-extrabold text-[#111111] dark:text-[#F5F5F5]">Choose a workspace</h1>
        <p className="mt-2 mb-6 text-sm text-neutral-500 dark:text-neutral-400">
          Only roles approved for this account are available.
        </p>
        <div className="flex flex-col gap-3">
          {approvedRoles.map(({ id, role }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelect(role)}
              className="min-h-12 w-full flex items-center justify-between gap-3 rounded-xl border border-neutral-200 dark:border-[#2C2F38] px-4 py-3 text-left hover:border-[#7865F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
            >
              <span className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
                Open {role.charAt(0) + role.slice(1).toLowerCase()} dashboard
              </span>
              <RoleBadge role={role} size="sm" showDot={false} />
            </button>
          ))}
        </div>
      </section>
    </main>
  );
};

export const VerificationStatusPage: React.FC = () => {
  const { roleAssignments, logout, authError } = useAuthStore();

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#F8F8F8] dark:bg-[#101114] px-4 py-12">
      <section className="max-w-xl mx-auto bg-white dark:bg-[#181A20] border border-[#EAEAEA] dark:border-[#2C2F38] rounded-3xl p-7 sm:p-9">
        <h1 className="text-2xl font-extrabold text-[#111111] dark:text-[#F5F5F5]">Verification status</h1>
        <p className="mt-2 mb-6 text-sm text-neutral-500 dark:text-neutral-400">
          Your account is available, but role-specific access is limited until institutional review is complete.
        </p>
        {roleAssignments.length > 0 ? (
          <div className="divide-y divide-neutral-100 dark:divide-[#2C2F38]">
            {roleAssignments.map((assignment) => (
              <div key={assignment.id} className="py-4">
                <div className="flex items-center justify-between gap-3">
                  <RoleBadge role={assignment.role} size="sm" showDot={false} />
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    <StatusIcon status={assignment.verification_status} />
                    {STATUS_LABELS[assignment.verification_status]}
                  </span>
                </div>
                {assignment.rejection_reason && (
                  <p className="mt-2 text-xs text-rose-700 dark:text-rose-300">
                    Review note: {assignment.rejection_reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-neutral-50 dark:bg-[#20232B] p-4 text-sm text-neutral-600 dark:text-neutral-300">
            No role assignment is available. Contact CAMPLY support for assistance.
          </p>
        )}
        <div className="mt-6 flex items-center gap-3">
          <Link to="/settings" className="text-sm font-semibold text-[#6252C0] dark:text-[#A69CFF] hover:underline">
            Review account settings
          </Link>
          <Button variant="secondary" size="md" onClick={() => void logout()} icon={<LogOut aria-hidden="true" className="w-4 h-4" />}>
            Sign out
          </Button>
        </div>
        {authError && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{authError}</p>}
      </section>
    </main>
  );
};

export const AccountStatusPage: React.FC = () => {
  const { logout, accountStatus, authError } = useAuthStore();

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#F8F8F8] dark:bg-[#101114] px-4 py-12">
      <section className="max-w-xl mx-auto bg-white dark:bg-[#181A20] border border-[#EAEAEA] dark:border-[#2C2F38] rounded-3xl p-7 sm:p-9">
        <ShieldAlert aria-hidden="true" className="w-8 h-8 text-rose-600 mb-4" />
        <h1 className="text-2xl font-extrabold text-[#111111] dark:text-[#F5F5F5]">
          {accountStatus === 'DISABLED' ? 'Account is disabled' : 'Account access is suspended'}
        </h1>
        <p className="mt-2 mb-6 text-sm text-neutral-500 dark:text-neutral-400">
          Dashboard access is disabled. Contact CAMPLY support if you believe this is an error.
        </p>
        <Button variant="secondary" size="md" onClick={() => void logout()} icon={<LogOut aria-hidden="true" className="w-4 h-4" />}>
          Sign out
        </Button>
        {authError && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{authError}</p>}
      </section>
    </main>
  );
};
