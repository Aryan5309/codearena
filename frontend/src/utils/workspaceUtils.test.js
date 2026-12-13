import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WORKSPACE_LANGUAGES,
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

test('classifyWorkspaceApiError distinguishes 503, 401, 404, 400, and network failures', () => {
  const err503 = classifyWorkspaceApiError(
    {
      response: {
        status: 503,
        data: { message: 'Code execution is currently unavailable in mock mode.' },
      },
    },
    'Fallback',
  );
  assert.equal(err503.kind, 'service_unavailable');
  assert.equal(err503.status, 503);

  const err401 = classifyWorkspaceApiError({ response: { status: 401, data: {} } }, 'Fallback');
  assert.equal(err401.kind, 'unauthorized');

  const err404 = classifyWorkspaceApiError(
    { response: { status: 404, data: { message: 'Problem not found: unknown' } } },
    'Fallback',
  );
  assert.equal(err404.kind, 'not_found');

  const err400 = classifyWorkspaceApiError(
    { response: { status: 400, data: { message: 'Source code exceeds maximum allowed size' } } },
    'Fallback',
  );
  assert.equal(err400.kind, 'validation_error');

  const errNet = classifyWorkspaceApiError({}, 'Fallback');
  assert.equal(errNet.kind, 'network_error');
  assert.equal(errNet.status, null);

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
