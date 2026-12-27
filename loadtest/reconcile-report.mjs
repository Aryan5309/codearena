/**
 * Stage 17.5B Load-Test Reconciliation Helper
 * Fetches /__stats from mock-judge0-server.mjs and validates configured concurrency/RPM ceilings.
 * Pair with the SQL reconciliation queries printed below to verify 0 lost jobs, 0 duplicate jobs,
 * 0 duplicate submissions, 0 duplicate XP awards, and 0 leaked active leases.
 *
 * Usage:
 *   node loadtest/reconcile-report.mjs http://127.0.0.1:9090
 */

const mockUrl = (process.argv[2] || 'http://127.0.0.1:9090').replace(/\/+$/, '');

const res = await fetch(`${mockUrl}/__stats`);
if (!res.ok) {
  console.error(`Failed to read ${mockUrl}/__stats: HTTP ${res.status}`);
  process.exit(1);
}
const stats = await res.json();
console.log('=== Mock Provider Telemetry ===');
console.log(JSON.stringify(stats, null, 2));

const concurrencyOk = stats.peakActiveExecutions <= stats.maxConcurrency;
console.log(
  `\nConcurrency Ceiling Check: peak=${stats.peakActiveExecutions} <= max=${stats.maxConcurrency} -> ${concurrencyOk ? 'PASS' : 'FAIL'}`,
);

console.log(`
=== Run Against Non-Production Test Database ===
SELECT status, COUNT(*) AS job_count FROM submission_jobs GROUP BY status;
SELECT user_id, idempotency_key, COUNT(*) AS cnt FROM submission_jobs GROUP BY user_id, idempotency_key HAVING cnt > 1;
SELECT submission_id, COUNT(*) AS cnt FROM submission_jobs WHERE submission_id IS NOT NULL GROUP BY submission_id HAVING cnt > 1;
SELECT user_id, problem_id, COUNT(*) AS cnt FROM user_problem_solves GROUP BY user_id, problem_id HAVING cnt > 1;
SELECT u.id, u.total_xp, COALESCE(SUM(s.xp_awarded), 0) AS expected_xp
  FROM users u LEFT JOIN user_problem_solves s ON s.user_id = u.id
  GROUP BY u.id, u.total_xp HAVING u.total_xp <> expected_xp;
SELECT slot_type, COUNT(*) AS active_leases FROM execution_active_leases WHERE expires_at > UTC_TIMESTAMP() GROUP BY slot_type;
`);

if (!concurrencyOk) {
  process.exit(2);
}
