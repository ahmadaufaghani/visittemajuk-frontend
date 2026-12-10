import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  getCurrentUser,
  loginRequest,
  logoutRequest,
  type AuthPayload,
  type AuthUser,
} from '../services/authApi';
import { AuthContext } from './authContextValue';
import { ApiError, setUnauthorizedHandler } from '../lib/api';

const USER_STORAGE_KEY = 'admin_user';
const TOKEN_STORAGE_KEY = 'admin_token';

const storedUser = (): AuthUser | null => {
  const savedUser = localStorage.getItem(USER_STORAGE_KEY);

  if (!savedUser) {
    return null;
  }

  try {
    return JSON.parse(savedUser) as AuthUser;
  } catch {
    localStorage.removeItem(USER_STORAGE_KEY);
    return null;
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Updated synchronously with every session change, so a 401 that arrives right after
  // the token changes is compared with the current token, not the one from the last render.
  const tokenRef = useRef<string | null>(null);

  const setActiveToken = useCallback((nextToken: string | null) => {
    tokenRef.current = nextToken;
    setToken(nextToken);
  }, []);

  const clearSession = useCallback(() => {
    setActiveToken(null);
    setUser(null);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  }, [setActiveToken]);

  const updateSession = useCallback((auth: AuthPayload) => {
    setActiveToken(auth.token);
    setUser(auth.user);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(auth.user));
    localStorage.setItem(TOKEN_STORAGE_KEY, auth.token);
  }, [setActiveToken]);

  useEffect(
    () =>
      setUnauthorizedHandler((requestToken) => {
        if (requestToken === tokenRef.current) {
          clearSession();
        }
      }),
    [clearSession],
  );

  useEffect(() => {
    const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);

    if (!savedToken) {
      setIsLoading(false);
      return;
    }

    setActiveToken(savedToken);
    setUser(storedUser());

    getCurrentUser(savedToken)
      .then((currentUser) => {
        setUser(currentUser);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(currentUser));
      })
      .catch((saveError: unknown) => {
        if (
          saveError instanceof ApiError &&
          (saveError.status === 401 || saveError.status === 403) &&
          tokenRef.current === savedToken
        ) {
          clearSession();
        }
      })
      .finally(() => setIsLoading(false));
  }, [clearSession, setActiveToken]);

  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      const auth = await loginRequest(username, password);

      updateSession(auth);

      return true;
    } catch (loginError: unknown) {
      if (loginError instanceof ApiError && loginError.status === 401) {
        return false;
      }

      throw loginError;
    }
  };

  const logout = () => {
    const currentToken = tokenRef.current;

    clearSession();

    if (currentToken) {
      // The session is already cleared locally; a revoked or expired token makes this fail.
      logoutRequest(currentToken).catch(() => {});
    }
  };

  const value = {
    user,
    token,
    login,
    logout,
    updateSession,
    isAuthenticated: !!user && !!token,
    isLoading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
