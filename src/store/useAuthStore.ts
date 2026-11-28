import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { Profile, RegistrationInput, UserRole } from '../types';
import { authService, AuthResult } from '../features/auth/authService';
import { isSupabaseConfigured, supabase } from '../lib/supabase/client';
import { getSession as getRemoteSession, signOut as signOutRemote } from '../lib/supabase/api/auth';
import { fetchProfileByAuthUserId, updateProfile as updateProfileRemote } from '../lib/supabase/api';

interface AuthState {
  user: Profile | null;
  isAuthenticated: boolean;
  activeRole: UserRole | null;
  isInitializing: boolean;
  initializeAuth: () => Promise<void>;
  loginWithCredentials: (params: {
    identifier: string;
    password: string;
  }) => Promise<AuthResult>;
  register: (profileData: RegistrationInput) => Promise<AuthResult>;
  logout: () => void;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
}

const STORAGE_KEY = 'camply_auth_session';

const getInitialSession = (): { user: Profile | null; activeRole: UserRole | null; isAuthenticated: boolean } => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Profile;
      if (parsed && parsed.id && parsed.role) {
        return { user: parsed, activeRole: parsed.role, isAuthenticated: true };
      }
    }
  } catch {
    // ignore invalid stored session
  }
  return {
    user: null,
    activeRole: null,
    isAuthenticated: false
  };
};

const emptySession = { user: null, activeRole: null, isAuthenticated: false };
const initial = isSupabaseConfigured ? emptySession : getInitialSession();

const clearAuthenticatedSession = () => {
  localStorage.removeItem(STORAGE_KEY);
  useAuthStore.setState({
    user: null,
    isAuthenticated: false,
    activeRole: null,
    isInitializing: false
  });
};

const setAuthenticatedProfile = (profile: Profile) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  useAuthStore.setState({
    user: profile,
    isAuthenticated: true,
    activeRole: profile.role
  });
};

const syncSession = async (session: Session | null) => {
  if (!session) {
    clearAuthenticatedSession();
    return;
  }

  try {
    const profile = await fetchProfileByAuthUserId(session.user.id);
    if (!profile) {
      await signOutRemote().catch(() => undefined);
      clearAuthenticatedSession();
      return;
    }
    setAuthenticatedProfile(profile);
  } catch (error) {
    console.error('Unable to load the signed-in profile:', error);
    clearAuthenticatedSession();
  }
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: initial.user,
  isAuthenticated: initial.isAuthenticated,
  activeRole: initial.activeRole,
  isInitializing: isSupabaseConfigured,

  initializeAuth: async () => {
    if (!isSupabaseConfigured || !supabase) {
      set({ isInitializing: false });
      return;
    }

    set({ isInitializing: true });
    try {
      const session = await getRemoteSession();
      await syncSession(session);
    } catch (error) {
      console.error('Unable to restore Supabase session:', error);
      clearAuthenticatedSession();
    } finally {
      set({ isInitializing: false });
    }
  },

  loginWithCredentials: async ({ identifier, password }) => {
    const res = await authService.authenticate({ identifier, password });
    if (res.success && res.user) {
      setAuthenticatedProfile(res.user);
    }
    return res;
  },

  register: async (profileData) => {
    const res = await authService.registerMember(profileData);
    if (res.success && res.user && !res.requiresEmailConfirmation) {
      setAuthenticatedProfile(res.user);
    }
    return res;
  },

  logout: () => {
    void authService.signOut();
    clearAuthenticatedSession();
  },

  updateProfile: async (updates) => {
    const current = get().user;
    if (!current) return;

    // Users cannot elevate their own role client-side.
    const { role: _ignoredRole, ...safeUpdates } = updates;
    let updated: Profile = { ...current, ...safeUpdates };

    if (isSupabaseConfigured) {
      try {
        const remote = await updateProfileRemote(current.id, safeUpdates);
        if (!remote) return;
        updated = remote;
      } catch (error) {
        console.error('Unable to save profile changes:', error);
        return;
      }
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    set({ user: updated });
  }
}));

if (supabase) {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      clearAuthenticatedSession();
      return;
    }

    if (
      event === 'SIGNED_IN' ||
      event === 'TOKEN_REFRESHED' ||
      event === 'PASSWORD_RECOVERY' ||
      event === 'USER_UPDATED'
    ) {
      void syncSession(session);
    }
  });
}
