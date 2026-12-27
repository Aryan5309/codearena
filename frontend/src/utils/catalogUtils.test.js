import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCategoryFilters,
  computeSubjectTotals,
  extractCatalogErrorMessage,
  filterSubjects,
  getProblemWorkspacePath,
  getSubjectSupportMeta,
  normalizeDifficultyFilter,
} from './catalogUtils.js';

const SAMPLE_SUBJECTS = [
  {
    id: 1,
    slug: 'dsa',
    name: 'Data Structures & Algorithms',
    category: 'Core CS',
    description: 'Arrays, trees, graphs, sorting.',
    displayOrder: 1,
  },
  {
    id: 2,
    slug: 'java',
    name: 'Java',
    category: 'Programming',
    description: 'Object-oriented design and collections.',
    displayOrder: 2,
  },
  {
    id: 8,
    slug: 'javascript',
    name: 'JavaScript',
    category: 'Web',
    description: 'Async logic and ES6+ transformations.',
    displayOrder: 8,
  },
];

test('buildCategoryFilters derives unique categories with All Subjects first', () => {
  assert.deepEqual(buildCategoryFilters(SAMPLE_SUBJECTS), [
    'All Subjects',
    'Core CS',
    'Programming',
    'Web',
  ]);
  assert.deepEqual(buildCategoryFilters([]), ['All Subjects']);
});

test('filterSubjects filters by category and search query across real subject fields', () => {
  assert.equal(filterSubjects(SAMPLE_SUBJECTS, '', 'All Subjects').length, 3);
  assert.deepEqual(
    filterSubjects(SAMPLE_SUBJECTS, '', 'Programming').map((s) => s.slug),
    ['java'],
  );
  assert.deepEqual(
    filterSubjects(SAMPLE_SUBJECTS, 'collections', 'All Subjects').map((s) => s.slug),
    ['java'],
  );
  assert.equal(filterSubjects(SAMPLE_SUBJECTS, 'rust', 'All Subjects').length, 0);
});

test('normalizeDifficultyFilter accepts EASY, MEDIUM, HARD case-insensitively and defaults to ALL', () => {
  assert.equal(normalizeDifficultyFilter('easy'), 'EASY');
  assert.equal(normalizeDifficultyFilter(' Medium '), 'MEDIUM');
  assert.equal(normalizeDifficultyFilter('HARD'), 'HARD');
  assert.equal(normalizeDifficultyFilter(''), 'ALL');
  assert.equal(normalizeDifficultyFilter('EXPERT'), 'ALL');
});

test('extractCatalogErrorMessage handles 404, 400, network offline, and generic errors cleanly', () => {
  assert.equal(
    extractCatalogErrorMessage(
      { response: { status: 404, data: { message: 'Subject not found: unknown' } } },
      'Fallback',
    ),
    'Subject not found: unknown',
  );
  assert.equal(
    extractCatalogErrorMessage({ response: { status: 400, data: {} } }, 'Fallback'),
    'Please check your filter selection and try again.',
  );
  assert.match(
    extractCatalogErrorMessage({}, 'Fallback'),
    /Could not connect to CodeArena/,
  );
});

test('getProblemWorkspacePath uses actual problem slug instead of numeric mock IDs', () => {
  assert.equal(getProblemWorkspacePath('two-sum'), '/workspace/two-sum');
  assert.equal(getProblemWorkspacePath('hello-java'), '/workspace/hello-java');
});

test('getSubjectSupportMeta distinguishes active tracks from console and specialized Coming Soon tracks', () => {
  const ready = getSubjectSupportMeta({ slug: 'dsa', publishedProblemCount: 5 });
  assert.equal(ready.isReady, true);
  assert.equal(ready.problemCount, 5);
  assert.equal(ready.statusLabel, 'Ready to Practice');

  const html = getSubjectSupportMeta({ slug: 'html', publishedProblemCount: 0 });
  assert.equal(html.isReady, false);
  assert.equal(html.statusLabel, 'Coming Soon');
  assert.equal(html.trackKind, 'specialized');

  const python = getSubjectSupportMeta({ slug: 'python', publishedProblemCount: 0 });
  assert.equal(python.isReady, false);
  assert.equal(python.trackKind, 'console');
});

test('computeSubjectTotals summarizes real subject and published problem counts accurately', () => {
  const totals = computeSubjectTotals([
    { slug: 'dsa', publishedProblemCount: 5 },
    { slug: 'java', publishedProblemCount: 5 },
    { slug: 'python', publishedProblemCount: 0 },
    { slug: 'html', publishedProblemCount: 0 },
  ]);

  assert.deepEqual(totals, {
    totalSubjects: 4,
    readySubjectsCount: 2,
    comingSoonSubjectsCount: 2,
    totalProblems: 10,
  });
});
