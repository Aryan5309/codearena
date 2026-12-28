import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createRefreshRetryHandler,
  isDefinitiveAuthError,
  isPublicAuthAttempt,
  isRefreshSkippedError,
  setRequestAuthHeader,
  shouldAttemptRefreshOn401,
} from './authRetryUtils.js';

function createMockHeaders() {
  const store = new Map();
  return {
    set(name, value) {
      store.set(name, value);
    },
    get(name) {
      return store.get(name);
    },
  };
}

test('isPublicAuthAttempt excludes auth endpoints from refresh retries', () => {
  assert.equal(isPublicAuthAttempt('/api/auth/login'), true);
  assert.equal(isPublicAuthAttempt('/api/auth/register'), true);
  assert.equal(isPublicAuthAttempt('/api/auth/refresh'), true);
  assert.equal(isPublicAuthAttempt('/api/auth/logout'), true);
  assert.equal(isPublicAuthAttempt('/api/subjects/dsa/topics'), false);
  assert.equal(isPublicAuthAttempt('/api/mcq/questions'), false);
});

test('setRequestAuthHeader supports both AxiosHeaders.set and plain objects', () => {
  const axiosLikeConfig = { headers: createMockHeaders() };
  setRequestAuthHeader(axiosLikeConfig, 'new-jwt');
  assert.equal(axiosLikeConfig.headers.get('Authorization'), 'Bearer new-jwt');

  const plainConfig = { headers: { Authorization: 'Bearer old-jwt' } };
  setRequestAuthHeader(plainConfig, 'fresh-jwt');
  assert.equal(plainConfig.headers.Authorization, 'Bearer fresh-jwt');
});

test('expired access token refreshes once and retries original request with new Bearer token', async () => {
  let token = 'expired-token';
  let refreshCalls = 0;
  let retryCalls = 0;
  let failureCallbacks = 0;

  const handleError = createRefreshRetryHandler({
    refreshSession: async () => {
      refreshCalls += 1;
      token = 'refreshed-token';
      return { accessToken: token };
    },
    retryRequest: async (config) => {
      retryCalls += 1;
      assert.equal(config.headers.get('Authorization'), 'Bearer refreshed-token');
      assert.equal(config._hasRetriedAfterRefresh, true);
      return { status: 200, data: { items: [{ id: 1 }] } };
    },
    getToken: () => token,
    hasHint: () => true,
    onRefreshFailure: () => {
      failureCallbacks += 1;
    },
  });

  const error = {
    response: { status: 401 },
    config: { url: '/api/mcq/questions', headers: createMockHeaders() },
  };
  error.config.headers.set('Authorization', 'Bearer expired-token');

  const result = await handleError(error);
  assert.equal(result.status, 200);
  assert.equal(refreshCalls, 1);
  assert.equal(retryCalls, 1);
  assert.equal(failureCallbacks, 0);
});

test('failed refresh clears session once and does not retry infinitely', async () => {
  let token = 'expired-token';
  let refreshCalls = 0;
  let retryCalls = 0;
  let failureCallbacks = 0;

  const handleError = createRefreshRetryHandler({
    refreshSession: async () => {
      refreshCalls += 1;
      const err = new Error('Refresh cookie expired');
      err.response = { status: 401 };
      throw err;
    },
    retryRequest: async () => {
      retryCalls += 1;
      return { status: 200 };
    },
    getToken: () => token,
    hasHint: () => true,
    onRefreshFailure: () => {
      token = null;
      failureCallbacks += 1;
    },
  });

  const config = { url: '/api/subjects/dsa/topics', headers: {} };
  await assert.rejects(() => handleError({ response: { status: 401 }, config }), /Refresh cookie expired/);
  assert.equal(refreshCalls, 1);
  assert.equal(retryCalls, 0);
  assert.equal(failureCallbacks, 1);

  // If the same request somehow hits the interceptor again, it must NOT refresh again.
  await assert.rejects(() => handleError({ response: { status: 401 }, config }));
  assert.equal(refreshCalls, 1);
  assert.equal(retryCalls, 0);
  assert.equal(failureCallbacks, 1);
});

