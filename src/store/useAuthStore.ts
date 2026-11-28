import { create } from 'zustand';
import { Profile, RegistrationInput, UserRole } from '../types';
import { authService, AuthResult } from '../features/auth/authService';
import { isSupabaseConfigured, supabase } from '../lib/supabase/client';
import { fetchProfileByAuthUserId, updateProfile as updateProfileRemote } from '../lib/supabase/api';

interface AuthState {
  user: Profile | null;
  isAuthenticated: boolean;
  activeRole: UserRole | null;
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

const initial = getInitialSession();

const clearSession = (set: (partial: Partial<AuthState>) => void) => {
  localStorage.removeItem(STORAGE_KEY);
  set({ user: null, isAuthenticated: false, activeRole: null });
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: initial.user,
  isAuthenticated: initial.isAuthenticated,
  activeRole: initial.activeRole,

  initializeAuth: async () => {
    if (!isSupabaseConfigured || !supabase) return;

    const { data, error } = await supabase.auth.getSession();
    if (error) {
      console.error('Unable to restore Supabase session:', error.message);
      return;
    }
    if (!data.session) {
      clearSession(set);
      return;
    }

    try {
      const profile = await fetchProfileByAuthUserId(data.session.user.id);
      if (!profile) {
        await authService.signOut();
        clearSession(set);
        return;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      set({ user: profile, activeRole: profile.role, isAuthenticated: true });
    } catch (profileError) {
      console.error('Unable to load the signed-in profile:', profileError);
    }
  },

  loginWithCredentials: async ({ identifier, password }) => {
    const res = await authService.authenticate({ identifier, password });
    if (res.success && res.user) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(res.user));
      set({
        user: res.user,
        isAuthenticated: true,
        activeRole: res.user.role
      });
    }
    return res;
  },

  register: async (profileData) => {
    const res = await authService.registerMember(profileData);
    if (res.success && res.user) {
      if (!res.requiresEmailConfirmation) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(res.user));
        set({
          user: res.user,
          isAuthenticated: true,
          activeRole: res.user.role
        });
      }
    }
    return res;
  },

  logout: () => {
    void authService.signOut();
    clearSession(set);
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
