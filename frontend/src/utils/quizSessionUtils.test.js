import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildQuizSubmitPayload,
  clearQuizAnswer,
  clearQuizDraft,
  computeQuizResultBreakdown,
  createQuizSession,
  createQuizSubmitGuard,
  getQuizProgress,
  loadActiveQuizAttemptId,
  loadQuizDraft,
  navigateQuizQuestion,
  nextQuizQuestion,
  previousQuizQuestion,
  saveQuizDraft,
  selectQuizAnswer,
} from './quizSessionUtils.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

const SAMPLE_QUESTIONS = [
  { id: 101, questionText: 'Q1?', optionA: 'A1', optionB: 'B1', optionC: 'C1', optionD: 'D1', difficulty: 'EASY' },
  { id: 205, questionText: 'Q2?', optionA: 'A2', optionB: 'B2', optionC: 'C2', optionD: 'D2', difficulty: 'MEDIUM' },
  { id: 309, questionText: 'Q3?', optionA: 'A3', optionB: 'B3', optionC: 'C3', optionD: 'D3', difficulty: 'HARD' },
];

test('selecting an answer stores it by question ID without marking submitted or revealing correctness', () => {
  const initial = createQuizSession({ attemptId: 50, subjectSlug: 'dsa', questions: SAMPLE_QUESTIONS });
  const updated = selectQuizAnswer(initial, 101, 'B');

  assert.equal(updated.submitted, false);
  assert.equal(updated.selections['101'], 'B');
  assert.equal('correct' in updated, false);
  assert.equal('correctOption' in updated, false);
  assert.equal('explanation' in updated, false);
});

test('Next and Previous preserve answers and restore prior selections', () => {
  let session = createQuizSession({ attemptId: 51, subjectSlug: 'dsa', questions: SAMPLE_QUESTIONS });
  session = selectQuizAnswer(session, 101, 'A');
  session = nextQuizQuestion(session);
  assert.equal(session.currentIndex, 1);
  assert.equal(session.selections['101'], 'A');

  session = selectQuizAnswer(session, 205, 'C');
  session = nextQuizQuestion(session);
  assert.equal(session.currentIndex, 2);
  assert.equal(session.selections['205'], 'C');

  session = previousQuizQuestion(session);
  assert.equal(session.currentIndex, 1);
  assert.equal(session.selections['205'], 'C');

  session = previousQuizQuestion(session);
  assert.equal(session.currentIndex, 0);
  assert.equal(session.selections['101'], 'A');
});

test('changing or clearing an answer updates only that question ID', () => {
  let session = createQuizSession({ attemptId: 52, subjectSlug: 'dsa', questions: SAMPLE_QUESTIONS });
  session = selectQuizAnswer(session, 101, 'A');
  session = selectQuizAnswer(session, 205, 'D');
  session = selectQuizAnswer(session, 101, 'C');

  assert.equal(session.selections['101'], 'C');
  assert.equal(session.selections['205'], 'D');

  session = clearQuizAnswer(session, 205);
  assert.equal(session.selections['205'], undefined);
  assert.equal(session.selections['101'], 'C');
});

test('question navigation grid jumps across questions while preserving all answers and tracking counts', () => {
  let session = createQuizSession({ attemptId: 53, subjectSlug: 'dsa', questions: SAMPLE_QUESTIONS });
  session = selectQuizAnswer(session, 101, 'B');
  session = navigateQuizQuestion(session, 2);
  session = selectQuizAnswer(session, 309, 'D');
  session = navigateQuizQuestion(session, 1);

  const progress = getQuizProgress(session);
  assert.equal(progress.totalQuestions, 3);
  assert.equal(progress.answeredCount, 2);
  assert.equal(progress.unansweredCount, 1);
  assert.equal(progress.currentNumber, 2);
  assert.equal(progress.items[0].answered, true);
  assert.equal(progress.items[1].answered, false);
  assert.equal(progress.items[1].isCurrent, true);
  assert.equal(progress.items[2].answered, true);
});

test('buildQuizSubmitPayload returns complete deduplicated answer set keyed by question ID', () => {
  let session = createQuizSession({ attemptId: 54, subjectSlug: 'dsa', questions: SAMPLE_QUESTIONS });
  session = selectQuizAnswer(session, 309, 'C');
  session = selectQuizAnswer(session, 101, 'A');

  assert.deepEqual(buildQuizSubmitPayload(session), [
    { questionId: 101, selectedOption: 'A' },
    { questionId: 309, selectedOption: 'C' },
  ]);
});

