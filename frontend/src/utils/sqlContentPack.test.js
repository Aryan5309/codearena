import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseExpectedResultTable,
  parseSchemaSummary,
} from './sqlPracticeUtils.js';
import { validateExpectedResultJsonClient } from './adminSqlUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packPath = path.resolve(
  __dirname,
  '../../../backend/src/main/resources/content/sql/dbms-sql-challenges-stage19-4.json',
);

test('Stage 19.4 DBMS SQL content pack matches student and admin frontend parsers', () => {
  const raw = fs.readFileSync(packPath, 'utf-8');
  const pack = JSON.parse(raw);

  assert.equal(pack.subjectSlug, 'dbms');
  assert.equal(pack.challenges.length, 30);

  const slugs = new Set();
  let easy = 0;
  let medium = 0;
  let hard = 0;
  let dmlCount = 0;

  for (const challenge of pack.challenges) {
    assert.ok(!slugs.has(challenge.slug), `Duplicate slug: ${challenge.slug}`);
    slugs.add(challenge.slug);
    assert.match(challenge.slug, /^[a-z0-9-]+$/);

    if (challenge.difficulty === 'EASY') easy += 1;
    else if (challenge.difficulty === 'MEDIUM') medium += 1;
    else if (challenge.difficulty === 'HARD') hard += 1;

    if (challenge.challengeMode === 'DML') {
      dmlCount += 1;
      assert.equal(challenge.published, false);
    }

    const tables = parseSchemaSummary(challenge.schemaSummaryJson);
    assert.ok(tables.length >= 1, `${challenge.slug} must include parsed schema tables`);
    for (const table of tables) {
      assert.ok(table.columns.length >= 1, `${challenge.slug}.${table.name} must have columns`);
      assert.ok(table.sampleRows.length >= 1, `${challenge.slug}.${table.name} must have sample rows`);
    }

    assert.ok(challenge.starterQuery.trim().length > 0, `${challenge.slug} missing starterQuery`);
    assert.ok(challenge.statement.trim().length > 0, `${challenge.slug} missing statement`);
    assert.ok(challenge.testCases.length === 2, `${challenge.slug} must have 2 test cases`);

    for (const tc of challenge.testCases) {
      const err = validateExpectedResultJsonClient(tc.expectedResultJson);
      assert.equal(err, null, `${challenge.slug} [${tc.name}] invalid JSON: ${err}`);
      const parsed = parseExpectedResultTable(tc.expectedResultJson);
      assert.ok(parsed && parsed.columns.length >= 1, `${challenge.slug} [${tc.name}] table parse failed`);
    }
  }

  assert.equal(easy, 7);
  assert.equal(medium, 12);
  assert.equal(hard, 11);
  assert.equal(dmlCount, 3);
});
