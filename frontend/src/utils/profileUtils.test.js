import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_SOLVES_PAGE_SIZE,
  VERDICT_FILTER_OPTIONS,
  buildActivityHeatmap,
  clampSolvesPageSize,
  collectAllSolvedProblemSlugs,
  computeCurrentStreakDays,
  computeEarnedMilestones,
  computeLevelInfo,
  computePercentage,
  formatAccuracy,
  formatRelativeTime,
  getHeatmapColorForCount,
  getInitials,
  getVerdictMeta,
} from './profileUtils.js';

test('computeLevelInfo handles zero, negative, and positive XP values', () => {
  assert.deepEqual(computeLevelInfo(0), {
    totalXp: 0,
    level: 1,
    nextLevelXp: 500,
    xpPercent: 0,
  });
  assert.deepEqual(computeLevelInfo(-50), {
    totalXp: 0,
    level: 1,
    nextLevelXp: 500,
    xpPercent: 0,
  });
  assert.deepEqual(computeLevelInfo(625), {
    totalXp: 625,
    level: 2,
    nextLevelXp: 1000,
    xpPercent: 25,
  });
});

test('formatAccuracy and computePercentage avoid division by zero and NaN', () => {
  assert.equal(formatAccuracy(0), '0.0%');
  assert.equal(formatAccuracy(66.7), '66.7%');
  assert.equal(formatAccuracy(undefined), '0.0%');

  assert.equal(computePercentage(0, 0), 0);
  assert.equal(computePercentage(2, 5), 40);
});

test('getInitials generates clean fallback and two-letter initials', () => {
  assert.equal(getInitials('Rohan Sharma'), 'RS');
  assert.equal(getInitials('Aryan'), 'AR');
  assert.equal(getInitials(''), 'CA');
});

test('getVerdictMeta maps all supported verdict filters', () => {
  assert.equal(VERDICT_FILTER_OPTIONS.length, 6);
  assert.equal(getVerdictMeta('ACCEPTED').label, 'Accepted');
  assert.equal(getVerdictMeta('WRONG_ANSWER').label, 'Wrong Answer');
  assert.equal(getVerdictMeta('TIME_LIMIT_EXCEEDED').label, 'Time Limit Exceeded');
});

test('computeCurrentStreakDays counts consecutive active days and returns 0 when empty', () => {
  const ref = new Date(2026, 11, 15, 12, 0, 0);
  assert.equal(computeCurrentStreakDays([], ref), 0);

  const subs = [
    { createdAt: new Date(2026, 11, 15, 9, 0, 0).toISOString() },
    { createdAt: new Date(2026, 11, 14, 18, 0, 0).toISOString() },
    { createdAt: new Date(2026, 11, 13, 14, 0, 0).toISOString() },
    { createdAt: new Date(2026, 11, 10, 14, 0, 0).toISOString() },
  ];
  assert.equal(computeCurrentStreakDays(subs, ref), 3);

  // Streak still counts if yesterday had activity and today has none yet
  const yesterdaySubs = [{ createdAt: new Date(2026, 11, 14, 18, 0, 0).toISOString() }];
  assert.equal(computeCurrentStreakDays(yesterdaySubs, ref), 1);
});

test('buildActivityHeatmap maps submission counts to exact palette tiers', () => {
  assert.equal(getHeatmapColorForCount(0), '#EFECE6');
  assert.equal(getHeatmapColorForCount(1), '#FDBA74');
  assert.equal(getHeatmapColorForCount(3), '#EA580C');
  assert.equal(getHeatmapColorForCount(4), '#9A3412');

  const ref = new Date(2026, 11, 15, 12, 0, 0);
  const subs = [
    { createdAt: new Date(2026, 11, 15, 9, 0, 0).toISOString() },
    { createdAt: new Date(2026, 11, 15, 10, 0, 0).toISOString() },
  ];
  const heatmap = buildActivityHeatmap(subs, 12, ref);
  assert.equal(heatmap.columns.length, 12);
  assert.equal(heatmap.totalActivityCount, 2);
  assert.equal(heatmap.activeDaysCount, 1);
});

test('computeEarnedMilestones unlocks badges strictly from real stats', () => {
  const locked = computeEarnedMilestones({
    totalSubmissions: 0,
    solvedCount: 0,
    totalXp: 0,
    accuracyPercent: 0,
    subjectProgress: [],
  });
  assert.equal(locked.every((b) => !b.unlocked), true);

  const partial = computeEarnedMilestones({
    totalSubmissions: 4,
    solvedCount: 2,
    totalXp: 30,
    accuracyPercent: 50,
    subjectProgress: [
      { subjectSlug: 'dsa', solvedCount: 1, totalProblems: 5 },
      { subjectSlug: 'java', solvedCount: 1, totalProblems: 5 },
    ],
  });
  assert.equal(partial.find((b) => b.id === 'first-code').unlocked, true);
  assert.equal(partial.find((b) => b.id === 'multi-subject').unlocked, true);
  assert.equal(partial.find((b) => b.id === 'xp-100').unlocked, false);
  assert.equal(partial.find((b) => b.id === 'accuracy-pro').unlocked, false);
});

