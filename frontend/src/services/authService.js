import apiClient, {
  clearStoredToken,
  getAuthSyncBus,
  getStoredToken,
  refreshSessionWithCookie,
  setStoredToken,
} from './api';
import { AUTH_SYNC_EVENTS, hasSessionHint, runWithCrossTabRefreshLock } from '../utils/authSessionSync';
import { invalidateSolvedSlugsCache } from './profileService';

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
    const status = error.response?.status;
    const code = error.response?.data?.code;
    const err = new Error(extractAuthErrorMessage(error, 'Sign in failed. Please try again.'));
    if (status) err.status = status;
    if (code) err.code = code;
    throw err;
  }
}

export async function checkUsernameAvailability(username) {
  const trimmed = (username || '').trim();
  const response = await apiClient.get('/api/auth/check-username', {
    params: { username: trimmed },
    timeout: 10000,
    _skipColdStartRetry: true,
  });
  return response.data;
}

export async function requestRegistrationOtp({ fullName, username, email, password, confirmPassword }) {
  const trimmedName = (fullName || '').trim();
  const trimmedUsername = (username || '').trim();
  const trimmedEmail = (email || '').trim().toLowerCase();

  if (trimmedName.length < 2 || trimmedName.length > 100) {
    throw new Error('Student name must be between 2 and 100 characters.');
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
    throw new Error('Please enter a valid email address.');
  }
  if (!password || password.length < 8 || password.length > 72) {
    throw new Error('Password must be between 8 and 72 characters.');
  }
  if (password !== confirmPassword) {
    throw new Error('Passwords do not match.');
  }

  try {
    const response = await apiClient.post(
      '/api/auth/register/request-otp',
      {
        fullName: trimmedName,
        username: trimmedUsername,
        email: trimmedEmail,
        password,
      },
      { timeout: 25000 },
    );
    return response.data;
  } catch (error) {
    const status = error.response?.status;
    if (status === 429) {
      throw new Error(
        error.response?.data?.message ||
          'Too many registration attempts. Please wait a few minutes and try again.',
      );
    }
    throw new Error(extractAuthErrorMessage(error, 'Unable to send verification code right now.'));
  }
}

export async function verifyRegistrationOtp({ email, otp }) {
  const trimmedEmail = (email || '').trim().toLowerCase();
  const trimmedOtp = (otp || '').trim();

  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!/^\d{6}$/.test(trimmedOtp)) {
    throw new Error('Please enter the 6-digit verification code sent to your email.');
  }

  try {
    const response = await apiClient.post(
      '/api/auth/register/verify-otp',
      {
        email: trimmedEmail,
        otp: trimmedOtp,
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
    const status = error.response?.status;
    if (status === 429) {
      throw new Error(
        error.response?.data?.message ||
          'Too many verification attempts. Please wait a few minutes and try again.',
      );
    }
    throw new Error(
      extractAuthErrorMessage(error, 'Invalid or expired verification code. Please try again.'),
    );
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
  invalidateSolvedSlugsCache();
  getAuthSyncBus().publish(AUTH_SYNC_EVENTS.LOGOUT);
  try {
    await runWithCrossTabRefreshLock(async () => {
      await apiClient.post(
        '/api/auth/logout',
        {},
        {
          withCredentials: true,
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        },
      );
    });
  } catch {
    // Local session state and cross-tab logout are already cleared even if offline.
  }
}

export function hasStoredToken() {
  return Boolean(getStoredToken() || hasSessionHint());
}

export async function requestPasswordResetOtp({ email }) {
  const trimmedEmail = (email || '').trim().toLowerCase();
  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
    throw new Error('Please enter a valid registered email address.');
  }

  try {
    const response = await apiClient.post(
      '/api/auth/forgot-password',
      { email: trimmedEmail },
      { timeout: 20000 },
    );
    return response.data;
  } catch (error) {
    const status = error.response?.status;
    if (status === 429) {
      throw new Error(
        error.response?.data?.message ||
          'Too many reset requests. Please wait a few minutes and try again.',
      );
    }
    if (status === 404) {
      const err = new Error(
        error.response?.data?.message ||
          'No CodeArena account was found with this email address. Please sign up first to create an account.',
      );
      err.status = 404;
      throw err;
    }
    if (status === 503) {
      const err = new Error(
        error.response?.data?.message ||
          'Password reset email service is not configured yet. Please contact support.',
      );
      err.status = 503;
      throw err;
    }
    throw new Error(extractAuthErrorMessage(error, 'Unable to send verification code right now.'));
  }
}

export async function resetPasswordWithOtp({ email, otp, newPassword, confirmPassword }) {
  const trimmedEmail = (email || '').trim().toLowerCase();
  const trimmedOtp = (otp || '').trim();

  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!/^\d{6}$/.test(trimmedOtp)) {
    throw new Error('Please enter the 6-digit verification code sent to your email.');
  }
  if (!newPassword || newPassword.length < 8 || newPassword.length > 72) {
    throw new Error('New password must be between 8 and 72 characters.');
  }
  if (newPassword !== confirmPassword) {
    throw new Error('Passwords do not match.');
  }

  try {
    const response = await apiClient.post(
      '/api/auth/reset-password',
      {
        email: trimmedEmail,
        otp: trimmedOtp,
        newPassword,
      },
      { timeout: 20000 },
    );
    return response.data;
  } catch (error) {
    const status = error.response?.status;
    if (status === 429) {
      throw new Error(
        error.response?.data?.message ||
          'Too many reset attempts. Please wait a few minutes and try again.',
      );
    }
    throw new Error(
      extractAuthErrorMessage(error, 'Invalid or expired verification code. Please try again.'),
    );
  }
}
