import apiClient, {
  clearStoredToken,
  getAuthSyncBus,
  getStoredToken,
  refreshSessionWithCookie,
  setStoredToken,
} from './api';
import { AUTH_SYNC_EVENTS, hasSessionHint } from '../utils/authSessionSync';

const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function extractAuthErrorMessage(error, fallbackMessage) {
  const status = error.response?.status;
  const serverMessage = error.response?.data?.message;

  if (status === 400) {
    return serverMessage || 'Please check your input fields and try again.';
  }
  if (status === 401) {
    return serverMessage || 'Invalid email or password.';
  }
  if (status === 409) {
    return serverMessage || 'An account with this email or username already exists.';
  }
  if (!error.response || [502, 503, 504].includes(status)) {
    return 'Could not connect to CodeArena right now. Please wait a moment and try again.';
  }
  return serverMessage || fallbackMessage;
}

export async function signIn({ email, password, rememberMe = false }) {
  const trimmedEmail = (email || '').trim();

  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
    throw new Error('Please enter a valid college or student email address.');
  }
  if (!password || password.length < 8 || password.length > 72) {
    throw new Error('Password must be between 8 and 72 characters.');
  }

  try {
    const response = await apiClient.post(
      '/api/auth/login',
      {
        email: trimmedEmail,
        password,
        rememberMe: Boolean(rememberMe),
      },
      { timeout: 25000, withCredentials: true },
    );
    const data = response.data;
    if (data?.accessToken) {
      setStoredToken(data.accessToken, data.expiresInMs);
      getAuthSyncBus().publish(AUTH_SYNC_EVENTS.LOGIN);
    }
    return data;
  } catch (error) {
    throw new Error(extractAuthErrorMessage(error, 'Sign in failed. Please try again.'));
  }
}

export async function signUp({ fullName, username, email, password, confirmPassword }) {
  const trimmedName = (fullName || '').trim();
  const trimmedUsername = (username || '').trim();
  const trimmedEmail = (email || '').trim();

  if (trimmedName.length < 2 || trimmedName.length > 100) {
    throw new Error('Full name must be between 2 and 100 characters.');
  }
  if (
    trimmedUsername.length < 3 ||
    trimmedUsername.length > 50 ||
    !USERNAME_PATTERN.test(trimmedUsername)
  ) {
    throw new Error(
      'Username must be 3–50 characters and contain only letters, numbers, underscores, dots, or hyphens.',
    );
  }
  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
    throw new Error('Please enter a valid college or student email address.');
  }
  if (!password || password.length < 8 || password.length > 72) {
    throw new Error('Password must be between 8 and 72 characters.');
  }
  if (password !== confirmPassword) {
    throw new Error('Passwords do not match.');
  }

  try {
    const response = await apiClient.post(
      '/api/auth/register',
      {
        fullName: trimmedName,
        username: trimmedUsername,
        email: trimmedEmail,
        password,
      },
      { timeout: 25000, withCredentials: true },
    );
    const data = response.data;
    if (data?.accessToken) {
      setStoredToken(data.accessToken, data.expiresInMs);
      getAuthSyncBus().publish(AUTH_SYNC_EVENTS.LOGIN);
    }
    return data;
  } catch (error) {
    throw new Error(extractAuthErrorMessage(error, 'Registration failed. Please try again.'));
  }
}

export async function restoreSession({ broadcast = false } = {}) {
  return refreshSessionWithCookie({ broadcast });
}

export async function fetchCurrentUser() {
  const response = await apiClient.get('/api/users/me');
  return response.data;
}

export async function signOut() {
  clearStoredToken();
  getAuthSyncBus().publish(AUTH_SYNC_EVENTS.LOGOUT);
  try {
    await apiClient.post(
      '/api/auth/logout',
      {},
      {
        withCredentials: true,
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      },
    );
  } catch {
    // Local session state and cross-tab logout are already cleared even if offline.
  }
}

export function hasStoredToken() {
  return Boolean(getStoredToken() || hasSessionHint());
}
