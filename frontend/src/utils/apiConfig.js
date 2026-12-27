/**
 * Strict validation and resolution for the frontend API base URL.
 * Local development may default to localhost; production builds require an explicit
 * absolute HTTP/HTTPS VITE_API_BASE_URL with no embedded credentials, query, or hash.
 */
export const DEV_DEFAULT_API_BASE_URL = 'http://localhost:8080';

export function validateApiBaseUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error(
      'VITE_API_BASE_URL must be configured for production builds (expected an absolute http:// or https:// URL).',
    );
  }

  const trimmed = rawUrl.trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(
      `Invalid VITE_API_BASE_URL "${trimmed}". Provide a valid absolute http:// or https:// URL.`,
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(
      `Invalid VITE_API_BASE_URL protocol "${parsed.protocol}". Only http:// and https:// are allowed.`,
    );
  }

  if (parsed.username || parsed.password) {
    throw new Error('VITE_API_BASE_URL must not contain embedded username or password credentials.');
  }

  if (parsed.search || parsed.hash) {
    throw new Error('VITE_API_BASE_URL must not include query parameters or hash fragments.');
  }

  const normalizedPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${normalizedPath}`;
}

export function resolveApiBaseUrl({ rawUrl, isDev = false } = {}) {
  const hasValue = typeof rawUrl === 'string' && rawUrl.trim().length > 0;
  if (!hasValue) {
    if (isDev) {
      return DEV_DEFAULT_API_BASE_URL;
    }
    throw new Error(
      'Missing required VITE_API_BASE_URL environment variable for production build.',
    );
  }

  return validateApiBaseUrl(rawUrl);
}
