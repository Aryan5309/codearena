import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_CONSECUTIVE_POLL_ERRORS,
  MAX_POLL_DURATION_MS,
  createIdempotencyKey,
  createJobPoller,
  getNextPollDelayMs,
  isQueuedOrRunningJob,
  isTerminalJobStatus,
  normalizeCompletedJobToResult,
  resolveIdempotencyKey,
} from './submissionQueueUtils.js';

test('createIdempotencyKey produces non-empty ASCII keys without spaces', () => {
  const a = createIdempotencyKey();
  const b = createIdempotencyKey();
  assert.ok(a.length >= 10 && a.length <= 100);
  assert.match(a, /^[\x21-\x7E]+$/);
  assert.notEqual(a, b);
});

test('isTerminalJobStatus and isQueuedOrRunningJob classify all job states accurately', () => {
  assert.equal(isTerminalJobStatus('COMPLETED'), true);
  assert.equal(isTerminalJobStatus('EXECUTION_UNAVAILABLE'), true);
  assert.equal(isTerminalJobStatus('QUEUED'), false);
  assert.equal(isTerminalJobStatus('RUNNING'), false);

  assert.equal(isQueuedOrRunningJob({ status: 'QUEUED' }), true);
  assert.equal(isQueuedOrRunningJob({ status: 'RUNNING' }), true);
  assert.equal(isQueuedOrRunningJob({ status: 'COMPLETED' }), false);
  assert.equal(isQueuedOrRunningJob({ verdict: 'ACCEPTED' }), false);
});

test('getNextPollDelayMs grows exponentially and caps cleanly', () => {
  assert.equal(getNextPollDelayMs(0), 1500);
  assert.ok(getNextPollDelayMs(1) > getNextPollDelayMs(0));
  assert.ok(getNextPollDelayMs(2) > getNextPollDelayMs(1));
  assert.equal(getNextPollDelayMs(20), 5000);
});

test('normalizeCompletedJobToResult maps terminal job fields without leaking hidden test data', () => {
  const normalized = normalizeCompletedJobToResult({
    jobId: 9,
    submissionId: 42,
    problemSlug: 'two-sum',
    language: 'java',
    status: 'COMPLETED',
    verdict: 'ACCEPTED',
    passedCount: 3,
    totalCount: 3,
    executionTimeMs: 22,
    memoryUsedKb: 4096,
    xpAwarded: 10,
    newlySolved: true,
    completedAt: '2026-12-23T08:00:00Z',
  });
  assert.equal(normalized.submissionId, 42);
  assert.equal(normalized.verdict, 'ACCEPTED');
  assert.equal(normalized.passedCount, 3);
  assert.equal(normalized.totalCount, 3);
  assert.equal(normalized.xpAwarded, 10);
  assert.equal(normalized.newlySolved, true);
  assert.equal('inputData' in normalized, false);
  assert.equal('expectedOutput' in normalized, false);
});

test('resolveIdempotencyKey reuses key only for identical retry and rotates on code, language, or problem change', () => {
  let seq = 0;
  const keyFactory = () => `key-${++seq}`;
  const basePayload = { problemSlug: 'two-sum', language: 'java', sourceCode: 'class Main {}' };

  const first = resolveIdempotencyKey(null, basePayload, keyFactory);
  assert.equal(first.key, 'key-1');

  // Exact retry after transient failure reuses key-1
  const identicalRetry = resolveIdempotencyKey(first, basePayload, keyFactory);
  assert.equal(identicalRetry.key, 'key-1');

  // Editing source code rotates key
  const editedCode = resolveIdempotencyKey(
    first,
    { ...basePayload, sourceCode: 'class Main { int x = 1; }' },
    keyFactory,
  );
  assert.equal(editedCode.key, 'key-2');

  // Changing language rotates key
  const changedLang = resolveIdempotencyKey(
    first,
    { ...basePayload, language: 'python' },
    keyFactory,
  );
  assert.equal(changedLang.key, 'key-3');

  // Navigating to another problem rotates key
  const changedProblem = resolveIdempotencyKey(
    first,
    { ...basePayload, problemSlug: 'valid-parentheses' },
    keyFactory,
  );
  assert.equal(changedProblem.key, 'key-4');
});

function createFakeClock() {
  let currentMs = 0;
  let nextTimerId = 1;
  const timers = new Map();
  return {
    now: () => currentMs,
    advanceBy: (ms) => {
      currentMs += ms;
    },
    setTimer: (fn, ms) => {
      const id = nextTimerId++;
      timers.set(id, { fn, runAt: currentMs + ms });
      return id;
    },
    clearTimer: (id) => {
      timers.delete(id);
    },
    pendingCount: () => timers.size,
    flushNext: async () => {
      const entry = [...timers.entries()].sort((a, b) => a[1].runAt - b[1].runAt)[0];
      assert.ok(entry, 'Expected a scheduled timer');
      const [id, { fn, runAt }] = entry;
      timers.delete(id);
      currentMs = runAt;
      fn();
      await new Promise((resolve) => setImmediate(resolve));
    },
  };
}

