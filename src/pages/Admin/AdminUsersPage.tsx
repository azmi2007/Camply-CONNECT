import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { RoleBadge } from '../../components/ui/RoleBadge';
import { supabase } from '../../lib/supabase/client';
import { useAuthStore } from '../../store/useAuthStore';
import { AccountStatus, UserRole, VerificationStatus } from '../../types';

interface ManagedRole {
  id: string;
  role: UserRole;
  verification_status: VerificationStatus;
}

interface ManagedUser {
  id: string;
  full_name: string;
  email: string;
  account_status: AccountStatus;
  user_roles: ManagedRole[];
}

interface AdminPermissionRow {
  user_id: string;
  permission: string;
}

const ADMIN_PERMISSIONS = [
  'admin.dashboard',
  'verification.review',
  'content.moderate',
  'analytics.read',
  'settings.manage',
  'users.read',
  'users.manage',
  'admin.manage'
];

const ASSIGNABLE_ROLES: UserRole[] = ['STUDENT', 'ALUMNI', 'LECTURER', 'ADMIN'];

export const AdminUsersPage: React.FC = () => {
  const currentUserId = useAuthStore((state) => state.user?.id);
  const permissions = useAuthStore((state) => state.adminPermissions);
  const canManageUsers = permissions.includes('users.manage') || permissions.includes('admin.manage');
  const isSuperAdmin = permissions.includes('admin.manage');
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [adminPermissionRows, setAdminPermissionRows] = useState<AdminPermissionRow[]>([]);
  const [search, setSearch] = useState('');
  const [roleDrafts, setRoleDrafts] = useState<Record<string, UserRole>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, AccountStatus>>({});
  const [permissionDrafts, setPermissionDrafts] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    if (!supabase) {
      setError('Configure Supabase to manage accounts.');
      setIsLoading(false);
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      const { data, error: usersError } = await supabase
        .from('profiles')
        .select('id,full_name,email,account_status,user_roles!user_roles_user_id_fkey(id,role,verification_status)')
        .order('full_name', { ascending: true })
        .limit(200);
      if (usersError) {
        setError(usersError.message);
        setUsers([]);
        return;
      }

      setUsers((data || []) as unknown as ManagedUser[]);
      if (isSuperAdmin) {
        const { data: permissionData, error: permissionError } = await supabase
          .from('admin_permissions')
          .select('user_id,permission');
        if (permissionError) {
          setError(permissionError.message);
          setAdminPermissionRows([]);
          return;
        }
        setAdminPermissionRows((permissionData || []) as AdminPermissionRow[]);
      } else {
        setAdminPermissionRows([]);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load accounts.');
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const visibleUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;
    return users.filter((user) =>
      user.full_name.toLowerCase().includes(term)
      || user.email.toLowerCase().includes(term)
    );
  }, [search, users]);

  const runAction = async (actionId: string, operation: () => Promise<{ error: { message: string } | null }>) => {
    setPendingAction(actionId);
    setError(null);
    setNotice(null);
    try {
      const result = await operation();
      if (result.error) {
        setError(result.error.message);
        return;
      }
      setNotice('Account access updated.');
      await loadUsers();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Unable to update account access.');
    } finally {
      setPendingAction(null);
    }
  };

  const assignRole = (user: ManagedUser) => {
    if (!supabase) {
      setError('Configure Supabase to manage accounts.');
      return;
    }
    const client = supabase;
    const role = roleDrafts[user.id] || 'STUDENT';
    void runAction(`role:${user.id}`, async () => {
      const { error: rpcError } = await client.rpc('assign_user_role', {
        target_user_id: user.id,
        requested_role: role
      });
      return { error: rpcError };
    });
  };

  const setAccountStatus = (user: ManagedUser) => {
    if (!supabase) {
      setError('Configure Supabase to manage accounts.');
      return;
    }
    const client = supabase;
    const nextStatus = statusDrafts[user.id] || user.account_status;
    const reason = reasons[user.id]?.trim() || '';
    if (nextStatus !== 'ACTIVE' && !reason) {
      setError('Provide a reason before suspending or disabling an account.');
      return;
    }
    void runAction(`status:${user.id}`, async () => {
      const { error: rpcError } = await client.rpc('set_account_status', {
        target_user_id: user.id,
        next_status: nextStatus,
        status_reason: reason || 'Account reactivated'
      });
      return { error: rpcError };
    });
  };

  const suspendRole = (role: ManagedRole, userId: string) => {
    if (!supabase) {
      setError('Configure Supabase to manage accounts.');
      return;
    }
    const client = supabase;
    const reason = reasons[userId]?.trim() || '';
    if (!reason) {
      setError('Provide a reason before suspending a role.');
      return;
    }
    void runAction(`revoke:${role.id}`, async () => {
      const { error: rpcError } = await client.rpc('revoke_user_role', {
        target_user_role_id: role.id,
        revoke_reason: reason
      });
      return { error: rpcError };
    });
  };

  const updateAdminPermission = (user: ManagedUser, permission: string, grant: boolean) => {
    if (!supabase) {
      setError('Configure Supabase to manage accounts.');
      return;
    }
    const client = supabase;
    void runAction(`permission:${user.id}`, async () => {
      const { error: rpcError } = await client.rpc('set_admin_permission', {
        target_user_id: user.id,
        permission_value: permission,
        should_grant: grant
      });
      return { error: rpcError };
    });
  };

  const deleteUserAccount = (user: ManagedUser) => {
    if (!supabase) {
      setError('Configure Supabase to manage accounts.');
      return;
    }
    if (user.id === currentUserId) {
      setError('You cannot permanently delete your own administrator account.');
      return;
    }
    const reason = reasons[user.id]?.trim() || '';
    if (!reason) {
      setError('Provide a reason before permanently deleting an account.');
      return;
    }
    if (!window.confirm(`Permanently delete ${user.full_name} (${user.email})? This cannot be undone.`)) {
      return;
    }

    const client = supabase;
    void runAction(`delete:${user.id}`, async () => {
      const { data, error: fnError } = await client.functions.invoke<{ error?: string }>(
        'admin-delete-user',
        { body: { targetUserId: user.id, reason } }
      );
      if (fnError) {
        let message = fnError.message;
        const context = (fnError as { context?: Response }).context;
        if (context && typeof context.json === 'function') {
          try {
            const parsed = (await context.json()) as { error?: string };
            if (parsed?.error) message = parsed.error;
          } catch {
            // Keep default message.
          }
        }
        return { error: { message } };
      }
      if (data?.error) return { error: { message: data.error } };
      return { error: null };
    });
  };

  return (
    <main className="py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#6252C0] dark:text-[#A69CFF]">User access</p>
          <h1 className="mt-1 text-2xl font-extrabold text-neutral-900 dark:text-white">Accounts and roles</h1>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
            Role changes are recorded as pending requests. Only verified roles grant platform access.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={() => void loadUsers()}
          isLoading={isLoading}
          icon={<RefreshCw aria-hidden="true" className="h-4 w-4" />}
        >
          Refresh
        </Button>
      </header>

      {error && (
        <p role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
          <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          {error}
        </p>
      )}
      {notice && <p role="status" className="mb-4 text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}

      <label htmlFor="account-search" className="mb-4 block max-w-md text-xs font-semibold text-neutral-700 dark:text-neutral-300">
        Search accounts
        <input
          id="account-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Name or email"
          className="mt-1.5 w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
        />
      </label>

      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-[#2C2F38] dark:bg-[#181A20]">
        {isLoading ? (
          <p role="status" className="p-6 text-sm text-neutral-600 dark:text-neutral-400">Loading accounts...</p>
        ) : visibleUsers.length === 0 ? (
          <div className="p-8 text-center">
            <h2 className="font-semibold text-neutral-900 dark:text-white">
              {users.length === 0 ? 'No accounts to manage' : 'No accounts match this search'}
            </h2>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {users.length === 0 ? 'Accounts created through Supabase Auth will appear here.' : 'Try a different name or email.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-neutral-100 dark:divide-[#2C2F38]">
            {visibleUsers.map((user) => {
              const isAdmin = user.user_roles.some((role) => role.role === 'ADMIN');
              return (
                <li key={user.id} className="p-5 sm:p-6">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div className="min-w-0">
                      <h2 className="font-semibold text-neutral-900 dark:text-white">{user.full_name}</h2>
                      <p className="mt-1 break-all text-xs text-neutral-500 dark:text-neutral-400">{user.email}</p>
                      <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-300">
                        Account status: <strong>{user.account_status}</strong>
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {user.user_roles.map((role) => (
                          <span key={role.id} className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 px-2 py-1 dark:border-[#2C2F38]">
                            <RoleBadge role={role.role} size="sm" showDot={false} />
                            <span className="text-[11px] text-neutral-600 dark:text-neutral-400">{role.verification_status}</span>
                            {canManageUsers && (
                              <button
                                type="button"
                                disabled={pendingAction === `revoke:${role.id}`}
                                onClick={() => suspendRole(role, user.id)}
                                aria-label={`Suspend ${role.role} role for ${user.full_name}`}
                                className="text-xs font-semibold text-rose-700 dark:text-rose-300 hover:underline disabled:cursor-not-allowed"
                              >
                                Suspend
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>

                    {canManageUsers && (
                      <div className="grid w-full gap-3 sm:grid-cols-2 xl:max-w-2xl">
                        <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                          Add role
                          <div className="mt-1.5 flex gap-2">
                            <select
                              aria-label={`Role to assign to ${user.full_name}`}
                              value={roleDrafts[user.id] || 'STUDENT'}
                              onChange={(event) => setRoleDrafts((current) => ({
                                ...current,
                                [user.id]: event.target.value as UserRole
                              }))}
                              className="min-w-0 flex-1 rounded-lg border border-neutral-200 px-2 py-2 text-xs dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
                            >
                              {ASSIGNABLE_ROLES.filter((role) => role !== 'ADMIN' || isSuperAdmin).map((role) => (
                                <option key={role} value={role}>{role}</option>
                              ))}
                            </select>
                            <Button
                              type="button"
                              size="sm"
                              isLoading={pendingAction === `role:${user.id}`}
                              onClick={() => assignRole(user)}
                              aria-label={`Assign selected role to ${user.full_name}`}
                            >
                              <UserPlus aria-hidden="true" className="h-4 w-4" />
                            </Button>
                          </div>
                        </label>
                        <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                          Account status
                          <div className="mt-1.5 flex gap-2">
                            <select
                              aria-label={`Account status for ${user.full_name}`}
                              value={statusDrafts[user.id] || user.account_status}
                              onChange={(event) => setStatusDrafts((current) => ({
                                ...current,
                                [user.id]: event.target.value as AccountStatus
                              }))}
                              className="min-w-0 flex-1 rounded-lg border border-neutral-200 px-2 py-2 text-xs dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
                            >
                              <option value="ACTIVE">ACTIVE</option>
                              <option value="SUSPENDED">SUSPENDED</option>
                              <option value="DISABLED">DISABLED</option>
                            </select>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              isLoading={pendingAction === `status:${user.id}`}
                              onClick={() => setAccountStatus(user)}
                            >
                              Save
                            </Button>
                          </div>
                        </label>
                        <label htmlFor={`account-reason-${user.id}`} className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 sm:col-span-2">
                          Reason for role or account change
                          <input
                            id={`account-reason-${user.id}`}
                            type="text"
                            value={reasons[user.id] || ''}
                            onChange={(event) => setReasons((current) => ({
                              ...current,
                              [user.id]: event.target.value
                            }))}
                            placeholder="Required for suspension, disabling, or deletion"
                            className="mt-1.5 w-full rounded-lg border border-neutral-200 px-3 py-2 text-xs dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
                          />
                        </label>
                        {isSuperAdmin && user.id !== currentUserId && (
                          <div className="sm:col-span-2 flex justify-end">
                            <Button
                              type="button"
                              size="sm"
                              variant="danger"
                              isLoading={pendingAction === `delete:${user.id}`}
                              onClick={() => deleteUserAccount(user)}
                              icon={<Trash2 aria-hidden="true" className="h-3.5 w-3.5" />}
                            >
                              Delete account
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {isSuperAdmin && isAdmin && (
                    <div className="mt-5 border-t border-neutral-100 pt-4 dark:border-[#2C2F38]">
                      <h3 className="flex items-center gap-2 text-xs font-bold text-neutral-800 dark:text-neutral-200">
                        <ShieldCheck aria-hidden="true" className="h-4 w-4" />
                        Administrator permissions
                      </h3>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {adminPermissionRows
                          .filter((permission) => permission.user_id === user.id)
                          .map((permission) => (
                            <span key={permission.permission} className="inline-flex items-center gap-2 rounded-lg bg-neutral-100 px-2.5 py-1.5 text-[11px] text-neutral-700 dark:bg-[#20232B] dark:text-neutral-300">
                              {permission.permission}
                              <button
                                type="button"
                                disabled={pendingAction === `permission:${user.id}`}
                                onClick={() => updateAdminPermission(user, permission.permission, false)}
                                aria-label={`Revoke ${permission.permission} from ${user.full_name}`}
                                className="font-semibold text-rose-700 dark:text-rose-300 hover:underline disabled:cursor-not-allowed"
                              >
                                Revoke
                              </button>
                            </span>
                          ))}
                      </div>
                      {user.user_roles.some((role) => role.role === 'ADMIN' && role.verification_status === 'APPROVED') && (
                        <div className="mt-3 flex max-w-md gap-2">
                          <select
                            aria-label={`Permission to grant to ${user.full_name}`}
                            value={permissionDrafts[user.id] || 'verification.review'}
                            onChange={(event) => setPermissionDrafts((current) => ({
                              ...current,
                              [user.id]: event.target.value
                            }))}
                            className="min-w-0 flex-1 rounded-lg border border-neutral-200 px-2 py-2 text-xs dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
                          >
                            {ADMIN_PERMISSIONS.map((permission) => (
                              <option key={permission} value={permission}>{permission}</option>
                            ))}
                          </select>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            isLoading={pendingAction === `permission:${user.id}`}
                            onClick={() => updateAdminPermission(
                              user,
                              permissionDrafts[user.id] || 'verification.review',
                              true
                            )}
                          >
                            Grant
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
};
