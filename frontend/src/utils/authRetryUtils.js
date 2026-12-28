/**
 * Pure helpers for JWT Bearer header attachment and single-retry 401 refresh handling.
 * Compatible with both AxiosHeaders instances (.set) and plain header objects.
 */

export function isPublicAuthAttempt(url = '') {
  return (
    url.includes('/api/auth/login') ||
    url.includes('/api/auth/register') ||
    url.includes('/api/auth/refresh') ||
    url.includes('/api/auth/logout') ||
    url.includes('/api/auth/forgot-password') ||
    url.includes('/api/auth/reset-password')
  );
}

export function setRequestAuthHeader(config, token) {
  if (!config || !token) return;
  const headerValue = `Bearer ${token}`;
  if (!config.headers) {
    config.headers = { Authorization: headerValue };
    return;
  }
  if (typeof config.headers.set === 'function') {
    config.headers.set('Authorization', headerValue);
    return;
  }
  config.headers.Authorization = headerValue;
}

export function shouldAttemptRefreshOn401({ status, config, hasToken, hasHint }) {
  if (status !== 401) return false;
  const requestUrl = config?.url || '';
  if (isPublicAuthAttempt(requestUrl)) return false;
  if (config?._hasRetriedAfterRefresh) return false;
  return Boolean(hasToken || hasHint);
}

export function isDefinitiveAuthError(error) {
  const status = error?.response?.status;
  return status === 401 || status === 403;
}

export function isRefreshSkippedError(error) {
  return error?.code === 'AUTH_SESSION_CLEARED';
}

export function createRefreshRetryHandler({
  refreshSession,
  retryRequest,
  getToken,
  hasHint,
  onRefreshFailure,
}) {
  return async function handleUnauthorizedError(error) {
    const status = error?.response?.status;
    const config = error?.config || {};

    if (
      !shouldAttemptRefreshOn401({
        status,
        config,
        hasToken: Boolean(getToken()),
        hasHint: Boolean(hasHint()),
      })
    ) {
      // Do NOT clear a valid session when a request already retried after a successful refresh
      // and still returned 401 (for example, an outdated server returning 401 for an unmapped route).
      return Promise.reject(error);
    }

    config._hasRetriedAfterRefresh = true;
    try {
      const refreshed = await refreshSession();
      if (!refreshed?.accessToken) {
        throw new Error('Invalid refresh response from server.');
      }
      setRequestAuthHeader(config, refreshed.accessToken);
      return await retryRequest(config);
    } catch (refreshError) {
      // Only wipe cross-tab session state on definitive auth rejection (401/403).
      // Transient network errors, 5xx cold starts, and lock timeouts must NOT log out healthy tabs.
      if (isDefinitiveAuthError(refreshError)) {
        onRefreshFailure(refreshError);
      }
      return Promise.reject(refreshError);
    }
  };
}
