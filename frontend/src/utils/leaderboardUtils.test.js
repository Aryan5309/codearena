import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_LEADERBOARD_STUDENTS,
  computeXpBarPercent,
  filterAndSortLeaderboard,
  formatAcceptanceRate,
  mergeDevLeaderboardEntries,
  splitLeaderboardPodium,
} from './leaderboardUtils.js';

test('DEMO_LEADERBOARD_STUDENTS contains 5 unique profiles ordered by XP with avatar paths', () => {
  assert.equal(DEMO_LEADERBOARD_STUDENTS.length, 5);
  const usernames = new Set(DEMO_LEADERBOARD_STUDENTS.map((s) => s.username));
  assert.equal(usernames.size, 5);
  for (let i = 1; i < DEMO_LEADERBOARD_STUDENTS.length; i += 1) {
    assert.ok(DEMO_LEADERBOARD_STUDENTS[i - 1].totalXp > DEMO_LEADERBOARD_STUDENTS[i].totalXp);
  }
  for (const student of DEMO_LEADERBOARD_STUDENTS) {
    assert.ok(student.avatarUrl.startsWith('/avatars/'));
    assert.equal(student.demo, true);
  }
});

test('mergeDevLeaderboardEntries merges real students with demo students by XP without overwriting real users', () => {
  const realUsers = [
    { rank: 1, username: 'top_student', fullName: 'Top Student', totalXp: 520, solvedCount: 28, demo: false },
    { rank: 2, username: 'aarav_codes', fullName: 'Real Aarav', totalXp: 150, solvedCount: 8, demo: false },
  ];

  const merged = mergeDevLeaderboardEntries(realUsers, true);
  assert.equal(merged.length, 6);
  assert.equal(merged[0].username, 'top_student');
  assert.equal(merged[0].rank, 1);
  assert.equal(merged[1].username, 'priya_dev');
  assert.equal(merged[1].rank, 2);

  const realAarav = merged.find((entry) => entry.username === 'aarav_codes');
  assert.equal(realAarav.fullName, 'Real Aarav');
  assert.equal(realAarav.demo, false);
});

test('mergeDevLeaderboardEntries strips demo entries when includeDemo is false', () => {
  const filtered = mergeDevLeaderboardEntries(DEMO_LEADERBOARD_STUDENTS, false);
  assert.deepEqual(filtered, []);
});

test('formatAcceptanceRate formats numeric rates cleanly and shows -- when zero submissions', () => {
  assert.equal(formatAcceptanceRate({ acceptanceRate: 86.7, submissionCount: 30 }), '86.7%');
  assert.equal(formatAcceptanceRate({ acceptanceRate: 0, submissionCount: 0 }), '--');
  assert.equal(formatAcceptanceRate(null), '--');
});

test('splitLeaderboardPodium extracts top 3 only on page 0 when at least 3 entries exist', () => {
  const twoItems = DEMO_LEADERBOARD_STUDENTS.slice(0, 2);
  assert.deepEqual(splitLeaderboardPodium(twoItems, 0), { podium: [], remaining: twoItems });

  const fiveItems = DEMO_LEADERBOARD_STUDENTS;
  const page0 = splitLeaderboardPodium(fiveItems, 0);
  assert.equal(page0.podium.length, 3);
  assert.equal(page0.remaining.length, 2);

  const page1 = splitLeaderboardPodium(fiveItems, 1);
  assert.equal(page1.podium.length, 0);
  assert.equal(page1.remaining.length, 5);
});

test('filterAndSortLeaderboard filters by name, username, or specialization and sorts by solved count', () => {
  const ranked = DEMO_LEADERBOARD_STUDENTS.map((s, idx) => ({ ...s, rank: idx + 1 }));
  const filtered = filterAndSortLeaderboard(ranked, { query: 'priya', tab: 'all-time' });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].username, 'priya_dev');
  assert.equal(filtered[0].rank, 2);

  const customItems = [
    { rank: 1, username: 'high_xp', fullName: 'High XP', totalXp: 300, solvedCount: 10 },
    { rank: 2, username: 'more_solved', fullName: 'More Solved', totalXp: 250, solvedCount: 18 },
  ];
  const bySolvers = filterAndSortLeaderboard(customItems, { query: '', tab: 'top-solvers' });
  assert.equal(bySolvers[0].username, 'more_solved');
});

test('computeXpBarPercent scales proportionally relative to leader XP and handles zero safely', () => {
  assert.equal(computeXpBarPercent(230, 460), 50);
  assert.equal(computeXpBarPercent(500, 460), 100);
  assert.equal(computeXpBarPercent(0, 460), 0);
  assert.equal(computeXpBarPercent(100, 0), 0);
});
