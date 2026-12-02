import { create } from 'zustand';
import { User } from '@supabase/supabase-js';
import { AccountStatus, Profile, UserRole, UserRoleAssignment } from '../types';
import {
  authService,
  AuthContextData,
  AuthResult,
  ProfileUpdateResult,
  RegistrationInput
} from '../features/auth/authService';
import { isSupabaseConfigured, supabase } from '../lib/supabase/client';

interface AuthState {
  user: Profile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  activeRole: UserRole | null;
  roleAssignments: UserRoleAssignment[];
  adminPermissions: string[];
  accountStatus: AccountStatus | null;
  authError: string | null;
  initialize: () => Promise<void>;
  syncAuthenticatedUser: (user: User | null) => Promise<void>;
  loginWithCredentials: (identifier: string, password: string) => Promise<AuthResult>;
  register: (input: RegistrationInput) => Promise<AuthResult>;
  selectActiveRole: (role: UserRole) => boolean;
  logout: () => Promise<boolean>;
  updateProfile: (updates: Partial<Profile>) => Promise<ProfileUpdateResult>;
}

const createAuthenticatedState = (
  context: AuthContextData,
  activeRole: UserRole | null
) => {
  const profileRole =
    activeRole ||
    context.roles.find((assignment) => assignment.verification_status === 'APPROVED')?.role ||
    context.roles[0].role;
  const roleAssignment = context.roles.find((assignment) => assignment.role === profileRole);
  return {
    user: {
      ...context.user,
      role: profileRole,
      role_verification_status: roleAssignment?.verification_status || 'PENDING'
    },
    isAuthenticated: true,
    activeRole,
    roleAssignments: context.roles,
    adminPermissions: context.adminPermissions,
    accountStatus: context.user.account_status || 'ACTIVE'
  };
};

const getSingleApprovedRole = (context: AuthContextData): UserRole | null => {
  const approvedRoles = context.roles.filter(
    (assignment) => assignment.verification_status === 'APPROVED'
  );
  return approvedRoles.length === 1 ? approvedRoles[0].role : null;
};

const getRestoredActiveRole = (
  context: AuthContextData,
  currentRole: UserRole | null
): UserRole | null => {
  const approvedRoles = context.roles.filter(
    (assignment) => assignment.verification_status === 'APPROVED'
  );
  if (currentRole && approvedRoles.some((assignment) => assignment.role === currentRole)) {
    return currentRole;
  }
  if (approvedRoles.some((assignment) => assignment.role === context.user.role)) {
    return context.user.role;
  }
  return getSingleApprovedRole(context);
};

const clearLegacySession = () => {
  try {
    localStorage.removeItem('camply_auth_session');
  } catch {
    // Supabase session persistence is managed by the Supabase client.
  }
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  activeRole: null,
  roleAssignments: [],
  adminPermissions: [],
  accountStatus: null,
  authError: null,

  initialize: async () => {
    clearLegacySession();
    if (!isSupabaseConfigured || !supabase) {
      set({ isLoading: false, authError: null });
      return;
    }

    set({ isLoading: true, authError: null });
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      set({ isLoading: false, authError: error.message });
      return;
    }
    if (!data.session?.user) {
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        activeRole: null,
        roleAssignments: [],
        adminPermissions: [],
        accountStatus: null
      });
      return;
    }
    await get().syncAuthenticatedUser(data.session.user);
  },

  syncAuthenticatedUser: async (authenticatedUser) => {
    if (!authenticatedUser) {
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        activeRole: null,
        roleAssignments: [],
        adminPermissions: [],
        accountStatus: null,
        authError: null
      });
      return;
    }

    set({ isLoading: true, authError: null });
    const result = await authService.loadCurrentUser(authenticatedUser);
    if (!result.success || !result.context) {
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        activeRole: null,
        roleAssignments: [],
        adminPermissions: [],
        accountStatus: null,
        authError: result.error || 'Unable to load account authorization.'
      });
      if (supabase && isSupabaseConfigured) await supabase.auth.signOut().catch(() => undefined);
      return;
    }

    const restoredRole = getRestoredActiveRole(result.context, get().activeRole);
    set({
      ...createAuthenticatedState(result.context, restoredRole),
      isLoading: false,
      authError: null
    });
  },

  loginWithCredentials: async (identifier, password) => {
    set({ isLoading: true, authError: null });
    const result = await authService.authenticate(identifier, password);
    if (!result.success || !result.context) {
      set({ isLoading: false, authError: result.error || 'Authentication failed.' });
      return result;
    }
    const singleRole = getSingleApprovedRole(result.context);
    set({
      ...createAuthenticatedState(result.context, singleRole),
      isLoading: false,
      authError: null
    });
    return result;
  },

  register: async (input) => {
    set({ isLoading: true, authError: null });
    const result = await authService.registerMember(input);
    if (result.success && result.context) {
      const singleRole = getSingleApprovedRole(result.context);
      set({
        ...createAuthenticatedState(result.context, singleRole),
        isLoading: false,
        authError: null
      });
    } else {
      set({
        isLoading: false,
        authError: result.success ? null : result.error || 'Registration failed.'
      });
    }
    return result;
  },

  selectActiveRole: (role) => {
    const state = get();
    if (state.accountStatus !== 'ACTIVE') return false;
    const assignment = state.roleAssignments.find(
      (item) => item.role === role && item.verification_status === 'APPROVED'
    );
    if (!assignment) return false;

    try {
      localStorage.setItem('camply_active_role', role);
    } catch {
      // The selected role is held in memory when storage is unavailable.
    }
    if (!state.user) return false;
    set({
      activeRole: role,
      user: {
        ...state.user,
        role,
        role_verification_status: assignment.verification_status
      }
    });
    return true;
  },

  logout: async () => {
    try {
      await authService.signOut();
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        activeRole: null,
        roleAssignments: [],
        adminPermissions: [],
        accountStatus: null,
        authError: null
      });
      try {
        localStorage.removeItem('camply_active_role');
      } catch {
        // The Supabase session is already cleared.
      }
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to sign out.';
      set({ authError: message });
      return false;
    }
  },

  updateProfile: async (updates) => {
    const { user, activeRole } = get();
    if (!user) return { success: false, error: 'You must be signed in to edit your profile.' };
    const result = await authService.updateProfile(user.id, activeRole || user.role, updates);
    if (!result.success || !result.profile) return result;

    const updatedProfile = { ...result.profile };
    delete updatedProfile.role;
    delete updatedProfile.role_verification_status;
    delete updatedProfile.account_status;
    delete updatedProfile.admin_permissions;
    set((state) => (state.user ? { user: { ...state.user, ...updatedProfile } } : state));
    return result;
  }
}));