test('computeQuizResultBreakdown separates correct, incorrect, and unanswered from backend results', () => {
  const breakdown = computeQuizResultBreakdown({
    totalQuestions: 3,
    correctCount: 1,
    incorrectCount: 2,
    scorePercent: 33.33,
    xpAwarded: 10,
    results: [
      { questionId: 101, selectedOption: 'A', correct: true, correctOption: 'A', explanation: 'Yes' },
      { questionId: 205, selectedOption: 'B', correct: false, correctOption: 'C', explanation: 'No' },
      { questionId: 309, selectedOption: null, correct: false, correctOption: 'D', explanation: 'Skipped' },
    ],
  });

  assert.deepEqual(breakdown, {
    totalQuestions: 3,
    correctCount: 1,
    incorrectCount: 1,
    unansweredCount: 1,
    scorePercent: 33.33,
    xpAwarded: 10,
  });
});

test('submit guard prevents duplicate in-flight and post-success submissions while allowing retry after error', () => {
  const guard = createQuizSubmitGuard();
  assert.equal(guard.tryAcquire(), true);
  assert.equal(guard.tryAcquire(), false);

  // Network error releases the guard so student can retry without losing answers.
  guard.markFailed();
  assert.equal(guard.isLocked(), false);
  assert.equal(guard.tryAcquire(), true);

  // Once succeeded, edits and repeat submits remain permanently blocked for this attempt.
  guard.markSucceeded();
  assert.equal(guard.isLocked(), true);
  assert.equal(guard.tryAcquire(), false);
});

test('submitted session blocks further answer edits', () => {
  const session = createQuizSession({
    attemptId: 55,
    subjectSlug: 'dsa',
    questions: SAMPLE_QUESTIONS,
    selections: { 101: 'A' },
    submitted: true,
  });
  const after = selectQuizAnswer(session, 101, 'D');
  assert.equal(after.selections['101'], 'A');
});

test('draft persistence restores active attempt ID and selections across refresh and clears cleanly', () => {
  const storage = createMemoryStorage();
  let session = createQuizSession({ attemptId: 77, subjectSlug: 'dsa', questions: SAMPLE_QUESTIONS });
  session = selectQuizAnswer(session, 205, 'B');
  session = navigateQuizQuestion(session, 2);

  saveQuizDraft(session, storage);
  assert.equal(loadActiveQuizAttemptId('dsa', storage), 77);

  const loaded = loadQuizDraft(77, storage);
  assert.equal(loaded.currentIndex, 2);
  assert.deepEqual(loaded.selections, { 205: 'B' });

  const restored = createQuizSession({
    attemptId: 77,
    subjectSlug: 'dsa',
    questions: SAMPLE_QUESTIONS,
    selections: loaded.selections,
    currentIndex: loaded.currentIndex,
  });
  assert.equal(restored.selections['205'], 'B');
  assert.equal(restored.currentIndex, 2);

  clearQuizDraft(77, 'dsa', storage);
  assert.equal(loadActiveQuizAttemptId('dsa', storage), null);
  assert.equal(loadQuizDraft(77, storage), null);
});

test('corrupt or mismatched draft data fails safely without throwing or polluting selections', () => {
  const storage = createMemoryStorage();
  storage.setItem('codearena:mcq-quiz-draft:88', '{invalid-json');
  assert.equal(loadQuizDraft(88, storage), null);

  storage.setItem(
    'codearena:mcq-quiz-draft:88',
    JSON.stringify({ attemptId: 99, selections: { 101: 'A' }, currentIndex: 0 }),
  );
  assert.equal(loadQuizDraft(88, storage), null);

  storage.setItem('codearena:mcq-quiz-active:dsa', 'not-a-number');
  assert.equal(loadActiveQuizAttemptId('dsa', storage), null);
});

test('network failure releases submit guard while keeping all selected answers intact for retry', () => {
  let session = createQuizSession({ attemptId: 91, subjectSlug: 'dsa', questions: SAMPLE_QUESTIONS });
  session = selectQuizAnswer(session, 101, 'B');
  session = selectQuizAnswer(session, 205, 'D');
  const guard = createQuizSubmitGuard();

  assert.equal(guard.tryAcquire(), true);
  // Simulate failed network call: guard unlocks, session remains unsubmitted with answers preserved.
  guard.markFailed();
  assert.equal(guard.isLocked(), false);
  assert.equal(session.submitted, false);
  assert.deepEqual(buildQuizSubmitPayload(session), [
    { questionId: 101, selectedOption: 'B' },
    { questionId: 205, selectedOption: 'D' },
  ]);

  // Retry succeeds and locks session.
  assert.equal(guard.tryAcquire(), true);
  guard.markSucceeded();
  assert.equal(guard.isLocked(), true);
});
