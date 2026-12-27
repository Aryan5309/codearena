/**
 * Helpers for durable asynchronous submission jobs: idempotency keys, terminal status
 * detection, bounded exponential polling backoff, and result normalization.
 */

export const TERMINAL_JOB_STATUSES = new Set(['COMPLETED', 'EXECUTION_UNAVAILABLE']);
export const MAX_POLL_DURATION_MS = 120_000;
export const MAX_CONSECUTIVE_POLL_ERRORS = 5;

export function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ca-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Builds an exact payload signature aligned with the backend's SHA-256 request hash fields
 * (problem, language, source code) so an Idempotency-Key is reused ONLY for identical retries.
 */
export function computeSubmissionPayloadSignature({ problemSlug, language, sourceCode }) {
  return `${problemSlug ?? ''}\n${language ?? ''}\n${sourceCode ?? ''}`;
}

/**
 * Returns the existing pending key when retrying the exact same payload after a transient
 * failure; otherwise generates a fresh key for the new payload.
 */
export function resolveIdempotencyKey(pendingEntry, payload, keyFactory = createIdempotencyKey) {
  const signature = computeSubmissionPayloadSignature(payload);
  if (pendingEntry && pendingEntry.signature === signature && pendingEntry.key) {
    return { key: pendingEntry.key, signature };
  }
  return { key: keyFactory(), signature };
}

export function isTerminalJobStatus(status) {
  return TERMINAL_JOB_STATUSES.has(String(status || '').toUpperCase());
}

export function isQueuedOrRunningJob(payload) {
  if (!payload || typeof payload !== 'object') {
    return false;
  }
  const status = String(payload.status || '').toUpperCase();
  return status === 'QUEUED' || status === 'RUNNING';
}

export function getNextPollDelayMs(attempt, baseMs = 1500, maxMs = 5000) {
  const safeAttempt = Math.max(0, Number.isFinite(attempt) ? attempt : 0);
  const exp = Math.round(baseMs * Math.pow(1.5, Math.min(safeAttempt, 6)));
  return Math.min(maxMs, Math.max(baseMs, exp));
}

function isAbortError(error) {
  return error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';
}

/**
 * Creates a cancellable, non-overlapping submission job poller that separates normal
 * QUEUED/RUNNING poll counts from consecutive error retries and enforces a max poll duration.
 */
export function createJobPoller({
  slug,
  jobId,
  fetchJob,
  onUpdate,
  onComplete,
  onUnavailable,
  onError,
  onTimeout,
  setTimer = (fn, ms) => window.setTimeout(fn, ms),
  clearTimer = (id) => window.clearTimeout(id),
  now = () => Date.now(),
  createAbortController = () => new AbortController(),
  maxDurationMs = MAX_POLL_DURATION_MS,
  maxConsecutiveErrors = MAX_CONSECUTIVE_POLL_ERRORS,
  baseDelayMs = 1500,
  maxDelayMs = 5000,
}) {
  let stopped = false;
  let inFlight = false;
  let timerId = null;
  let controller = null;
  let pollCount = 0;
  let consecutiveErrors = 0;
  let startedAt = now();
  let generation = 0;

  const clearScheduledTimer = () => {
    if (timerId !== null) {
      clearTimer(timerId);
      timerId = null;
    }
  };

  const stop = () => {
    stopped = true;
    generation += 1;
    inFlight = false;
    clearScheduledTimer();
    if (controller) {
      controller.abort();
      controller = null;
    }
  };

  const scheduleNext = (delayMs) => {
    if (stopped) return;
    clearScheduledTimer();
    const remaining = maxDurationMs - (now() - startedAt);
    if (remaining <= 0) {
      stop();
      onTimeout?.({ jobId, slug, elapsedMs: now() - startedAt });
      return;
    }
    const clampedDelay = Math.min(Math.max(0, delayMs), remaining);
    timerId = setTimer(() => {
      timerId = null;
      tick();
    }, clampedDelay);
  };

  const tick = () => {
    if (stopped || inFlight) return;
    const elapsedMs = now() - startedAt;
    if (elapsedMs >= maxDurationMs) {
      stop();
      onTimeout?.({ jobId, slug, elapsedMs });
      return;
    }

    const currentGen = generation;
    const reqController = createAbortController();
    controller = reqController;
    inFlight = true;

    Promise.resolve()
      .then(() => fetchJob(slug, jobId, { signal: reqController.signal }))
      .then((job) => {
        if (stopped || currentGen !== generation || reqController.signal.aborted) {
          return;
        }
        inFlight = false;
        controller = null;
        consecutiveErrors = 0;

        if (!isTerminalJobStatus(job?.status)) {
          pollCount += 1;
          onUpdate?.(job);
          if (now() - startedAt >= maxDurationMs) {
            stop();
            onTimeout?.({ jobId, slug, elapsedMs: now() - startedAt });
            return;
          }
          scheduleNext(getNextPollDelayMs(pollCount, baseDelayMs, maxDelayMs));
          return;
        }

        stop();
        if (job.status === 'COMPLETED') {
          onComplete?.(job);
        } else {
          onUnavailable?.(job);
        }
      })
      .catch((error) => {
        if (
          stopped ||
          currentGen !== generation ||
          reqController.signal.aborted ||
          isAbortError(error)
        ) {
          return;
        }
        inFlight = false;
        controller = null;
        consecutiveErrors += 1;

        if (consecutiveErrors >= maxConsecutiveErrors) {
          stop();
          onError?.(error);
          return;
        }
        if (now() - startedAt >= maxDurationMs) {
          stop();
          onTimeout?.({ jobId, slug, elapsedMs: now() - startedAt });
          return;
        }
        scheduleNext(getNextPollDelayMs(consecutiveErrors, baseDelayMs, maxDelayMs));
      });
  };

  const start = ({ immediate = false } = {}) => {
    stopped = false;
    inFlight = false;
    pollCount = 0;
    consecutiveErrors = 0;
    startedAt = now();
    generation += 1;
    clearScheduledTimer();
    if (immediate) {
      tick();
    } else {
      scheduleNext(getNextPollDelayMs(0, baseDelayMs, maxDelayMs));
    }
  };

  return {
    start,
    stop,
    getState: () => ({
      stopped,
      inFlight,
      pollCount,
      consecutiveErrors,
      generation,
    }),
  };
}

export function normalizeCompletedJobToResult(job) {
  if (!job || typeof job !== 'object') {
    return null;
  }
  return {
    submissionId: job.submissionId ?? job.id ?? null,
    problemSlug: job.problemSlug ?? null,
    language: job.language ?? null,
    verdict: job.verdict ?? null,
    passedCount: job.passedCount ?? 0,
    totalCount: job.totalCount ?? 0,
    failedTestCaseOrder: job.failedTestCaseOrder ?? null,
    executionTimeMs: job.executionTimeMs ?? null,
    memoryUsedKb: job.memoryUsedKb ?? null,
    xpAwarded: job.xpAwarded ?? 0,
    newlySolved: Boolean(job.newlySolved),
    compileOutput: job.compileOutput ?? null,
    runtimeError: job.runtimeError ?? null,
    submittedAt: job.completedAt ?? job.submittedAt ?? job.createdAt ?? null,
  };
}
