import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AUTH_SESSION_UPDATED_EVENT,
  AUTH_UNAUTHORIZED_EVENT,
  clearStoredToken,
  getAccessTokenExpiresAt,
  getStoredToken,
} from '../services/api';
import {
  fetchCurrentUser,
  restoreSession,
  signIn,
  signOut,
  signUp,
  verifyRegistrationOtp,
} from '../services/authService';
import { invalidateSolvedSlugsCache } from '../services/profileService';
import { isDefinitiveAuthError, isRefreshSkippedError } from '../utils/authRetryUtils';
import { AUTH_SYNC_EVENTS, createAuthSyncBus, hasSessionHint } from '../utils/authSessionSync';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(() => hasSessionHint());
  const renewalTimerRef = useRef(null);

  const clearRenewalTimer = useCallback(() => {
    if (renewalTimerRef.current) {
      window.clearTimeout(renewalTimerRef.current);
      renewalTimerRef.current = null;
    }
  }, []);

  const scheduleProactiveRenewal = useCallback(
    (expiresInMs) => {
      clearRenewalTimer();
      const ttl =
        typeof expiresInMs === 'number' && expiresInMs > 0
          ? expiresInMs
          : Math.max(0, getAccessTokenExpiresAt() - Date.now());
      if (!ttl) return;

      // Refresh ~60s before short-lived access token expires (minimum 15s guard for short test TTLs)
      // Add slight random jitter so multiple tabs opened together do not trigger renewal simultaneously.
      const baseDelay = Math.max(15_000, ttl - 60_000);
      const jitterMs = Math.min(10_000, Math.floor(ttl * 0.05));
      const delay = baseDelay + Math.floor(Math.random() * jitterMs);
      renewalTimerRef.current = window.setTimeout(async function runRenewal() {
        if (!hasSessionHint()) return;
        try {
          const refreshed = await restoreSession({ broadcast: true });
          if (refreshed?.user) {
            setUser(refreshed.user);
            // AUTH_SESSION_UPDATED_EVENT listener will reschedule the next renewal timer
          }
        } catch (error) {
          if (isDefinitiveAuthError(error) || isRefreshSkippedError(error)) {
            clearStoredToken();
            invalidateSolvedSlugsCache();
            setUser(null);
          }
          // Transient network/5xx errors leave the session intact for later retry.
        }
      }, delay);
    },
    [clearRenewalTimer],
  );

  const refreshUser = useCallback(async () => {
    if (!getStoredToken() && !hasSessionHint()) {
      clearRenewalTimer();
      setUser(null);
      setIsLoading(false);
      return null;
    }

    try {
      if (!getStoredToken()) {
        const refreshed = await restoreSession({ broadcast: false });
        if (refreshed?.user) {
          setUser(refreshed.user);
          scheduleProactiveRenewal(refreshed.expiresInMs);
          return refreshed.user;
        }
      }
      const profile = await fetchCurrentUser();
      setUser(profile);
      return profile;
    } catch (error) {
      if (isDefinitiveAuthError(error) || isRefreshSkippedError(error)) {
        clearRenewalTimer();
        clearStoredToken();
        invalidateSolvedSlugsCache();
        setUser(null);
      }
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [clearRenewalTimer, scheduleProactiveRenewal]);

  useEffect(() => {
    let active = true;

    if (hasSessionHint()) {
      restoreSession({ broadcast: false })
        .then((authResponse) => {
          if (!active) return;
          if (authResponse?.user) {
            setUser(authResponse.user);
            scheduleProactiveRenewal(authResponse.expiresInMs);
          } else {
            clearStoredToken();
            setUser(null);
          }
        })
        .catch((error) => {
          if (!active) return;
          if (isDefinitiveAuthError(error) || isRefreshSkippedError(error)) {
            clearStoredToken();
            invalidateSolvedSlugsCache();
            setUser(null);
          }
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }

    const handleUnauthorized = () => {
      clearRenewalTimer();
      clearStoredToken();
      invalidateSolvedSlugsCache();
      if (active) {
        setUser(null);
        setIsLoading(false);
      }
    };

    const handleSessionUpdated = (event) => {
      const detail = event?.detail;
      if (!active || !detail?.user) return;
      setUser(detail.user);
      scheduleProactiveRenewal(detail.expiresInMs);
    };

    const syncBus = createAuthSyncBus({
      onEvent: ({ type }) => {
        if (!active) return;
        if (type === AUTH_SYNC_EVENTS.LOGOUT || type === AUTH_SYNC_EVENTS.SESSION_EXPIRED) {
          clearRenewalTimer();
          clearStoredToken();
          invalidateSolvedSlugsCache();
          setUser(null);
          setIsLoading(false);
          return;
        }
        if (type === AUTH_SYNC_EVENTS.LOGIN || type === AUTH_SYNC_EVENTS.REFRESHED) {
          // Only call /api/auth/refresh if this tab does not yet hold an active access token
          // or was logged out when another tab signed in.
          if ((!getStoredToken() && hasSessionHint()) || type === AUTH_SYNC_EVENTS.LOGIN) {
            setIsLoading((prev) => prev || !getStoredToken());
            restoreSession({ broadcast: false })
              .then((authResponse) => {
                if (!active) return;
                if (authResponse?.user) {
                  setUser(authResponse.user);
                  scheduleProactiveRenewal(authResponse.expiresInMs);
                }
              })
              .catch((error) => {
                if (!active) return;
                if (isDefinitiveAuthError(error) || isRefreshSkippedError(error)) {
                  clearRenewalTimer();
                  clearStoredToken();
                  invalidateSolvedSlugsCache();
                  setUser(null);
                }
              })
              .finally(() => {
                if (active) setIsLoading(false);
              });
          }
        }
      },
    });

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    window.addEventListener(AUTH_SESSION_UPDATED_EVENT, handleSessionUpdated);
    return () => {
      active = false;
      clearRenewalTimer();
      syncBus.close();
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
      window.removeEventListener(AUTH_SESSION_UPDATED_EVENT, handleSessionUpdated);
    };
  }, [clearRenewalTimer, scheduleProactiveRenewal]);

  const login = useCallback(
    async (credentials) => {
      const authResponse = await signIn(credentials);
      if (authResponse?.user) {
        setUser(authResponse.user);
        scheduleProactiveRenewal(authResponse.expiresInMs);
      }
      return authResponse;
    },
    [scheduleProactiveRenewal],
  );

  const register = useCallback(
    async (payload) => {
      const authResponse = await signUp(payload);
      if (authResponse?.user) {
        setUser(authResponse.user);
        scheduleProactiveRenewal(authResponse.expiresInMs);
      }
      return authResponse;
    },
    [scheduleProactiveRenewal],
  );

  const completeRegistrationOtp = useCallback(
    async (payload) => {
      const authResponse = await verifyRegistrationOtp(payload);
      if (authResponse?.user) {
        setUser(authResponse.user);
        scheduleProactiveRenewal(authResponse.expiresInMs);
      }
      return authResponse;
    },
    [scheduleProactiveRenewal],
  );

  const logout = useCallback(() => {
    clearRenewalTimer();
    setUser(null);
    setIsLoading(false);
    void signOut();
  }, [clearRenewalTimer]);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isLoading,
    login,
    register,
    completeRegistrationOtp,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
