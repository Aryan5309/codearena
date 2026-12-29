import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAcceptedCelebration } from './workspaceUtils.js';
import { validateAdminProblemForm } from './adminUtils.js';

test('buildAcceptedCelebration preserves hint-based XP metadata when present', () => {
  const payload = buildAcceptedCelebration(
    {
      submissionId: 42,
      problemSlug: 'reverse-a-string',
      language: 'java',
      verdict: 'ACCEPTED',
      passedCount: 3,
      totalCount: 3,
      xpAwarded: 15,
      originalXp: 20,
      hintsUsed: 2,
      xpMultiplier: 0.75,
      rewardPolicyVersion: 'HINT_XP_V1',
      newlySolved: true,
      submittedAt: '2026-12-29T12:00:00Z',
    },
    { mode: 'submit', problem: { slug: 'reverse-a-string', title: 'Reverse a String' } },
  );

  assert.equal(payload.xpAwarded, 15);
  assert.equal(payload.originalXp, 20);
  assert.equal(payload.hintsUsed, 2);
  assert.equal(payload.xpMultiplier, 0.75);
  assert.equal(payload.rewardPolicyVersion, 'HINT_XP_V1');
});

test('validateAdminProblemForm rejects partial hints on publish and missing title/content', () => {
  const base = {
    subjectId: 1,
    title: 'Two Sum',
    slug: 'two-sum',
    difficulty: 'EASY',
    statement: 'Given an array and target, print indices.',
    xpReward: 10,
    published: true,
  };

  const partial = validateAdminProblemForm(
    {
      ...base,
      hints: [
        { hintOrder: 1, title: 'Complement', content: 'Look for target - x.' },
        { hintOrder: 2, title: '', content: '' },
        { hintOrder: 3, title: '', content: '' },
      ],
    },
    1,
  );
  assert.ok(partial.hints, 'Should flag partial hints when publishing');

  const incomplete = validateAdminProblemForm(
    {
      ...base,
      published: false,
      hints: [
        { hintOrder: 1, title: 'Only title', content: '' },
      ],
    },
    0,
  );
  assert.ok(incomplete.hint1, 'Should require both title and content for filled hint');

  const valid = validateAdminProblemForm(
    {
      ...base,
      hints: [
        { hintOrder: 1, title: 'T1', content: 'C1' },
        { hintOrder: 2, title: 'T2', content: 'C2' },
        { hintOrder: 3, title: 'T3', content: 'C3' },
      ],
    },
    1,
  );
  assert.deepEqual(valid, {});
});
