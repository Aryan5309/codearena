import assert from 'node:assert/strict';
import test from 'node:test';
import {
  VERDICT_FILTER_OPTIONS,
  buildActivityHeatmap,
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