test('createJobPoller keeps normal QUEUED/RUNNING polls separate from consecutive error budget', async () => {
  const clock = createFakeClock();
  const events = [];
  let callIndex = 0;

  const poller = createJobPoller({
    slug: 'two-sum',
    jobId: 101,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    now: clock.now,
    baseDelayMs: 1000,
    maxDelayMs: 2000,
    maxDurationMs: 60_000,
    maxConsecutiveErrors: 3,
    fetchJob: async () => {
      callIndex += 1;
      // 8 normal QUEUED/RUNNING polls first (exceeds maxConsecutiveErrors=3)
      if (callIndex <= 8) {
        return { jobId: 101, status: callIndex < 4 ? 'QUEUED' : 'RUNNING' };
      }
      // Then 2 temporary network failures (still under error budget of 3)
      if (callIndex <= 10) {
        throw new Error('Temporary network blip');
      }
      // Recovers cleanly and completes
      return { jobId: 101, status: 'COMPLETED', verdict: 'ACCEPTED', submissionId: 55 };
    },
    onUpdate: (job) => events.push(`update:${job.status}`),
    onComplete: (job) => events.push(`complete:${job.verdict}`),
    onError: () => events.push('error'),
    onTimeout: () => events.push('timeout'),
  });

  poller.start();
  for (let i = 0; i < 11; i++) {
    await clock.flushNext();
  }

  assert.equal(callIndex, 11);
  assert.equal(events.filter((e) => e.startsWith('update:')).length, 8);
  assert.equal(events.at(-1), 'complete:ACCEPTED');
  assert.equal(events.includes('error'), false);
  assert.equal(events.includes('timeout'), false);
  assert.equal(clock.pendingCount(), 0);
});

test('createJobPoller stops after max consecutive errors and allows manual retry', async () => {
  const clock = createFakeClock();
  const events = [];
  let shouldSucceed = false;

  const poller = createJobPoller({
    slug: 'two-sum',
    jobId: 202,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    now: clock.now,
    baseDelayMs: 1000,
    maxDelayMs: 1000,
    maxDurationMs: 60_000,
    maxConsecutiveErrors: MAX_CONSECUTIVE_POLL_ERRORS,
    fetchJob: async () => {
      if (!shouldSucceed) {
        throw new Error('Offline');
      }
      return { jobId: 202, status: 'COMPLETED', verdict: 'WRONG_ANSWER' };
    },
    onError: () => events.push('error'),
    onComplete: (job) => events.push(`complete:${job.verdict}`),
  });

  poller.start();
  for (let i = 0; i < MAX_CONSECUTIVE_POLL_ERRORS; i++) {
    await clock.flushNext();
  }

  assert.deepEqual(events, ['error']);
  assert.equal(clock.pendingCount(), 0);

  // User clicks "Retry Checking Status"
  shouldSucceed = true;
  poller.start({ immediate: true });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(events, ['error', 'complete:WRONG_ANSWER']);
});

test('createJobPoller enforces max polling duration, prevents overlap, and cleans up on stop', async () => {
  const clock = createFakeClock();
  const events = [];
  let abortedCount = 0;
  let resolveStale = null;

  const timeoutPoller = createJobPoller({
    slug: 'two-sum',
    jobId: 303,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    now: clock.now,
    baseDelayMs: 1000,
    maxDelayMs: 1000,
    maxDurationMs: 3000,
    fetchJob: async () => ({ jobId: 303, status: 'QUEUED' }),
    onUpdate: () => events.push('update'),
    onTimeout: () => events.push('timeout'),
  });

  assert.equal(MAX_POLL_DURATION_MS, 120_000);
  timeoutPoller.start();
  await clock.flushNext();
  await clock.flushNext();
  await clock.flushNext();
  assert.deepEqual(events, ['update', 'update', 'timeout']);
  assert.equal(clock.pendingCount(), 0);

  // Problem navigation cleanup: abort in-flight request, clear timer, ignore stale response
  const navEvents = [];
  let fetchCalls = 0;
  const navPoller = createJobPoller({
    slug: 'problem-a',
    jobId: 404,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    now: clock.now,
    baseDelayMs: 1000,
    createAbortController: () => {
      const controller = new AbortController();
      controller.signal.addEventListener('abort', () => {
        abortedCount += 1;
      });
      return controller;
    },
    fetchJob: () =>
      new Promise((resolve) => {
        fetchCalls += 1;
        resolveStale = resolve;
      }),
    onComplete: () => navEvents.push('stale-complete'),
  });

  navPoller.start({ immediate: true });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(navPoller.getState().inFlight, true);
  assert.equal(fetchCalls, 1);

  // Calling stop simulates navigating to problem-b
  navPoller.stop();
  assert.equal(abortedCount, 1);
  assert.equal(clock.pendingCount(), 0);

  // Even if the stale promise resolves late, callbacks must NOT fire
  resolveStale({ jobId: 404, status: 'COMPLETED', verdict: 'ACCEPTED' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(navEvents, []);
});
