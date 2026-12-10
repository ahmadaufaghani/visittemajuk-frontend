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
import toast from 'react-hot-toast';
import { resolveStoredSessionChange } from '../utils/storedSession';

const USER_STORAGE_KEY = 'admin_user';
const TOKEN_STORAGE_KEY = 'admin_token';
const SESSION_ENDED_ELSEWHERE_TOAST_ID = 'admin-session-ended-elsewhere';

const parseStoredUser = (savedUser: string | null): AuthUser | null => {
  if (!savedUser) {
    return null;
  }

  try {
    return JSON.parse(savedUser) as AuthUser;
  } catch {
    return null;
  }
};

const storedUser = (): AuthUser | null => {
  const savedUser = localStorage.getItem(USER_STORAGE_KEY);
  const user = parseStoredUser(savedUser);

  if (savedUser && !user) {
    localStorage.removeItem(USER_STORAGE_KEY);
  }

  return user;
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

  const hasActiveSession = useCallback(() => tokenRef.current !== null, []);

  const clearSession = useCallback(() => {
    const clearedToken = tokenRef.current;

    setActiveToken(null);
    setUser(null);

    // Another tab may already have stored a newer session; only remove the one being cleared.
    if (clearedToken !== null && localStorage.getItem(TOKEN_STORAGE_KEY) === clearedToken) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  }, [setActiveToken]);

  const updateSession = useCallback((auth: AuthPayload) => {
    setActiveToken(auth.token);
    setUser(auth.user);
    // Write the user before the token: other tabs react to the token key and read the user then.
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(auth.user));
    localStorage.setItem(TOKEN_STORAGE_KEY, auth.token);
  }, [setActiveToken]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== localStorage) return;
      if (event.key !== TOKEN_STORAGE_KEY && event.key !== null) return;

      // The event is queued, so storage may already hold a newer value than event.newValue.
      const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);

      switch (resolveStoredSessionChange(tokenRef.current, storedToken)) {
        case 'ignore':
          return;
        case 'clear':
          // The other tab already revoked the token and cleared storage.
          setActiveToken(null);
          setUser(null);
          toast.error('Sesi admin berakhir di tab lain. Silakan login kembali.', {
            id: SESSION_ENDED_ELSEWHERE_TOAST_ID,
          });
          return;
        case 'adopt': {
          const nextUser = parseStoredUser(localStorage.getItem(USER_STORAGE_KEY));

          setActiveToken(nextUser ? storedToken : null);
          setUser(nextUser);
          return;
        }
      }
    };

    window.addEventListener('storage', handleStorage);

    return () => window.removeEventListener('storage', handleStorage);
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
        // Another tab may have replaced the session while this request was in flight.
        if (tokenRef.current !== savedToken) return;

        setUser(currentUser);

        if (localStorage.getItem(TOKEN_STORAGE_KEY) === savedToken) {
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(currentUser));
        }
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
    hasActiveSession,
    isLoading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
