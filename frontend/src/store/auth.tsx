import { createContext, useContext, useMemo, useState } from 'react';
import type { PropsWithChildren } from 'react';

import type { UserProfile } from '../api/clinic';

interface AuthValue {
  user: UserProfile | null;
  token: string | null;
  login: (token: string, user: UserProfile) => void;
  logout: () => void;
  syncUser: (user: UserProfile) => void;
}

const AuthCtx = createContext<AuthValue | null>(null);

const tokenKey = 'clinic_token';
const userKey = 'clinic_user';

function readStoredUser(): UserProfile | null {
  const raw = localStorage.getItem(userKey);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(tokenKey));
  const [user, setUser] = useState<UserProfile | null>(() => readStoredUser());

  const value = useMemo<AuthValue>(
    () => ({
      user,
      token,
      login: (nextToken, nextUser) => {
        localStorage.setItem(tokenKey, nextToken);
        localStorage.setItem(userKey, JSON.stringify(nextUser));
        setToken(nextToken);
        setUser(nextUser);
      },
      logout: () => {
        localStorage.removeItem(tokenKey);
        localStorage.removeItem(userKey);
        setToken(null);
        setUser(null);
      },
      syncUser: (nextUser) => {
        localStorage.setItem(userKey, JSON.stringify(nextUser));
        setUser(nextUser);
      }
    }),
    [token, user]
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) {
    throw new Error('认证上下文未初始化');
  }
  return ctx;
}
