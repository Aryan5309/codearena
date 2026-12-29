import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WORKSPACE_LANGUAGES,
  buildAcceptedCelebration,
  classifyWorkspaceApiError,
  extractSampleCases,
  getStarterCode,
  getVerdictDisplay,
  parseConstraintsList,
  selectActiveExecutionOutcome,
} from './workspaceUtils.js';

test('WORKSPACE_LANGUAGES covers all five backend languages with starter templates', () => {
  assert.deepEqual(
    WORKSPACE_LANGUAGES.map((l) => l.id),
    ['java', 'python', 'cpp', 'c', 'javascript'],
  );
  for (const lang of WORKSPACE_LANGUAGES) {
    assert.ok(getStarterCode(lang.id).length > 10);
  }
  assert.match(getStarterCode('java'), /public class Main/);
});

test('parseConstraintsList splits backend semicolon and newline constraints', () => {
  assert.deepEqual(
    parseConstraintsList('2 <= n <= 10^4; -10^9 <= nums[i] <= 10^9\nExactly one valid pair.'),
    ['2 <= n <= 10^4', '-10^9 <= nums[i] <= 10^9', 'Exactly one valid pair.'],
  );
  assert.deepEqual(parseConstraintsList(''), []);
});

test('extractSampleCases maps ProblemDetailResponse.sampleTestCases accurately', () => {
  const cases = extractSampleCases({
    sampleInput: 'fallback-in',
    sampleOutput: 'fallback-out',
    sampleTestCases: [
      { id: 11, inputData: '4 9\n2 7 11 15', expectedOutput: '0 1', orderIndex: 1 },
    ],
  });

  assert.equal(cases.length, 1);
  assert.equal(cases[0].id, 11);
  assert.equal(cases[0].label, 'Case 1');
  assert.equal(cases[0].inputData, '4 9\n2 7 11 15');
  assert.equal(cases[0].expectedOutput, '0 1');
});

test('getVerdictDisplay maps all five backend SubmissionVerdict enums', () => {
  assert.equal(getVerdictDisplay('ACCEPTED').label, 'Accepted');
  assert.equal(getVerdictDisplay('WRONG_ANSWER').label, 'Wrong Answer');
  assert.equal(getVerdictDisplay('COMPILATION_ERROR').label, 'Compilation Error');
  assert.equal(getVerdictDisplay('RUNTIME_ERROR').label, 'Runtime Error');
  assert.equal(getVerdictDisplay('TIME_LIMIT_EXCEEDED').label, 'Time Limit Exceeded');
});

test('classifyWorkspaceApiError translates technical errors into user-friendly messages', () => {
  const err503 = classifyWorkspaceApiError(
    {
      response: {
        status: 503,
        data: { message: 'Code execution is currently unavailable in mock mode (Judge0 execution is disabled).' },
      },
    },
    'Fallback',
  );
  assert.equal(err503.kind, 'service_unavailable');
  assert.equal(err503.status, 503);
  assert.equal(err503.title, 'Code Runner Unavailable');
  assert.doesNotMatch(err503.message, /mock mode|judge0|http/i);

  const err429 = classifyWorkspaceApiError({ response: { status: 429, data: {} } }, 'Fallback');
  assert.equal(err429.kind, 'rate_limited');
  assert.equal(err429.title, 'Too Many Attempts');

  const err401 = classifyWorkspaceApiError({ response: { status: 401, data: {} } }, 'Fallback');
  assert.equal(err401.kind, 'unauthorized');
  assert.equal(err401.title, 'Sign In Required');

  const err404 = classifyWorkspaceApiError(
    { response: { status: 404, data: { message: 'Problem not found: unknown' } } },
    'Fallback',
  );
  assert.equal(err404.kind, 'not_found');

  const err409 = classifyWorkspaceApiError(
    {
      response: {
        status: 409,
        data: {
          message: 'Idempotency-Key was already used with a different problem, language, or source code.',
        },
      },
    },
    'Fallback',
  );
  assert.equal(err409.kind, 'conflict');
  assert.equal(err409.status, 409);
  assert.equal(err409.title, 'Submission Conflict');
  assert.match(err409.message, /Idempotency-Key/i);

  const err409Fallback = classifyWorkspaceApiError(
    { response: { status: 409, data: {} } },
    'Fallback',
  );
  assert.equal(err409Fallback.kind, 'conflict');
  assert.equal(err409Fallback.status, 409);
  assert.match(err409Fallback.message, /different problem, language, or source code/i);

  const err400Blank = classifyWorkspaceApiError(
    { response: { status: 400, data: { message: 'sourceCode: must not be blank' } } },
    'Fallback',
  );
  assert.equal(err400Blank.kind, 'validation_error');
  assert.match(err400Blank.message, /cannot be empty/i);
  assert.doesNotMatch(err400Blank.message, /sourceCode:/);

  const err400Size = classifyWorkspaceApiError(
    { response: { status: 400, data: { message: 'Source code exceeds maximum allowed size' } } },
    'Fallback',
  );
  assert.equal(err400Size.kind, 'validation_error');
  assert.match(err400Size.message, /too long/i);

  const errNet = classifyWorkspaceApiError({}, 'Fallback');
  assert.equal(errNet.kind, 'network_error');
  assert.equal(errNet.status, null);
  assert.doesNotMatch(errNet.message, /backend|spring/i);

  const errTimeout = classifyWorkspaceApiError(
    { code: 'ECONNABORTED', message: 'timeout of 55000ms exceeded' },
    'Fallback',
  );
  assert.equal(errTimeout.kind, 'timeout');
  assert.equal(errTimeout.status, null);
  assert.match(errTimeout.message, /Submissions tab/i);
});

