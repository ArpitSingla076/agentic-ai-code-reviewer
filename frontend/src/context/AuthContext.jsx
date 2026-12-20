import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TOKEN_STORAGE_KEY } from '../services/api.js';
import { getMeRequest, loginRequest, registerRequest } from '../services/authService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  useEffect(() => {
    let active = true;

    const hydrateUser = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const data = await getMeRequest();
        if (active) setUser(data.user);
      } catch (err) {
        if (active && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
          clearSession();
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    hydrateUser();
    return () => {
      active = false;
    };
  }, [token, clearSession]);

  const register = useCallback(
    async (payload) => {
      const data = await registerRequest(payload);
      persistSession(data.token, data.user);
      return data.user;
    },
    [persistSession]
  );

  const login = useCallback(
    async (payload) => {
      const data = await loginRequest(payload);
      persistSession(data.token, data.user);
      return data.user;
    },
    [persistSession]
  );

  const refreshUser = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_STORAGE_KEY)) return null;
    const data = await getMeRequest();
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      register,
      login,
      logout: clearSession,
      refreshUser,
    }),
    [user, token, loading, register, login, clearSession, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
