import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';

/**
 * Keeps public pages browseable while requiring an authenticated, active,
 * and role-verified session before an action can create or change member data.
 */
export const useRequireAuthentication = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const accountStatus = useAuthStore((state) => state.accountStatus);
  const activeRole = useAuthStore((state) => state.activeRole);
  const roleAssignments = useAuthStore((state) => state.roleAssignments);

  return useCallback(() => {
    const from = `${location.pathname}${location.search}${location.hash}`;

    if (!isAuthenticated) {
      navigate('/login', { state: { from } });
      return false;
    }

    if (accountStatus !== 'ACTIVE') {
      navigate('/account-status');
      return false;
    }

    if (!activeRole) {
      const approvedRoles = roleAssignments.filter(
        (assignment) => assignment.verification_status === 'APPROVED'
      );
      if (approvedRoles.length > 1) {
        navigate('/select-role', { state: { from } });
      } else {
        navigate('/verification-status');
      }
      return false;
    }

    return true;
  }, [
    accountStatus,
    activeRole,
    isAuthenticated,
    location.hash,
    location.pathname,
    location.search,
    navigate,
    roleAssignments
  ]);
};
