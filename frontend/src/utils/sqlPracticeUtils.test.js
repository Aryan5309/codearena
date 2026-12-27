import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SQL_UNAVAILABLE_MESSAGE,
  buildXpCategoryBreakdown,
  classifySqlApiError,
  filterSqlChallengesClientSide,
  formatSqlCell,
  getDifficultyBadgeClass,
  getSqlVerdictMeta,
  parseExpectedResultTable,
  parseSchemaSummary,
} from './sqlPracticeUtils.js';

test('parseSchemaSummary parses valid table definitions and handles missing or invalid JSON safely', () => {
  const tables = parseSchemaSummary(JSON.stringify({
    tables: [
      {
        name: 'employees',
        columns: [
          { name: 'id', type: 'INT', primaryKey: true, nullable: false },
          { name: 'dept_id', type: 'INT', foreignKey: true },
          'name',
        ],
        sampleRows: [[1, 10, 'Alice']],
      },
    ],
  }));

  assert.equal(tables.length, 1);
  assert.equal(tables[0].name, 'employees');
  assert.equal(tables[0].columns[0].primaryKey, true);
  assert.equal(tables[0].columns[1].foreignKey, true);
  assert.equal(tables[0].columns[2].name, 'name');
  assert.deepEqual(tables[0].sampleRows, [[1, 10, 'Alice']]);

  assert.deepEqual(parseSchemaSummary(null), []);
  assert.deepEqual(parseSchemaSummary('{invalid'), []);
});

test('parseExpectedResultTable and formatSqlCell preserve NULL, empty string, booleans, and numbers', () => {
  const table = parseExpectedResultTable(JSON.stringify({
    columns: ['id', 'label', 'flag'],
    rows: [[1, null, true], [2, '', false], [3, 'NULL', true]],
  }));
  assert.deepEqual(table.columns, ['id', 'label', 'flag']);
  assert.equal(table.rows.length, 3);

  assert.deepEqual(formatSqlCell(null), { text: 'NULL', isNull: true, isEmptyString: false });
  assert.deepEqual(formatSqlCell(''), { text: '(empty)', isNull: false, isEmptyString: true });
  assert.deepEqual(formatSqlCell('NULL'), { text: 'NULL', isNull: false, isEmptyString: false });
  assert.deepEqual(formatSqlCell(true), { text: 'TRUE', isNull: false, isEmptyString: false });
  assert.deepEqual(formatSqlCell(42.5), { text: '42.5', isNull: false, isEmptyString: false });

  assert.equal(parseExpectedResultTable('{"columns":[]}'), null);
  assert.equal(parseExpectedResultTable('not-json'), null);
});

test('filterSqlChallengesClientSide filters by completion status and title/topic search', () => {
  const items = [
    { slug: 'select-emp', title: 'Select Employees', topicName: 'SQL Fundamentals', solved: true },
    { slug: 'join-dept', title: 'Join Departments', topicName: 'Joins', solved: false },
  ];

  assert.equal(filterSqlChallengesClientSide(items, { status: 'SOLVED' }).length, 1);
  assert.equal(filterSqlChallengesClientSide(items, { status: 'UNSOLVED' })[0].slug, 'join-dept');
  assert.equal(filterSqlChallengesClientSide(items, { search: 'department' })[0].slug, 'join-dept');
  assert.equal(filterSqlChallengesClientSide(items, { search: 'fundamentals' })[0].slug, 'select-emp');
  assert.equal(filterSqlChallengesClientSide(items, { search: 'nonexistent' }).length, 0);
});

test('classifySqlApiError maps HTTP 503, 429, 401, 403, 404, and offline accurately without leaking secrets', () => {
  const unavail = classifySqlApiError({ response: { status: 503, data: { message: 'internal detail' } } });
  assert.equal(unavail.unavailable, true);
  assert.equal(unavail.message, SQL_UNAVAILABLE_MESSAGE);

  const limited = classifySqlApiError({
    response: { status: 429, headers: { 'retry-after': '12' }, data: { message: 'Too many SQL run requests.' } },
  });
  assert.equal(limited.status, 429);
  assert.match(limited.message, /12s/);

  assert.equal(classifySqlApiError({ response: { status: 401 } }).status, 401);
  assert.equal(classifySqlApiError({ response: { status: 403 } }).status, 403);
  assert.equal(classifySqlApiError({ response: { status: 404 } }).status, 404);
  assert.equal(classifySqlApiError({}).status, null);
});

test('getSqlVerdictMeta and getDifficultyBadgeClass handle known and fallback values', () => {
  assert.equal(getSqlVerdictMeta('ACCEPTED').label, 'Accepted');
  assert.equal(getSqlVerdictMeta('WRONG_ANSWER').label, 'Wrong Answer');
  assert.equal(getSqlVerdictMeta('TIME_LIMIT_EXCEEDED').label, 'Time Limit');
  assert.equal(getSqlVerdictMeta('UNKNOWN').label, 'Error');
  assert.match(getDifficultyBadgeClass('EASY'), /emerald/);
  assert.match(getDifficultyBadgeClass('MEDIUM'), /amber/);
  assert.match(getDifficultyBadgeClass('HARD'), /rose/);
});

test('buildXpCategoryBreakdown keeps Coding, MCQ, and SQL XP strictly separate without inventing stats', () => {
  assert.deepEqual(
    buildXpCategoryBreakdown({ codingXp: 50, mcqXp: 20, sqlXp: 35, totalXp: 105 }),
    { codingXp: 50, mcqXp: 20, sqlXp: 35, totalXp: 105, categorySum: 105 },
  );

  // Handles empty/new student stats safely
  assert.deepEqual(buildXpCategoryBreakdown(null), {
    codingXp: 0,
    mcqXp: 0,
    sqlXp: 0,
    totalXp: 0,
    categorySum: 0,
  });

  // Never invents negative XP
  assert.deepEqual(
    buildXpCategoryBreakdown({ codingXp: -5, mcqXp: 10, sqlXp: null, totalXp: 10 }),
    { codingXp: 0, mcqXp: 10, sqlXp: 0, totalXp: 10, categorySum: 10 },
  );
});
