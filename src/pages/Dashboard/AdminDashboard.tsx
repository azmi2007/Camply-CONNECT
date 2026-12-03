import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { RoleBadge } from '../../components/ui/RoleBadge';
import { useAuthStore } from '../../store/useAuthStore';
import { hasPermission, Permission } from '../../features/permissions/permissions';

export const AdminDashboard: React.FC = () => {
  const { user, adminPermissions } = useAuthStore();

  const adminActions = [
    {
      label: 'Manage accounts and roles',
      description: 'Inspect user accounts, assign or suspend roles, and manage admin permissions.',
      href: '/admin/users',
      permission: 'users.read' as Permission
    },
    {
      label: 'Review identity requests',
      description: 'Approve or reject pending role verification requests.',
      href: '/admin/verification',
      permission: 'verification.review' as Permission
    },
    {
      label: 'Create lecturer invitation',
      description: 'Issue a single-use, time-limited lecturer registration link.',
      href: '/admin/invitations',
      permission: 'admin.manage' as Permission
    },
    {
      label: 'ClickUp Workspace (Website CAMPLY-CONNECT)',
      description: 'View folders and lists, create tasks, and update ClickUp task statuses.',
      href: '/admin/clickup',
      permission: 'admin.dashboard' as Permission
    }
  ].filter((action) => hasPermission('ADMIN', action.permission, adminPermissions));

  return (
    <main className="py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-7">
      <header className="bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#111111] dark:bg-[#20232B] text-white flex items-center justify-center">
            <ShieldCheck aria-hidden="true" className="w-7 h-7 text-[#7865F5]" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#111111] dark:text-white tracking-tight">
                CAMPLY Administration
              </h1>
              <RoleBadge role="ADMIN" size="sm" />
            </div>
            <p className="mt-1 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
              Signed in as {user?.full_name || 'administrator'}.
            </p>
          </div>
        </div>
        <p className="max-w-sm text-xs text-neutral-500 dark:text-neutral-400">
          Administrative actions are limited to the permissions assigned to this account.
        </p>
      </header>

      <section className="bg-white dark:bg-[#181A20] rounded-2xl border border-neutral-200 dark:border-[#2C2F38]">
        <div className="p-5 border-b border-neutral-100 dark:border-[#2C2F38]">
          <h2 className="font-bold text-neutral-900 dark:text-white">Available administrative tasks</h2>
        </div>
        {adminActions.length === 0 ? (
          <p className="p-5 text-sm text-neutral-500 dark:text-neutral-400">
            No administrative actions are assigned to this account.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100 dark:divide-[#2C2F38]">
            {adminActions.map((action) => (
              <li key={action.href}>
                <Link
                  to={action.href}
                  className="flex items-center justify-between gap-4 p-5 hover:bg-neutral-50 dark:hover:bg-[#20232B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
                >
                  <span>
                    <span className="block text-sm font-semibold text-neutral-900 dark:text-white">{action.label}</span>
                    <span className="mt-1 block text-xs text-neutral-500 dark:text-neutral-400">{action.description}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
};
