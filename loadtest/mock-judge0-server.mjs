import http from 'node:http';
import crypto from 'node:crypto';

/**
 * Local Judge0-compatible mock provider for Stage 17 load testing.
 * Models actual per-test-case POST /submissions counting, concurrency cap, RPM cap,
 * configurable latency, HTTP 429 + Retry-After, HTTP 502/503, and timeout modes.
 *
 * Usage:
 *   PORT=9090 MAX_CONCURRENCY=4 MAX_RPM=60 MODE=normal node loadtest/mock-judge0-server.mjs
 */

const PORT = Number(process.env.PORT || 9090);
const MAX_CONCURRENCY = Number(process.env.MAX_CONCURRENCY || 4);
const MAX_RPM = Number(process.env.MAX_RPM || 60);
const LATENCY_MS = Number(process.env.LATENCY_MS || 250);
const MODE = String(process.env.MODE || 'normal'); // normal | 429 | 5xx | slow | timeout

const LANGUAGES = [
  { id: 50, name: 'C (GCC 9.2.0)', is_archived: false },
  { id: 54, name: 'C++ (GCC 9.2.0)', is_archived: false },
  { id: 71, name: 'Python (3.8.1)', is_archived: false },
  { id: 91, name: 'Java (JDK 17.0.6)', is_archived: false },
  { id: 93, name: 'JavaScript (Node.js 18.15.0)', is_archived: false },
];

const submissions = new Map();
let activeExecutions = 0;
let peakActiveExecutions = 0;
let windowStartMs = Date.now();
let windowPostCount = 0;
const stats = {
  totalLanguagesGet: 0,
  totalSubmissionsPost: 0,
  totalPollGet: 0,
  rejected429Concurrency: 0,
  rejected429Rpm: 0,
  rejected5xx: 0,
  completedRuns: 0,
};

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const path = url.pathname;

  if (req.method === 'GET' && path === '/__stats') {
    return sendJson(res, 200, {
      mode: MODE,
      maxConcurrency: MAX_CONCURRENCY,
      maxRpm: MAX_RPM,
      activeExecutions,
      peakActiveExecutions,
      windowPostCount,
      ...stats,
    });
  }

  if (req.method === 'POST' && path === '/__reset') {
    submissions.clear();
    activeExecutions = 0;
    peakActiveExecutions = 0;
    windowStartMs = Date.now();
    windowPostCount = 0;
    Object.keys(stats).forEach((k) => { stats[k] = 0; });
    return sendJson(res, 200, { reset: true });
  }

  if (req.method === 'GET' && path === '/languages') {
    stats.totalLanguagesGet += 1;
    return sendJson(res, 200, LANGUAGES);
  }

  if (req.method === 'POST' && path === '/submissions') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const now = Date.now();
      if (now - windowStartMs >= 60_000) {
        windowStartMs = now;
        windowPostCount = 0;
      }

      if (MODE === '429') {
        stats.rejected429Rpm += 1;
        return sendJson(res, 429, { error: 'Simulated rate limit' }, { 'Retry-After': '3' });
      }
      if (MODE === '5xx') {
        stats.rejected5xx += 1;
        return sendJson(res, 503, { error: 'Simulated upstream failure' });
      }
      if (MODE === 'timeout') {
        // Hold connection beyond client read timeout
        setTimeout(() => {
          if (!res.writableEnded) res.destroy();
        }, 30_000);
        return;
      }

      if (windowPostCount >= MAX_RPM) {
        stats.rejected429Rpm += 1;
        const retryAfter = Math.max(1, Math.ceil((60_000 - (now - windowStartMs)) / 1000));
        return sendJson(res, 429, { error: 'RPM limit exceeded' }, { 'Retry-After': String(retryAfter) });
      }
      if (activeExecutions >= MAX_CONCURRENCY) {
        stats.rejected429Concurrency += 1;
        return sendJson(res, 429, { error: 'Concurrency limit exceeded' }, { 'Retry-After': '2' });
      }

      stats.totalSubmissionsPost += 1;
      windowPostCount += 1;
      activeExecutions += 1;
      peakActiveExecutions = Math.max(peakActiveExecutions, activeExecutions);

      const token = crypto.randomUUID();
      const finishAt = now + (MODE === 'slow' ? 5000 : LATENCY_MS);
      submissions.set(token, { finishAt, done: false });

      setTimeout(() => {
        const entry = submissions.get(token);
        if (entry && !entry.done) {
          entry.done = true;
          activeExecutions = Math.max(0, activeExecutions - 1);
          stats.completedRuns += 1;
        }
      }, MODE === 'slow' ? 5000 : LATENCY_MS);

      return sendJson(res, 201, { token });
    });
    return;
  }

  if (req.method === 'GET' && path.startsWith('/submissions/')) {
    stats.totalPollGet += 1;
    const token = path.slice('/submissions/'.length);
    const entry = submissions.get(token);
    if (!entry) {
      return sendJson(res, 404, { error: 'Token not found' });
    }
    if (!entry.done && Date.now() < entry.finishAt) {
      return sendJson(res, 200, { token, status: { id: 2, description: 'Processing' } });
    }
    return sendJson(res, 200, {
      token,
      status: { id: 3, description: 'Accepted' },
      stdout: Buffer.from('0 1').toString('base64'),
      time: '0.018',
      memory: 2048,
    });
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(
    `[mock-judge0] Listening on http://127.0.0.1:${PORT} (mode=${MODE}, maxConcurrency=${MAX_CONCURRENCY}, maxRpm=${MAX_RPM}, latencyMs=${LATENCY_MS})`,
  );
});
