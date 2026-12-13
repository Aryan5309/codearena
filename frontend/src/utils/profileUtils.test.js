import assert from 'node:assert/strict';
import test from 'node:test';
import {
  VERDICT_FILTER_OPTIONS,
  computeLevelInfo,
  computePercentage,
  formatAccuracy,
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
