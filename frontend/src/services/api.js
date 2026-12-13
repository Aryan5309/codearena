import axios from 'axios';
import {
  MAX_COLD_START_RETRIES,
  getColdStartRetryDelayMs,
  isRetryableColdStartError,
} from '../utils/coldStartUtils';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

const TOKEN_STORAGE_KEY = 'codearena_access_token';
export const AUTH_UNAUTHORIZED_EVENT = 'codearena:auth-unauthorized';
export const BACKEND_WAKING_EVENT = 'codearena:backend-waking';

export function getStoredToken() {
  try {
    return (
      window.sessionStorage.getItem(TOKEN_STORAGE_KEY) ||
      window.localStorage.getItem(TOKEN_STORAGE_KEY) ||
      null
    );
  } catch {
    return null;
  }
}

export function setStoredToken(token, rememberMe = false) {
  clearStoredToken();
  if (!token) return;
  try {
    const target = rememberMe ? window.localStorage : window.sessionStorage;
    target.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearStoredToken() {
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access errors cleanly
  }
}

function isPublicAuthAttempt(url = '') {
  return url.includes('/api/auth/login') || url.includes('/api/auth/register');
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
  headers: {
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (!isPublicAuthAttempt(config.url)) {
    const token = getStoredToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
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

    const status = error.response?.status;
    const requestUrl = error.config?.url || '';

    // Never wipe an existing valid session because of a failed login/register attempt
    if (status === 401 && !isPublicAuthAttempt(requestUrl) && getStoredToken()) {
      clearStoredToken();
      window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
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
