import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractLearningApiError,
  formatScorePercent,
  getMcqOptionsList,
  validateAdminMcqForm,
  validateAdminTopicForm,
} from './learningUtils.js';

test('getMcqOptionsList returns A-D options without answer keys', () => {
  const options = getMcqOptionsList({
    optionA: 'O(1)',
    optionB: 'O(log n)',
    optionC: 'O(n)',
    optionD: 'O(n^2)',
  });
  assert.deepEqual(
    options.map((o) => o.key),
    ['A', 'B', 'C', 'D'],
  );
  assert.equal(options[0].text, 'O(1)');
  assert.equal(options[3].text, 'O(n^2)');
});

test('validateAdminTopicForm enforces required fields and slug format', () => {
  const invalid = validateAdminTopicForm({
    subjectId: '',
    name: 'A',
    slug: 'Bad Slug!',
    displayOrder: -1,
  });
  assert.ok(invalid.subjectId);
  assert.ok(invalid.name);
  assert.ok(invalid.slug);
  assert.ok(invalid.displayOrder);

  const valid = validateAdminTopicForm({
    subjectId: '1',
    name: 'Arrays',
    slug: 'arrays',
    displayOrder: 0,
  });
  assert.deepEqual(valid, {});
});

test('validateAdminMcqForm requires four options, valid answer, XP, and explanation when publishing', () => {
  const base = {
    subjectId: '1',
    difficulty: 'EASY',
    questionText: 'What is FIFO?',
    optionA: 'First In First Out',
    optionB: 'First In Final Out',
    optionC: 'Fast In Fast Out',
    optionD: 'Fixed Index First Out',
    correctOption: 'A',
    explanation: '',
    xpReward: 5,
    displayOrder: 1,
    published: true,
  };
  const missingExplanation = validateAdminMcqForm(base);
  assert.ok(missingExplanation.explanation);

  const draftValid = validateAdminMcqForm({ ...base, published: false });
  assert.deepEqual(draftValid, {});

  const badOption = validateAdminMcqForm({ ...base, explanation: 'Queue rule.', optionC: '   ', correctOption: 'E', xpReward: 999 });
  assert.ok(badOption.optionC);
  assert.ok(badOption.correctOption);
  assert.ok(badOption.xpReward);
});

test('formatScorePercent and extractLearningApiError format outputs safely', () => {
  assert.equal(formatScorePercent(100), '100%');
  assert.equal(formatScorePercent(66.67), '66.7%');
  assert.equal(formatScorePercent(NaN), '0%');
  assert.match(extractLearningApiError({ response: { status: 401 } }), /sign in/i);
  assert.match(
    extractLearningApiError({ response: { status: 409, data: { message: 'Already submitted.' } } }),
    /Already submitted/,
  );
});
