import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADMIN_SQL_MAX_EXECUTION_MS,
  ADMIN_SQL_MAX_ROWS,
  ADMIN_SQL_UNAVAILABLE_MESSAGE,
  extractAdminSqlError,
  filterAdminSqlChallengesByTitle,
  validateAdminSqlChallengeForm,
  validateAdminSqlTestCaseForm,
  validateExpectedResultJsonClient,
} from './adminSqlUtils.js';

test('validateExpectedResultJsonClient enforces schema, scalar types, duplicate keys/columns, and size', () => {
  assert.equal(
    validateExpectedResultJsonClient('{"columns":["id","name","active"],"rows":[[1,"Alice",true],[2,null,false]]}'),
    null,
  );
  assert.match(validateExpectedResultJsonClient(''), /required/i);
  assert.match(validateExpectedResultJsonClient('{bad'), /valid JSON/i);
  assert.match(validateExpectedResultJsonClient('{"columns":["a"],"rows":[],"extra":1}'), /Unexpected field/i);
  assert.match(validateExpectedResultJsonClient('{"columns":["a"],"columns":["b"],"rows":[]}'), /Duplicate JSON key/i);
  assert.match(validateExpectedResultJsonClient('{"columns":["id","ID"],"rows":[[1,2]]}'), /Duplicate column/i);
  assert.match(validateExpectedResultJsonClient('{"columns":["a","b"],"rows":[[1]]}'), /length 2/i);
  assert.match(validateExpectedResultJsonClient('{"columns":["a"],"rows":[[{"nested":1}]]}'), /scalar/i);
  assert.match(validateExpectedResultJsonClient('{"columns":["a"],"rows":[[[1]]]}'), /scalar/i);
});

test('validateAdminSqlChallengeForm enforces approved limits and required fields', () => {
  const valid = {
    subjectId: 6,
    slug: 'select-employees',
    title: 'Select Employees',
    difficulty: 'EASY',
    challengeMode: 'QUERY',
    statement: 'Return all rows.',
    schemaSql: 'CREATE TABLE employees (id INT);',
    schemaSummaryJson: '{"tables":[]}',
    maxExecutionMs: ADMIN_SQL_MAX_EXECUTION_MS,
    maxRows: ADMIN_SQL_MAX_ROWS,
    xpReward: 15,
    displayOrder: 0,
  };
  assert.deepEqual(validateAdminSqlChallengeForm(valid), {});

  const invalid = validateAdminSqlChallengeForm({
    ...valid,
    slug: 'BAD SLUG!',
    maxExecutionMs: ADMIN_SQL_MAX_EXECUTION_MS + 1,
    maxRows: ADMIN_SQL_MAX_ROWS + 1,
    schemaSummaryJson: '{bad',
  });
  assert.ok(invalid.slug);
  assert.ok(invalid.maxExecutionMs);
  assert.ok(invalid.maxRows);
  assert.ok(invalid.schemaSummaryJson);
});

test('validateAdminSqlTestCaseForm requires verificationQuery for DML and valid expectedResultJson', () => {
  const base = {
    seedSql: 'INSERT INTO t VALUES (1);',
    expectedResultJson: '{"columns":["id"],"rows":[[1]]}',
    verificationQuery: '',
    orderIndex: 0,
  };
  assert.deepEqual(validateAdminSqlTestCaseForm(base, 'QUERY'), {});
  assert.ok(validateAdminSqlTestCaseForm(base, 'DML').verificationQuery);
});

test('extractAdminSqlError returns exact 503 unavailable message and handles 403', () => {
  const unavail = extractAdminSqlError({ response: { status: 503 } });
  assert.equal(unavail.unavailable, true);
  assert.equal(unavail.message, ADMIN_SQL_UNAVAILABLE_MESSAGE);

  const forbidden = extractAdminSqlError({ response: { status: 403 } });
  assert.equal(forbidden.status, 403);
  assert.match(forbidden.message, /Administrator/i);
});

test('filterAdminSqlChallengesByTitle filters client-side on current page', () => {
  const list = [
    { id: 1, title: 'Select Employees', slug: 'select-employees' },
    { id: 2, title: 'Join Orders', slug: 'join-orders' },
  ];
  assert.equal(filterAdminSqlChallengesByTitle(list, 'order').length, 1);
  assert.equal(filterAdminSqlChallengesByTitle(list, '').length, 2);
});
