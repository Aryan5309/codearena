import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

/**
 * CodeArena Stage 17.5B — Multi-Scenario 50-User Load-Test Script (k6)
 *
 * Scenarios (select via -e SCENARIO=...):
 *   run_burst            - 50 simultaneous Run Code requests
 *   submit_burst         - 50 simultaneous Submit Solution (202) + poll to drain
 *   mixed                - 50 VUs browsing, running, and submitting
 *   provider_429         - Run against mock-judge0 MODE=429 verifying cooldown & retries
 *   provider_5xx_slow    - Run against mock-judge0 MODE=5xx or MODE=slow
 *   duplicate_idempotency- Concurrent identical keys (1 job) + payload mismatch (409)
 *   worker_restart       - Submit 50 jobs, restart backend mid-drain, verify 0 lost
 *
 * NEVER point this script at live OnlineCompiler API keys or production TiDB.
 */

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const PROBLEM_SLUG = __ENV.PROBLEM_SLUG || 'two-sum';
const SCENARIO = __ENV.SCENARIO || 'submit_burst';
const TOKENS = (__ENV.JWT_TOKENS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const enqueueLatency = new Trend('submit_enqueue_latency_ms');
const runLatency = new Trend('run_latency_ms');
const jobCompletionTime = new Trend('submit_total_completion_ms');
const http5xxRate = new Rate('http_5xx_rate');
const accepted202 = new Counter('jobs_accepted_202');
const completedJobs = new Counter('jobs_completed');
const unavailableJobs = new Counter('jobs_execution_unavailable');
const conflict409 = new Counter('idempotency_conflict_409');
const throttled429 = new Counter('http_429_count');

const SCENARIO_CONFIGS = {
  run_burst: {
    exec: 'runBurst',
    executor: 'shared-iterations',
    vus: 50,
    iterations: 50,
    maxDuration: '2m',
  },
  submit_burst: {
    exec: 'submitBurst',
    executor: 'shared-iterations',
    vus: 50,
    iterations: 50,
    maxDuration: '5m',
  },
  mixed: {
    exec: 'mixedTraffic',
    executor: 'ramping-vus',
    startVUs: 10,
    stages: [
      { duration: '20s', target: 50 },
      { duration: '2m', target: 50 },
      { duration: '20s', target: 0 },
    ],
  },
  provider_429: {
    exec: 'submitBurst',
    executor: 'shared-iterations',
    vus: 20,
    iterations: 20,
    maxDuration: '4m',
  },
  provider_5xx_slow: {
    exec: 'submitBurst',
    executor: 'shared-iterations',
    vus: 20,
    iterations: 20,
    maxDuration: '4m',
  },
  duplicate_idempotency: {
    exec: 'duplicateIdempotency',
    executor: 'per-vu-iterations',
    vus: 5,
    iterations: 1,
    maxDuration: '1m',
  },
  worker_restart: {
    exec: 'submitBurst',
    executor: 'shared-iterations',
    vus: 50,
    iterations: 50,
    maxDuration: '6m',
  },
};

export const options = {
  scenarios: {
    active: SCENARIO_CONFIGS[SCENARIO] || SCENARIO_CONFIGS.submit_burst,
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
  thresholds: {
    http_5xx_rate: ['rate<0.01'],
    submit_enqueue_latency_ms: ['p(95)<500', 'p(99)<1000'],
  },
};

function authHeaders() {
  if (TOKENS.length === 0) {
    throw new Error('Pass comma-separated student JWTs via -e JWT_TOKENS="t1,t2,..."');
  }
  const token = TOKENS[(__VU - 1) % TOKENS.length];
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

function pollJobToTerminal(jobId, headers, submitStart) {
  let delaySec = 1.5;
  const maxWaitMs = 240_000;
  while (Date.now() - submitStart < maxWaitMs) {
    sleep(delaySec);
    const pollRes = http.get(
      `${BASE_URL}/api/problems/${PROBLEM_SLUG}/submissions/jobs/${jobId}`,
      { headers },
    );
    http5xxRate.add(pollRes.status >= 500);
    if (pollRes.status === 429) {
      throttled429.add(1);
    }
    if (pollRes.status !== 200) {
      delaySec = Math.min(5, delaySec * 1.5);
      continue;
    }

    const body = pollRes.json();
    if (body.status === 'COMPLETED') {
      completedJobs.add(1);
      jobCompletionTime.add(Date.now() - submitStart);
      check(body, {
        'no hidden test inputs leaked': (b) => b.inputData === undefined && b.expectedOutput === undefined,
      });
      return body;
    }
    if (body.status === 'EXECUTION_UNAVAILABLE') {
      unavailableJobs.add(1);
      return body;
    }
    delaySec = Math.min(5, delaySec * 1.5);
  }
  return null;
}

export function runBurst() {
  const headers = authHeaders();
  const start = Date.now();
  const res = http.post(
    `${BASE_URL}/api/problems/${PROBLEM_SLUG}/run`,
    JSON.stringify({ language: 'python', sourceCode: 'print("0 1")' }),
    { headers },
  );
  runLatency.add(Date.now() - start);
  http5xxRate.add(res.status >= 500);
  if (res.status === 429) throttled429.add(1);
  check(res, {
    'run safe response (200/429/503)': (r) => [200, 429, 503].includes(r.status),
  });
}

export function submitBurst() {
  const headers = authHeaders();
  const idemKey = `${SCENARIO}-vu-${__VU}-iter-${__ITER}-${Date.now()}`;
  const submitStart = Date.now();
  const submitRes = http.post(
    `${BASE_URL}/api/problems/${PROBLEM_SLUG}/submit`,
    JSON.stringify({
      language: 'java',
      sourceCode: 'public class Main { public static void main(String[] args) { System.out.println("0 1"); } }',
    }),
    { headers: { ...headers, 'Idempotency-Key': idemKey } },
  );

  enqueueLatency.add(Date.now() - submitStart);
  http5xxRate.add(submitRes.status >= 500);
  if (submitRes.status === 429) throttled429.add(1);

  if (!check(submitRes, { 'submit 202 accepted': (r) => r.status === 202 })) {
    return;
  }
  accepted202.add(1);
  const jobId = submitRes.json()?.jobId;
  if (jobId) {
    pollJobToTerminal(jobId, headers, submitStart);
  }
}

export function mixedTraffic() {
  const headers = authHeaders();
  const r1 = http.get(`${BASE_URL}/api/subjects`);
  http5xxRate.add(r1.status >= 500);
  const r2 = http.get(`${BASE_URL}/api/problems/${PROBLEM_SLUG}`);
  http5xxRate.add(r2.status >= 500);
  if (Math.random() < 0.5) {
    runBurst();
  } else {
    submitBurst();
  }
  sleep(1 + Math.random() * 2);
}

export function duplicateIdempotency() {
  const headers = authHeaders();
  const sharedKey = `dup-check-vu-${__VU}`;
  const first = http.post(
    `${BASE_URL}/api/problems/${PROBLEM_SLUG}/submit`,
    JSON.stringify({ language: 'python', sourceCode: 'print("0 1")' }),
    { headers: { ...headers, 'Idempotency-Key': sharedKey } },
  );
  const second = http.post(
    `${BASE_URL}/api/problems/${PROBLEM_SLUG}/submit`,
    JSON.stringify({ language: 'python', sourceCode: 'print("0 1")' }),
    { headers: { ...headers, 'Idempotency-Key': sharedKey } },
  );
  check({ first, second }, {
    'identical key returns same jobId': (r) =>
      r.first.status === 202 && r.second.status === 202 && r.first.json()?.jobId === r.second.json()?.jobId,
  });

  const mismatch = http.post(
    `${BASE_URL}/api/problems/${PROBLEM_SLUG}/submit`,
    JSON.stringify({ language: 'python', sourceCode: 'print("DIFFERENT")' }),
    { headers: { ...headers, 'Idempotency-Key': sharedKey } },
  );
  if (mismatch.status === 409) conflict409.add(1);
  check(mismatch, { 'mismatch payload returns 409 Conflict': (r) => r.status === 409 });
}
