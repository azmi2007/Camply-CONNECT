import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { getAuthorizedDashboardRoute } from '../../features/permissions/permissions';

export const DashboardRedirect: React.FC = () => {
  const {
    user,
    isAuthenticated,
    isLoading,
    activeRole,
    roleAssignments,
    accountStatus,
    adminPermissions
  } = useAuthStore();

  if (isLoading) {
    return <div role="status" className="p-8 text-center text-sm text-neutral-500">Checking your CAMPLY access...</div>;
  }
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  if (accountStatus !== 'ACTIVE') return <Navigate to="/account-status" replace />;

  const approvedRoles = roleAssignments.filter(
    (assignment) => assignment.verification_status === 'APPROVED'
  );
  if (approvedRoles.length > 1 && !activeRole) {
    return <Navigate to="/select-role" replace />;
  }
  if (approvedRoles.length > 0) {
    const role = activeRole && approvedRoles.some((item) => item.role === activeRole)
      ? activeRole
      : approvedRoles[0].role;
    return <Navigate to={getAuthorizedDashboardRoute(role, adminPermissions)} replace />;
  }
  return <Navigate to="/verification-status" replace />;
};