test('formatRelativeTime formats recent and older dates cleanly', () => {
  const ref = new Date('2026-12-15T12:00:00Z');
  assert.equal(formatRelativeTime('2026-12-15T11:45:00Z', ref), '15m ago');
  assert.equal(formatRelativeTime('2026-12-13T12:00:00Z', ref), '2d ago');
  assert.equal(formatRelativeTime('', ref), '--');
});

test('clampSolvesPageSize never exceeds backend maximum of 50', () => {
  assert.equal(clampSolvesPageSize(100), MAX_SOLVES_PAGE_SIZE);
  assert.equal(clampSolvesPageSize(50), 50);
  assert.equal(clampSolvesPageSize(25), 25);
  assert.equal(clampSolvesPageSize(0), 10);
  assert.equal(clampSolvesPageSize(-5), 10);
  assert.equal(clampSolvesPageSize(Number.NaN), 10);
});

test('collectAllSolvedProblemSlugs handles 0, <50, exactly 50, >50 multi-page, duplicates, and API failure', async () => {
  const makeItems = (start, count) =>
    Array.from({ length: count }, (_, idx) => ({ problemSlug: `p-${start + idx}` }));

  // 0 solved problems
  const zeroCalls = [];
  const zeroSet = await collectAllSolvedProblemSlugs({
    fetchPage: async ({ page, size }) => {
      zeroCalls.push({ page, size });
      return { items: [], totalPages: 0, hasNext: false };
    },
  });
  assert.equal(zeroSet.size, 0);
  assert.deepEqual(zeroCalls, [{ page: 0, size: 50 }]);

  // Less than 50 solved problems
  const underCalls = [];
  const underSet = await collectAllSolvedProblemSlugs({
    pageSize: 100, // caller passes invalid >50 size -> must clamp to 50
    fetchPage: async ({ page, size }) => {
      underCalls.push({ page, size });
      return { items: makeItems(0, 12), totalPages: 1, hasNext: false };
    },
  });
  assert.equal(underSet.size, 12);
  assert.deepEqual(underCalls, [{ page: 0, size: 50 }]);

  // Exactly 50 solved problems
  const exactCalls = [];
  const exactSet = await collectAllSolvedProblemSlugs({
    fetchPage: async ({ page, size }) => {
      exactCalls.push({ page, size });
      return { items: makeItems(0, 50), totalPages: 1, hasNext: false };
    },
  });
  assert.equal(exactSet.size, 50);
  assert.deepEqual(exactCalls, [{ page: 0, size: 50 }]);

  // More than 50 solved problems across 3 pages + duplicate slugs + blank slug
  const pages = [
    { items: [...makeItems(0, 50)], totalPages: 3, hasNext: true },
    { items: [...makeItems(48, 50), { problemSlug: '  ' }], totalPages: 3, hasNext: true },
    { items: [...makeItems(95, 10)], totalPages: 3, hasNext: false },
  ];
  const multiCalls = [];
  const multiSet = await collectAllSolvedProblemSlugs({
    fetchPage: async ({ page, size }) => {
      multiCalls.push({ page, size });
      return pages[page];
    },
  });
  assert.equal(multiSet.size, 105);
  assert.equal(multiSet.has('p-0'), true);
  assert.equal(multiSet.has('p-104'), true);
  assert.deepEqual(multiCalls, [
    { page: 0, size: 50 },
    { page: 1, size: 50 },
    { page: 2, size: 50 },
  ]);

  // Multiple pages inferred from totalPages when hasNext is omitted
  const inferredCalls = [];
  const inferredSet = await collectAllSolvedProblemSlugs({
    fetchPage: async ({ page, size }) => {
      inferredCalls.push({ page, size });
      return page === 0
        ? { items: makeItems(0, 50), totalPages: 2 }
        : { items: makeItems(50, 5), totalPages: 2 };
    },
  });
  assert.equal(inferredSet.size, 55);
  assert.equal(inferredCalls.length, 2);

  // API failure propagates cleanly
  await assert.rejects(
    () =>
      collectAllSolvedProblemSlugs({
        fetchPage: async () => {
          throw new Error('HTTP 500');
        },
      }),
    /HTTP 500/,
  );
});
