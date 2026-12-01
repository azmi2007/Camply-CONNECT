import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { UserRole } from '../../types';
import { hasAnyRole, hasPermission, Permission } from './permissions';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  requiredPermission?: Permission;
  redirectTo?: string;
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  requiredPermission,
  redirectTo = '/login',
  children
}) => {
  const location = useLocation();
  const {
    user,
    isAuthenticated,
    isLoading,
    activeRole,
    roleAssignments,
    adminPermissions,
    accountStatus
  } = useAuthStore();

  if (isLoading) {
    return (
      <div role="status" className="p-8 text-center text-sm text-neutral-500">
        Checking your CAMPLY access...
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to={redirectTo} state={{ from: location.pathname }} replace />;
  }

  if (accountStatus !== 'ACTIVE') {
    return <Navigate to="/account-status" replace />;
  }

  const activeAssignment = roleAssignments.find(
    (assignment) => assignment.role === activeRole
  );
  if (allowedRoles && (
    !activeRole
    || !hasAnyRole(activeRole, allowedRoles)
    || activeAssignment?.verification_status !== 'APPROVED'
  )) {
    const approvedRoleCount = roleAssignments.filter(
      (assignment) => assignment.verification_status === 'APPROVED'
    ).length;
    if (approvedRoleCount > 1 && !activeRole) {
      return <Navigate to="/select-role" state={{ from: location.pathname }} replace />;
    }
    if (activeAssignment?.verification_status === 'PENDING'
      || activeAssignment?.verification_status === 'REJECTED'
      || activeAssignment?.verification_status === 'SUSPENDED') {
      return <Navigate to="/verification-status" replace />;
    }
    return <Navigate to="/unauthorized" state={{ from: location.pathname }} replace />;
  }

  if (requiredPermission && !hasPermission(activeRole, requiredPermission, adminPermissions)) {
    return <Navigate to="/unauthorized" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
};
