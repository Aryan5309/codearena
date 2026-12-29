import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PREP_TRACK_OPTIONS,
  buildCategoryFilters,
  computePrepProgress,
  computeSubjectTotals,
  extractCatalogErrorMessage,
  filterProblemsList,
  filterSubjects,
  getCleanTopicBadge,
  getProblemWorkspacePath,
  getSubjectSupportMeta,
  normalizeDifficultyFilter,
  sortProblemsByDifficulty,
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

test('filterProblemsList filters by title, pattern, BEU code, and solved status', () => {
  const sample = [
    { slug: 'c-armstrong-range-finder', title: 'Armstrong Numbers', beuSubjectCode: '100203', difficulty: 'EASY', prepCategories: ['BEU'], interviewPatterns: [] },
    { slug: 'dsa-kmp-pattern-search', title: 'KMP Search', difficulty: 'HARD', prepCategories: ['GATE', 'INTERVIEW'], interviewPatterns: ['Strings'] },
  ];
  const solved = new Set(['c-armstrong-range-finder']);

  assert.equal(filterProblemsList(sample, { searchQuery: '100203' }).length, 1);
  assert.equal(filterProblemsList(sample, { searchQuery: 'strings' }).length, 1);
  assert.deepEqual(
    filterProblemsList(sample, { statusFilter: 'SOLVED', solvedSlugs: solved }).map((p) => p.slug),
    ['c-armstrong-range-finder'],
  );
  assert.deepEqual(
    filterProblemsList(sample, { statusFilter: 'UNSOLVED', solvedSlugs: solved }).map((p) => p.slug),
    ['dsa-kmp-pattern-search'],
  );

  const progress = computePrepProgress(sample, solved);
  assert.equal(progress.total, 2);
  assert.equal(progress.solved, 1);
  assert.equal(progress.percent, 50);
  assert.equal(progress.byDifficulty.EASY, 1);
  assert.equal(progress.byDifficulty.HARD, 1);
  assert.equal(progress.byTrack.BEU, 1);
  assert.equal(progress.byTrack.GATE, 1);
});

test('problems sort stably by difficulty and hide syllabus Unit labels and BEU track option', () => {
  assert.equal(PREP_TRACK_OPTIONS.some((o) => o.id === 'BEU'), false);

  const sorted = sortProblemsByDifficulty([
    { slug: 'h1', difficulty: 'HARD' },
    { slug: 'e1', difficulty: 'EASY' },
    { slug: 'm1', difficulty: 'MEDIUM' },
    { slug: 'e2', difficulty: 'EASY' },
    { slug: 'h2', difficulty: 'HARD' },
  ]);
  assert.deepEqual(
    sorted.map((p) => p.slug),
    ['e1', 'e2', 'm1', 'h1', 'h2'],
  );

  assert.equal(
    getCleanTopicBadge({
      topicLabel: 'Unit 1 - OOP Concepts and Java Programming',
      topicName: 'Control Flow',
      subjectName: 'Java',
    }),
    'Control Flow',
  );
  assert.equal(
    getCleanTopicBadge({
      topicLabel: 'Unit 3 - Inheritance, Interfaces and Packages',
      subjectName: 'Java',
    }),
    'Java',
  );
  assert.equal(
    getCleanTopicBadge({
      topicLabel: 'Dynamic Programming',
      subjectName: 'DSA',
    }),
    'Dynamic Programming',
  );
});
