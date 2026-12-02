import { EventItem, JobVacancy, Profile, UserRole } from '../../types';

export type Permission =
  | 'users.read'
  | 'users.manage'
  | 'events.read'
  | 'events.create'
  | 'events.update.own'
  | 'events.update.any'
  | 'events.delete.own'
  | 'events.delete.any'
  | 'events.moderate'
  | 'announcements.read'
  | 'announcements.publish'
  | 'jobs.read'
  | 'jobs.publish'
  | 'jobs.update.own'
  | 'jobs.moderate'
  | 'analytics.read'
  | 'analytics.read.academic'
  | 'analytics.read.full'
  | 'alumni.verify'
  | 'verification.review'
  | 'content.moderate'
  | 'admin.manage'
  | 'admin.dashboard'
  | 'settings.manage'
  | 'lecturer.dashboard'
  | 'profile.campus'
  | 'mentorship.request'
  | 'connections.create';

export const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  ADMIN: new Set<Permission>([
    'admin.dashboard'
  ]),
  LECTURER: new Set<Permission>([
    'users.read',
    'events.read',
    'events.create',
    'events.update.own',
    'events.delete.own',
    'events.moderate', // Academic event oversight
    'announcements.read',
    'announcements.publish',
    'jobs.read',
    'jobs.publish', // Authorized academic/research roles
    'jobs.update.own',
    'analytics.read',
    'analytics.read.academic',
    'lecturer.dashboard',
    'profile.campus',
    'mentorship.request',
    'connections.create'
  ]),
  ALUMNI: new Set<Permission>([
    'users.read',
    'events.read',
    'events.create',
    'events.update.own',
    'events.delete.own',
    'announcements.read',
    'jobs.read',
    'jobs.publish',
    'jobs.update.own',
    'analytics.read',
    'profile.campus',
    'mentorship.request',
    'connections.create'
  ]),
  STUDENT: new Set<Permission>([
    'users.read',
    'events.read',
    'events.create',
    'events.update.own',
    'events.delete.own',
    'announcements.read',
    'jobs.read', // Can view & apply, cannot publish vacancies
    'analytics.read', // Read-only public campus overview
    'profile.campus',
    'mentorship.request',
    'connections.create'
  ])
};

export function hasPermission(
  role: UserRole | undefined | null,
  permission: Permission,
  adminPermissions: readonly string[] = []
): boolean {
  if (!role) return false;
  if (role === 'ADMIN') {
    return adminPermissions.includes(permission)
      || adminPermissions.includes('admin.manage')
      || (permission === 'users.read' && adminPermissions.includes('users.manage'));
  }
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function hasAnyRole(role: UserRole | undefined | null, allowedRoles: UserRole[]): boolean {
  if (!role) return false;
  return allowedRoles.includes(role);
}

const ROLE_RETURN_PREFIXES: Record<UserRole, string[]> = {
  ADMIN: ['/admin'],
  LECTURER: ['/dashboard/lecturer'],
  ALUMNI: ['/dashboard/alumni'],
  STUDENT: ['/dashboard/student']
};

const SHARED_RETURN_ROUTES = ['/dashboard', '/settings', '/announcements'];

export function isReturnRouteAllowed(path: string, role: UserRole | undefined | null): boolean {
  if (!role) return false;

  const normalized = path.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (SHARED_RETURN_ROUTES.includes(normalized)) return true;

  return ROLE_RETURN_PREFIXES[role].some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export function canEditEvent(user: Profile | null, event: EventItem): boolean {
  if (!user || user.role_verification_status !== 'APPROVED') return false;
  if (user.role === 'ADMIN' && user.admin_permissions?.includes('content.moderate')) return true;
  if (hasPermission(user.role, 'events.update.any', user.admin_permissions)) return true;
  return hasPermission(user.role, 'events.update.own', user.admin_permissions) && event.organizer_id === user.id;
}

export function canDeleteEvent(user: Profile | null, event: EventItem): boolean {
  if (!user || user.role_verification_status !== 'APPROVED') return false;
  if (user.role === 'ADMIN' && user.admin_permissions?.includes('content.moderate')) return true;
  if (hasPermission(user.role, 'events.delete.any', user.admin_permissions)) return true;
  return hasPermission(user.role, 'events.delete.own', user.admin_permissions) && event.organizer_id === user.id;
}

export function canEditJob(user: Profile | null, job: JobVacancy): boolean {
  if (!user || user.role_verification_status !== 'APPROVED') return false;
  if (user.role === 'ADMIN' && user.admin_permissions?.includes('content.moderate')) return true;
  if (hasPermission(user.role, 'jobs.moderate', user.admin_permissions)) return true;
  return hasPermission(user.role, 'jobs.update.own', user.admin_permissions) && job.poster_id === user.id;
}

export function getDefaultDashboardRoute(role: UserRole | undefined | null): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'LECTURER':
      return '/dashboard/lecturer';
    case 'ALUMNI':
      return '/dashboard/alumni';
    case 'STUDENT':
      return '/dashboard/student';
    default:
      return '/login';
  }
}

export function getAuthorizedDashboardRoute(
  role: UserRole | undefined | null,
  adminPermissions: readonly string[] = []
): string {
  if (role !== 'ADMIN') return getDefaultDashboardRoute(role);
  if (adminPermissions.includes('admin.dashboard')) return '/admin';
  if (adminPermissions.includes('verification.review')) return '/admin/verification';
  if (adminPermissions.includes('users.read') || adminPermissions.includes('users.manage')) return '/admin/users';
  if (adminPermissions.includes('content.moderate')) return '/admin/events';
  if (adminPermissions.includes('analytics.read')) return '/admin/analytics';
  if (adminPermissions.includes('settings.manage')) return '/admin/settings';
  if (adminPermissions.includes('admin.manage')) return '/admin';
  return '/unauthorized';
}
