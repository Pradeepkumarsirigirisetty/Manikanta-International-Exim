import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { AuthUser } from '@/schemas/auth';

interface AuthSessionState {
  token: string | null;
  user: AuthUser | null;
}

interface AuthContextValue extends AuthSessionState {
  isAuthenticated: boolean;
  isAdmin: boolean;
  setSession: (token: string, user: AuthUser) => void;
  updateUser: (user: AuthUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Stores the authenticated JWT session strictly in React memory (no browser storage)
 * to comply with strict XSS and security audit policies.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<AuthSessionState>({
    token: null,
    user: null,
  });

  const setSession = useCallback((token: string, user: AuthUser) => {
    setSessionState({ token, user });
  }, []);

  const updateUser = useCallback((user: AuthUser) => {
    setSessionState((current) => (current.token ? { ...current, user } : current));
  }, []);

  const logout = useCallback(() => {
    setSessionState({ token: null, user: null });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token: session.token,
      user: session.user,
      isAuthenticated: Boolean(session.token && session.user),
      isAdmin: session.user?.role === 'admin',
      setSession,
      updateUser,
      logout,
    }),
    [session.token, session.user, setSession, updateUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
