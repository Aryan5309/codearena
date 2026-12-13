import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_COLD_START_RETRIES,
  formatColdStartNotice,
  getColdStartRetryDelayMs,
  isIdempotentGetRequest,
  isRetryableColdStartError,
} from './coldStartUtils.js';

test('only idempotent GET requests qualify for cold-start retries', () => {
  assert.equal(isIdempotentGetRequest({ method: 'get' }), true);
  assert.equal(isIdempotentGetRequest({ method: 'GET' }), true);
  assert.equal(isIdempotentGetRequest({ method: 'POST' }), false);
  assert.equal(isIdempotentGetRequest({ method: 'post' }), false);
});

test('isRetryableColdStartError retries transient GET failures within bounded maxAttempts', () => {
  // Network error / timeout on GET -> retryable
  assert.equal(
    isRetryableColdStartError({ config: { method: 'GET' } }),
    true,
  );
  // 502 / 503 / 504 gateway sleep responses on GET -> retryable
  for (const status of [502, 503, 504]) {
    assert.equal(
      isRetryableColdStartError({
        config: { method: 'GET' },
        response: { status },
      }),
      true,
    );
  }
  // Client errors (400/401/404) are never retried
  for (const status of [400, 401, 404]) {
    assert.equal(
      isRetryableColdStartError({
        config: { method: 'GET' },
        response: { status },
      }),
      false,
    );
  }
  // POST actions (login, register, run, submit) are never retried automatically
  assert.equal(
    isRetryableColdStartError({
      config: { method: 'POST' },
      response: { status: 503 },
    }),
    false,
  );
  // Exhausted retries stop retrying
  assert.equal(
    isRetryableColdStartError({
      config: { method: 'GET', _coldStartRetryCount: MAX_COLD_START_RETRIES },
    }),
    false,
  );
});

test('getColdStartRetryDelayMs returns controlled escalating delays and clear message', () => {
  assert.equal(getColdStartRetryDelayMs(0), 2500);
  assert.equal(getColdStartRetryDelayMs(1), 4000);
  assert.equal(getColdStartRetryDelayMs(2), 6000);
  assert.match(formatColdStartNotice(2, 3), /waking up.*2\/3/);
});
