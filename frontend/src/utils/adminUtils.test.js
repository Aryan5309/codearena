import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isAdminUser,
  slugifyValue,
  validateAdminProblemForm,
  validateTestCaseInput,
} from './adminUtils.js';

test('isAdminUser grants access strictly to ADMIN role', () => {
  assert.equal(isAdminUser({ role: 'ADMIN' }), true);
  assert.equal(isAdminUser({ role: 'STUDENT' }), false);
  assert.equal(isAdminUser(null), false);
});

test('slugifyValue normalizes titles into lowercase kebab-case slugs', () => {
  assert.equal(slugifyValue('Binary Search Tree (BST)!'), 'binary-search-tree-bst');
  assert.equal(slugifyValue('  Two   Sum  '), 'two-sum');
});

test('validateAdminProblemForm enforces required fields and test cases before publishing', () => {
  const emptyErrors = validateAdminProblemForm(
    {
      subjectId: '',
      title: 'A',
      slug: 'INVALID SLUG',
      difficulty: 'INSANE',
      statement: 'short',
      xpReward: 0,
      published: true,
    },
    0,
  );
  assert.ok(emptyErrors.subjectId);
  assert.ok(emptyErrors.title);
  assert.ok(emptyErrors.slug);
  assert.ok(emptyErrors.difficulty);
  assert.ok(emptyErrors.statement);
  assert.ok(emptyErrors.xpReward);
  assert.ok(emptyErrors.published);

  const validErrors = validateAdminProblemForm(
    {
      subjectId: 1,
      title: 'Binary Search',
      slug: 'binary-search',
      difficulty: 'EASY',
      statement: 'Given a sorted array of integers, find the target index.',
      xpReward: 10,
      published: true,
    },
    1,
  );
  assert.deepEqual(validErrors, {});
});

test('validateTestCaseInput requires inputData and non-blank expectedOutput', () => {
  assert.match(validateTestCaseInput({ inputData: '', expectedOutput: '1' }), /cannot be empty/i);
  assert.match(validateTestCaseInput({ inputData: '5', expectedOutput: '   ' }), /required/i);
  assert.equal(validateTestCaseInput({ inputData: '5', expectedOutput: '10' }), '');
});
