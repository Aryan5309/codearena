export const MAX_COLD_START_RETRIES = 3;
export const COLD_START_RETRY_DELAYS_MS = [2500, 4000, 6000];
const COLD_START_RETRYABLE_STATUSES = new Set([502, 503, 504]);

export function isIdempotentGetRequest(config) {
  const method = (config?.method || 'get').toUpperCase();
  return method === 'GET';
}

export function isRetryableColdStartError(error, maxRetries = MAX_COLD_START_RETRIES) {
  const config = error?.config;
  if (!config || config._skipColdStartRetry) {
    return false;
  }
  if (!isIdempotentGetRequest(config)) {
    return false;
  }

  const attemptsSoFar = config._coldStartRetryCount || 0;
  if (attemptsSoFar >= maxRetries) {
    return false;
  }

  if (!error.response) {
    return true;
  }

  return COLD_START_RETRYABLE_STATUSES.has(error.response.status);
}

export function getColdStartRetryDelayMs(attemptIndex) {
  if (attemptIndex < 0) {
    return COLD_START_RETRY_DELAYS_MS[0];
  }
  return (
    COLD_START_RETRY_DELAYS_MS[attemptIndex] ??
    COLD_START_RETRY_DELAYS_MS[COLD_START_RETRY_DELAYS_MS.length - 1]
  );
}

export function formatColdStartNotice(attempt, maxAttempts = MAX_COLD_START_RETRIES) {
  return `Cloud backend is waking up from idle sleep (up to ~45s). Retrying automatically (${attempt}/${maxAttempts})...`;
}
