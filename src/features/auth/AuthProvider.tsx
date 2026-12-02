import React, { createContext, useContext, useEffect } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { Profile, UserRole } from '../../types';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';

interface AuthContextValue {
  user: Profile | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  authError: string | null;
  logout: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, activeRole, isAuthenticated, logout, initialize, authError } = useAuthStore();

  useEffect(() => {
    let active = true;
    const subscription = isSupabaseConfigured && supabase
      ? supabase.auth.onAuthStateChange((_event, session) => {
          window.setTimeout(() => {
            if (active) {
              void useAuthStore.getState().syncAuthenticatedUser(session?.user || null);
            }
          }, 0);
        }).data.subscription
      : null;

    void initialize();
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [initialize]);

  return (
    <AuthContext.Provider
      value={{
        user,
        role: activeRole,
        isAuthenticated,
        logout,
        authError
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
};