test('second 401 after successful refresh does not wipe session or loop', async () => {
  let token = 'valid-refreshed-token';
  let refreshCalls = 0;
  let failureCallbacks = 0;

  const handleError = createRefreshRetryHandler({
    refreshSession: async () => {
      refreshCalls += 1;
      return { accessToken: token };
    },
    retryRequest: async () => {
      throw { response: { status: 401 }, config: { url: '/api/mcq/questions', _hasRetriedAfterRefresh: true } };
    },
    getToken: () => token,
    hasHint: () => true,
    onRefreshFailure: () => {
      token = null;
      failureCallbacks += 1;
    },
  });

  const error = {
    response: { status: 401 },
    config: { url: '/api/mcq/questions', _hasRetriedAfterRefresh: true, headers: {} },
  };
  await assert.rejects(() => handleError(error));
  assert.equal(refreshCalls, 0);
  assert.equal(failureCallbacks, 0);
  assert.equal(token, 'valid-refreshed-token');
  assert.equal(
    shouldAttemptRefreshOn401({
      status: 401,
      config: error.config,
      hasToken: true,
      hasHint: true,
    }),
    false,
  );
});

test('concurrent 401 errors share a single refresh call via deduped refreshSession', async () => {
  let refreshCalls = 0;
  let inFlight = null;
  let token = 'expired-token';

  const refreshSession = () => {
    if (inFlight) return inFlight;
    refreshCalls += 1;
    inFlight = Promise.resolve()
      .then(() => {
        token = 'shared-new-token';
        return { accessToken: token };
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  };

  const handleError = createRefreshRetryHandler({
    refreshSession,
    retryRequest: async (config) => ({
      status: 200,
      auth: config.headers.get('Authorization'),
      url: config.url,
    }),
    getToken: () => token,
    hasHint: () => true,
    onRefreshFailure: () => {
      assert.fail('Should not invoke failure handler on shared refresh success');
    },
  });

  const [topicsRes, questionsRes] = await Promise.all([
    handleError({
      response: { status: 401 },
      config: { url: '/api/subjects/dsa/topics', headers: createMockHeaders() },
    }),
    handleError({
      response: { status: 401 },
      config: { url: '/api/mcq/questions', headers: createMockHeaders() },
    }),
  ]);

  assert.equal(refreshCalls, 1);
  assert.equal(topicsRes.auth, 'Bearer shared-new-token');
  assert.equal(questionsRes.auth, 'Bearer shared-new-token');
});

test('transient refresh failure (network / 503) does not wipe session, while 401/403 does', async () => {
  assert.equal(isDefinitiveAuthError({ response: { status: 401 } }), true);
  assert.equal(isDefinitiveAuthError({ response: { status: 403 } }), true);
  assert.equal(isDefinitiveAuthError({ response: { status: 503 } }), false);
  assert.equal(isDefinitiveAuthError(new Error('Network Error')), false);
  assert.equal(isRefreshSkippedError({ code: 'AUTH_SESSION_CLEARED' }), true);

  let failureCalled = 0;
  const transientHandler = createRefreshRetryHandler({
    refreshSession: async () => {
      throw { response: { status: 503 } };
    },
    retryRequest: async () => assert.fail('Should not retry on failed refresh'),
    getToken: () => 'token',
    hasHint: () => true,
    onRefreshFailure: () => {
      failureCalled += 1;
    },
  });

  await assert.rejects(() =>
    transientHandler({
      response: { status: 401 },
      config: { url: '/api/users/me/stats', headers: createMockHeaders() },
    }),
  );
  assert.equal(failureCalled, 0);

  const authExpiredHandler = createRefreshRetryHandler({
    refreshSession: async () => {
      throw { response: { status: 401 } };
    },
    retryRequest: async () => assert.fail('Should not retry on 401 refresh'),
    getToken: () => 'token',
    hasHint: () => true,
    onRefreshFailure: () => {
      failureCalled += 1;
    },
  });

  await assert.rejects(() =>
    authExpiredHandler({
      response: { status: 401 },
      config: { url: '/api/users/me/stats', headers: createMockHeaders() },
    }),
  );
  assert.equal(failureCalled, 1);
});
