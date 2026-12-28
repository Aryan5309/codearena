import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUTH_STORAGE_EVENT_KEY,
  AUTH_SYNC_EVENTS,
  SESSION_HINT_KEY,
  clearSessionHint,
  createAuthSyncBus,
  hasSessionHint,
  runWithCrossTabRefreshLock,
  setSessionHint,
} from './authSessionSync.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    snapshot: () => Object.fromEntries(store.entries()),
  };
}

test('session hint helpers track active session without storing tokens or secrets', () => {
  const storage = createMemoryStorage();
  assert.equal(hasSessionHint(storage), false);

  setSessionHint(storage);
  assert.equal(hasSessionHint(storage), true);
  assert.deepEqual(storage.snapshot(), { [SESSION_HINT_KEY]: '1' });

  clearSessionHint(storage);
  assert.equal(hasSessionHint(storage), false);
});

test('createAuthSyncBus delivers login/logout across tabs, ignores self, and deduplicates nonces', () => {
  const listeners = new Map();
  const storage = createMemoryStorage();
  const windowListeners = new Set();

  const mockWindow = {
    addEventListener: (type, fn) => {
      if (type === 'storage') windowListeners.add(fn);
    },
    removeEventListener: (type, fn) => {
      if (type === 'storage') windowListeners.delete(fn);
    },
  };

  const makeChannel = (id) => ({
    addEventListener: (type, fn) => {
      if (type === 'message') listeners.set(id, fn);
    },
    removeEventListener: () => listeners.delete(id),
    postMessage: (data) => {
      for (const [, fn] of listeners.entries()) {
        fn({ data });
      }
    },
    close: () => listeners.delete(id),
  });

  const receivedA = [];
  const receivedB = [];

  const busA = createAuthSyncBus({
    tabId: 'tab-a',
    onEvent: (evt) => receivedA.push(evt),
    channelFactory: () => makeChannel('tab-a'),
    windowObj: mockWindow,
    storage,
  });

  const busB = createAuthSyncBus({
    tabId: 'tab-b',
    onEvent: (evt) => receivedB.push(evt),
    channelFactory: () => makeChannel('tab-b'),
    windowObj: mockWindow,
    storage,
  });

  busA.publish(AUTH_SYNC_EVENTS.LOGIN);

  // Tab A ignores its own event; Tab B receives LOGIN once
  assert.equal(receivedA.length, 0);
  assert.equal(receivedB.length, 1);
  assert.equal(receivedB[0].type, AUTH_SYNC_EVENTS.LOGIN);

  // Storage fallback payload written by Tab A must not contain tokens or secrets
  const storedRaw = storage.getItem(AUTH_STORAGE_EVENT_KEY);
  assert.ok(storedRaw);
  assert.equal(storedRaw.includes('accessToken'), false);
  assert.equal(storedRaw.includes('refreshToken'), false);

  // Duplicate storage event with same nonce is ignored by Tab B
  for (const fn of windowListeners) {
    fn({ key: AUTH_STORAGE_EVENT_KEY, newValue: storedRaw });
  }
  assert.equal(receivedB.length, 1);

  // Logout from Tab B notifies Tab A
  busB.publish(AUTH_SYNC_EVENTS.LOGOUT);
  assert.equal(receivedA.length, 1);
  assert.equal(receivedA[0].type, AUTH_SYNC_EVENTS.LOGOUT);

  busA.close();
  busB.close();
});

test('runWithCrossTabRefreshLock serializes concurrent refresh operations via Web Locks or storage fallback', async () => {
  const storage = createMemoryStorage();
  const events = [];

  await Promise.all([
    runWithCrossTabRefreshLock(
      async () => {
        events.push('start-1');
        await new Promise((r) => setTimeout(r, 40));
        events.push('end-1');
      },
      { locks: null, storage },
    ),
    runWithCrossTabRefreshLock(
      async () => {
        events.push('start-2');
        events.push('end-2');
      },
      { locks: null, storage },
    ),
  ]);

  assert.deepEqual(events, ['start-1', 'end-1', 'start-2', 'end-2']);
});

test('runWithCrossTabRefreshLock serializes 3 concurrent callers and falls back when Web Locks throws NotSupportedError', async () => {
  const storage = createMemoryStorage();
  const order = [];
  const brokenLocks = {
    request: async () => {
      const err = new Error('Locks unavailable');
      err.name = 'NotSupportedError';
      throw err;
    },
  };

  await Promise.all([
    runWithCrossTabRefreshLock(
      async () => {
        order.push('start-1');
        await new Promise((r) => setTimeout(r, 35));
        order.push('end-1');
      },
      { locks: brokenLocks, storage, verifyDelayMs: 5 },
    ),
    runWithCrossTabRefreshLock(
      async () => {
        order.push('start-2');
        await new Promise((r) => setTimeout(r, 20));
        order.push('end-2');
      },
      { locks: brokenLocks, storage, verifyDelayMs: 5 },
    ),
    runWithCrossTabRefreshLock(
      async () => {
        order.push('start-3');
        order.push('end-3');
      },
      { locks: brokenLocks, storage, verifyDelayMs: 5 },
    ),
  ]);

  // No two critical sections may overlap
  for (let i = 0; i < order.length; i += 2) {
    const startTag = order[i];
    const endTag = order[i + 1];
    assert.ok(startTag.startsWith('start-'));
    assert.equal(endTag, startTag.replace('start-', 'end-'));
  }
});

test('runWithCrossTabRefreshLock propagates errors from callback without swallowing or retrying', async () => {
  const storage = createMemoryStorage();
  let attempts = 0;

  await assert.rejects(
    () =>
      runWithCrossTabRefreshLock(
        async () => {
          attempts += 1;
          const err = new Error('Refresh unauthorized');
          err.response = { status: 401 };
          throw err;
        },
        { locks: null, storage, verifyDelayMs: 5 },
      ),
    /Refresh unauthorized/,
  );
  assert.equal(attempts, 1);
});
