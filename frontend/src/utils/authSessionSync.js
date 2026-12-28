export const SESSION_HINT_KEY = 'codearena_session_hint';
export const AUTH_SYNC_CHANNEL_NAME = 'codearena_auth_sync';
export const AUTH_STORAGE_EVENT_KEY = 'codearena_auth_event';
export const REFRESH_LOCK_NAME = 'codearena_refresh_lock';
export const REFRESH_LOCK_STORAGE_KEY = 'codearena_refresh_lock_ts';

export const AUTH_SYNC_EVENTS = {
  LOGIN: 'LOGIN',
  REFRESHED: 'REFRESHED',
  LOGOUT: 'LOGOUT',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
};

function getSafeLocalStorage(customStorage) {
  if (customStorage !== undefined) return customStorage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function getSafeSessionStorage() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function createTabId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function hasSessionHint(customStorage) {
  const storage = getSafeLocalStorage(customStorage);
  if (!storage) return false;
  try {
    return storage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSessionHint(customStorage) {
  const storage = getSafeLocalStorage(customStorage);
  if (!storage) return;
  try {
    storage.setItem(SESSION_HINT_KEY, '1');
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function clearSessionHint(customStorage) {
  const storage = getSafeLocalStorage(customStorage);
  if (storage) {
    try {
      storage.removeItem(SESSION_HINT_KEY);
      // Clean up any legacy token key from older builds if present
      storage.removeItem('codearena_access_token');
    } catch {
      // Ignore storage access errors
    }
  }
  const sessionStore = getSafeSessionStorage();
  if (sessionStore) {
    try {
      sessionStore.removeItem('codearena_access_token');
    } catch {
      // Ignore storage access errors
    }
  }
}

export function createAuthSyncBus({
  tabId = createTabId(),
  onEvent,
  channelFactory,
  windowObj,
  storage,
} = {}) {
  const targetWindow = windowObj !== undefined ? windowObj : (typeof window !== 'undefined' ? window : null);
  const targetStorage = getSafeLocalStorage(storage);
  const seenNonces = new Set();

  let channel = null;
  if (typeof channelFactory === 'function') {
    channel = channelFactory(AUTH_SYNC_CHANNEL_NAME);
  } else if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(AUTH_SYNC_CHANNEL_NAME);
    } catch {
      channel = null;
    }
  }

  const handleIncomingPayload = (rawPayload) => {
    if (!rawPayload || typeof rawPayload !== 'object') return;
    const { type, tabId: senderTabId, nonce } = rawPayload;
    if (!type || senderTabId === tabId) return;
    if (nonce) {
      if (seenNonces.has(nonce)) return;
      seenNonces.add(nonce);
      if (seenNonces.size > 100) {
        const first = seenNonces.values().next().value;
        seenNonces.delete(first);
      }
    }
    if (typeof onEvent === 'function') {
      onEvent({ type, tabId: senderTabId, timestamp: rawPayload.timestamp });
    }
  };

  const handleChannelMessage = (event) => {
    handleIncomingPayload(event?.data);
  };

  const handleStorageEvent = (event) => {
    if (!event) return;
    if (event.key === SESSION_HINT_KEY && event.newValue === null) {
      handleIncomingPayload({
        type: AUTH_SYNC_EVENTS.LOGOUT,
        tabId: 'storage-hint-clear',
        timestamp: Date.now(),
        nonce: `hint-clear-${Date.now()}`,
      });
      return;
    }
    if (event.key === AUTH_STORAGE_EVENT_KEY && event.newValue) {
      try {
        handleIncomingPayload(JSON.parse(event.newValue));
      } catch {
        // Ignore malformed cross-tab payload
      }
    }
  };

  if (channel) {
    channel.addEventListener?.('message', handleChannelMessage);
    if (!channel.addEventListener) {
      channel.onmessage = handleChannelMessage;
    }
  }
  if (targetWindow?.addEventListener) {
    targetWindow.addEventListener('storage', handleStorageEvent);
  }

  const publish = (type) => {
    if (!type) return;
    const payload = {
      type,
      tabId,
      timestamp: Date.now(),
      nonce: `${tabId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
    };
    if (channel) {
      try {
        channel.postMessage(payload);
      } catch {
        // Ignore closed channel errors
      }
    }
    if (targetStorage) {
      try {
        targetStorage.setItem(AUTH_STORAGE_EVENT_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage errors
      }
    }
  };

  const close = () => {
    if (channel) {
      try {
        channel.removeEventListener?.('message', handleChannelMessage);
        channel.close?.();
      } catch {
        // Ignore close errors
      }
    }
    if (targetWindow?.removeEventListener) {
      targetWindow.removeEventListener('storage', handleStorageEvent);
    }
  };

  return { tabId, publish, close };
}

function isLockApiUnavailableError(error) {
  const name = error?.name || '';
  return name === 'NotSupportedError' || name === 'SecurityError' || name === 'TypeError';
}

function readLockEntry(storage) {
  try {
    const raw = storage.getItem(REFRESH_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export async function runWithCrossTabRefreshLock(
  fn,
  {
    locks = typeof navigator !== 'undefined' ? navigator.locks : null,
    storage,
    lockTimeoutMs = 8000,
    verifyDelayMs = 20,
  } = {},
) {
  if (locks && typeof locks.request === 'function') {
    let lockEntered = false;
    try {
      return await locks.request(REFRESH_LOCK_NAME, async () => {
        lockEntered = true;
        return fn();
      });
    } catch (error) {
      // Only fall back to storage locking if the Web Locks API itself is unavailable/blocked.
      // Errors thrown by `fn()` must propagate directly.
      if (lockEntered || !isLockApiUnavailableError(error)) {
        throw error;
      }
    }
  }

  const targetStorage = getSafeLocalStorage(storage);
  if (!targetStorage) {
    return fn();
  }

  const ownerToken = createTabId();
  const deadline = Date.now() + lockTimeoutMs;
  let acquired = false;

  while (Date.now() < deadline) {
    const existing = readLockEntry(targetStorage);
    const isHeldByOther =
      existing &&
      existing.owner !== ownerToken &&
      Date.now() - (Number(existing.ts) || 0) < lockTimeoutMs;

    if (isHeldByOther) {
      await new Promise((resolve) => setTimeout(resolve, 40 + Math.floor(Math.random() * 25)));
      continue;
    }

    try {
      targetStorage.setItem(
        REFRESH_LOCK_STORAGE_KEY,
        JSON.stringify({ owner: ownerToken, ts: Date.now() }),
      );
    } catch {
      return fn();
    }

    // Verify ownership after a short settle window to eliminate check-then-set races.
    if (verifyDelayMs > 0) {
      await new Promise((resolve) =>
        setTimeout(resolve, verifyDelayMs + Math.floor(Math.random() * 12)),
      );
    }
    const confirmed = readLockEntry(targetStorage);
    if (confirmed?.owner === ownerToken) {
      acquired = true;
      break;
    }
  }

  if (!acquired) {
    const timeoutError = new Error('Timed out waiting for cross-tab auth refresh lock.');
    timeoutError.code = 'AUTH_LOCK_TIMEOUT';
    throw timeoutError;
  }

  try {
    return await fn();
  } finally {
    try {
      const current = readLockEntry(targetStorage);
      if (current?.owner === ownerToken) {
        targetStorage.removeItem(REFRESH_LOCK_STORAGE_KEY);
      }
    } catch {
      // Ignore lock cleanup errors
    }
  }
}
