import { createContext, useContext } from 'react';
import type { AuthPayload, AuthUser } from '../services/authApi';

export interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  updateSession: (auth: AuthPayload) => void;
  isAuthenticated: boolean;
  /**
   * Whether a session token is active right now. Unlike `token` and
   * `isAuthenticated`, which change after the next render, this reads the
   * current token, so a `catch` block sees a session cleared by a 401 at once.
   */
  hasActiveSession: () => boolean;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
