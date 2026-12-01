import React from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { UserRole } from '../../types';
import { hasAnyRole, hasPermission, Permission } from './permissions';

interface PermissionGateProps {
  permission?: Permission;
  allowedRoles?: UserRole[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export const PermissionGate: React.FC<PermissionGateProps> = ({
  permission,
  allowedRoles,
  fallback = null,
  children
}) => {
  const { user, isAuthenticated, activeRole, roleAssignments, adminPermissions, accountStatus } = useAuthStore();

  if (!isAuthenticated || !user) {
    return <>{fallback}</>;
  }

  const assignment = roleAssignments.find((item) => item.role === activeRole);
  if (accountStatus !== 'ACTIVE' || assignment?.verification_status !== 'APPROVED') {
    return <>{fallback}</>;
  }

  if (allowedRoles && (!activeRole || !hasAnyRole(activeRole, allowedRoles))) {
    return <>{fallback}</>;
  }

  if (permission && !hasPermission(activeRole, permission, adminPermissions)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};
