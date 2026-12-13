import { useCallback, useEffect, useState } from 'react';
import { AUTH_UNAUTHORIZED_EVENT, clearStoredToken } from '../services/api';
import {
  fetchCurrentUser,
  hasStoredToken,
  signIn,
  signOut,
  signUp,
} from '../services/authService';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(() => hasStoredToken());

  const refreshUser = useCallback(async () => {
    if (!hasStoredToken()) {
      setUser(null);
      setIsLoading(false);
      return null;
    }

    try {
      const profile = await fetchCurrentUser();
      setUser(profile);
      return profile;
    } catch {
      clearStoredToken();
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    if (hasStoredToken()) {
      fetchCurrentUser()
        .then((profile) => {
          if (active) setUser(profile);
        })
        .catch(() => {
          clearStoredToken();
          if (active) setUser(null);
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }

    const handleUnauthorized = () => {
      setUser(null);
      setIsLoading(false);
    };

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      active = false;
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const authResponse = await signIn(credentials);
    if (authResponse?.user) {
      setUser(authResponse.user);
    }
    return authResponse;
  }, []);

  const register = useCallback(async (payload) => {
    const authResponse = await signUp(payload);
    if (authResponse?.user) {
      setUser(authResponse.user);
    }
    return authResponse;
  }, []);

  const logout = useCallback(() => {
    signOut();
    setUser(null);
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isLoading,
    login,
    register,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
