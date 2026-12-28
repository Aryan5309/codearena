import axios from 'axios';
import {
  AUTH_SYNC_EVENTS,
  clearSessionHint,
  createAuthSyncBus,
  hasSessionHint,
  runWithCrossTabRefreshLock,
  setSessionHint,
} from '../utils/authSessionSync';
import {
  MAX_COLD_START_RETRIES,
  getColdStartRetryDelayMs,
  isRetryableColdStartError,
} from '../utils/coldStartUtils';
import {
  createRefreshRetryHandler,
  isPublicAuthAttempt,
  setRequestAuthHeader,
} from '../utils/authRetryUtils';
import { resolveApiBaseUrl } from '../utils/apiConfig';

export const API_BASE_URL = resolveApiBaseUrl({
  rawUrl: import.meta.env.VITE_API_BASE_URL,
  isDev: Boolean(import.meta.env.DEV),
});

export const AUTH_UNAUTHORIZED_EVENT = 'codearena:auth-unauthorized';
export const BACKEND_WAKING_EVENT = 'codearena:backend-waking';
export const AUTH_SESSION_UPDATED_EVENT = 'codearena:auth-session-updated';

// Short-lived JWT access token is held strictly in memory (never localStorage/sessionStorage).
let inMemoryAccessToken = null;
let inMemoryAccessExpiresAt = 0;
let activeRefreshPromise = null;
let sharedSyncBus = null;
let sessionEpoch = 0;

function createSessionClearedError() {
  const err = new Error('Refresh skipped because session was cleared.');
  err.code = 'AUTH_SESSION_CLEARED';
  return err;
}

export function getSessionEpoch() {
  return sessionEpoch;
}

export function getAuthSyncBus() {
  if (!sharedSyncBus) {
    sharedSyncBus = createAuthSyncBus();
  }
  return sharedSyncBus;
}

export function getStoredToken() {
  return inMemoryAccessToken;
}

export function getAccessTokenExpiresAt() {
  return inMemoryAccessExpiresAt;
}

export function setStoredToken(token, expiresInMs = 900_000) {
  if (!token) {
    clearStoredToken();
    return;
  }
  inMemoryAccessToken = token;
  const safeTtl = typeof expiresInMs === 'number' && expiresInMs > 0 ? expiresInMs : 900_000;
  inMemoryAccessExpiresAt = Date.now() + safeTtl;
  setSessionHint();
}

export function clearStoredToken({ clearHint = true } = {}) {
  sessionEpoch += 1;
  inMemoryAccessToken = null;
  inMemoryAccessExpiresAt = 0;
  if (clearHint) {
    clearSessionHint();
  }
}

function emitWakingState(waking, attempt = 0) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(BACKEND_WAKING_EVENT, {
      detail: {
        waking,
        attempt,
        maxAttempts: MAX_COLD_START_RETRIES,
      },
    }),
  );
}

function waitMs(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
});

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

export async function refreshSessionWithCookie({ broadcast = true } = {}) {
  if (!hasSessionHint()) {
    throw createSessionClearedError();
  }

  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  const expectedEpoch = sessionEpoch;
  activeRefreshPromise = runWithCrossTabRefreshLock(async () => {
    // Re-check inside lock in case another tab signed out while we waited.
    if (!hasSessionHint() || sessionEpoch !== expectedEpoch) {
      throw createSessionClearedError();
    }

    const response = await refreshClient.post('/api/auth/refresh');
    const data = response.data;
    if (!data?.accessToken) {
      throw new Error('Invalid refresh response from server.');
    }

    // Never resurrect a session if logout occurred while the refresh request was in flight.
    if (!hasSessionHint() || sessionEpoch !== expectedEpoch) {
      throw createSessionClearedError();
    }

    setStoredToken(data.accessToken, data.expiresInMs);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(AUTH_SESSION_UPDATED_EVENT, { detail: data }));
    }
    if (broadcast) {
      getAuthSyncBus().publish(AUTH_SYNC_EVENTS.REFRESHED);
    }
    return data;
  }).finally(() => {
    activeRefreshPromise = null;
  });

  return activeRefreshPromise;
}

apiClient.interceptors.request.use((config) => {
  if (!isPublicAuthAttempt(config.url)) {
    const token = getStoredToken();
    if (token) {
      setRequestAuthHeader(config, token);
    }
  }
  return config;
});

const handleUnauthorizedWithRefresh = createRefreshRetryHandler({
  refreshSession: () => refreshSessionWithCookie(),
  retryRequest: (config) => apiClient.request(config),
  getToken: getStoredToken,
  hasHint: hasSessionHint,
  onRefreshFailure: () => {
    clearStoredToken();
    getAuthSyncBus().publish(AUTH_SYNC_EVENTS.SESSION_EXPIRED);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
    }
  },
});

apiClient.interceptors.response.use(
  (response) => {
    if (response.config?._isColdStartRetry) {
      emitWakingState(false, 0);
    }
    return response;
  },
  async (error) => {
    if (isRetryableColdStartError(error)) {
      const config = error.config;
      const attemptIndex = config._coldStartRetryCount || 0;
      const nextAttempt = attemptIndex + 1;
      config._coldStartRetryCount = nextAttempt;
      config._isColdStartRetry = true;

      emitWakingState(true, nextAttempt);
      await waitMs(getColdStartRetryDelayMs(attemptIndex));
      return apiClient.request(config);
    }

    if (error.config?._isColdStartRetry) {
      emitWakingState(false, 0);
    }

    if (error.response?.status === 401) {
      return handleUnauthorizedWithRefresh(error);
    }

    return Promise.reject(error);
  },
);

/**
 * Queries the real Spring Boot health endpoint: GET /api/health.
 * Never fabricates fallback responses; callers handle network/HTTP errors directly.
 */
export async function fetchBackendHealth() {
  const response = await apiClient.get('/api/health');
  return response.data;
}

export default apiClient;