test('selectActiveExecutionOutcome isolates modes and clears stale results on failure or loading', () => {
  const sampleRun = { overallVerdict: 'ACCEPTED', passedCount: 1, totalCount: 1 };
  const sampleSubmit = { verdict: 'ACCEPTED', xpAwarded: 10 };
  const err503 = { kind: 'service_unavailable', status: 503, message: 'Unavailable' };

  assert.deepEqual(
    selectActiveExecutionOutcome({
      executionMode: 'run',
      runResult: sampleRun,
      submitResult: sampleSubmit,
      executionError: null,
      isExecuting: false,
    }),
    { type: 'run', data: sampleRun },
  );

  // Starting or failing a Run must never fall back to displaying an old Submit verdict
  assert.equal(
    selectActiveExecutionOutcome({
      executionMode: 'run',
      runResult: null,
      submitResult: sampleSubmit,
      executionError: null,
      isExecuting: true,
    }),
    null,
  );
  assert.equal(
    selectActiveExecutionOutcome({
      executionMode: 'run',
      runResult: sampleRun,
      submitResult: sampleSubmit,
      executionError: err503,
      isExecuting: false,
    }),
    null,
  );

  // Failed Submit clears/hides any prior Accepted outcome
  assert.equal(
    selectActiveExecutionOutcome({
      executionMode: 'submit',
      runResult: sampleRun,
      submitResult: sampleSubmit,
      executionError: err503,
      isExecuting: false,
    }),
    null,
  );
});

test('buildAcceptedCelebration triggers strictly once for accepted full submits', () => {
  const seen = new Set();
  const problem = { slug: 'java-overloading-vs-overriding', title: 'Method Overloading' };
  const acceptedSubmit = {
    submissionId: 101,
    verdict: 'ACCEPTED',
    language: 'java',
    passedCount: 4,
    totalCount: 4,
    executionTimeMs: 710,
    memoryUsedKb: 246612,
    xpAwarded: 10,
    newlySolved: true,
    submittedAt: '2026-12-29T02:00:00Z',
  };

  // Sample run never triggers celebration
  assert.equal(buildAcceptedCelebration(acceptedSubmit, { mode: 'run', problem, seenIds: seen }), null);
  // Non-accepted submit never triggers celebration
  assert.equal(
    buildAcceptedCelebration({ ...acceptedSubmit, verdict: 'WRONG_ANSWER' }, { mode: 'submit', problem, seenIds: seen }),
    null,
  );
  // Accepted full submit returns populated celebration payload
  const payload = buildAcceptedCelebration(acceptedSubmit, { mode: 'submit', problem, seenIds: seen });
  assert.ok(payload);
  assert.equal(payload.problemTitle, 'Method Overloading');
  assert.equal(payload.passedCount, 4);
  assert.equal(payload.totalCount, 4);
  assert.equal(payload.xpAwarded, 10);
  // Deduplicates repeated submissionId
  seen.add(payload.dedupeKey);
  assert.equal(buildAcceptedCelebration(acceptedSubmit, { mode: 'submit', problem, seenIds: seen }), null);
});
