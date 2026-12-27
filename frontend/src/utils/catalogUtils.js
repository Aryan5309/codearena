export const DIFFICULTY_OPTIONS = ['ALL', 'EASY', 'MEDIUM', 'HARD'];

/**
 * Extracts unique subject categories in stable order with "All Subjects" first.
 */
export function buildCategoryFilters(subjects = []) {
  const seen = new Set();
  const categories = ['All Subjects'];

  for (const subject of subjects) {
    const category = subject?.category?.trim();
    if (category && !seen.has(category)) {
      seen.add(category);
      categories.push(category);
    }
  }

  return categories;
}

/**
 * Filters subjects by search query (name, description, category, slug) and selected category.
 */
export function filterSubjects(subjects = [], searchQuery = '', activeCategory = 'All Subjects') {
  const query = searchQuery.trim().toLowerCase();

  return subjects.filter((subject) => {
    const matchesCategory =
      activeCategory === 'All Subjects' || subject.category === activeCategory;
    if (!matchesCategory) {
      return false;
    }

    if (!query) {
      return true;
    }

    const haystack = [
      subject.name,
      subject.description,
      subject.category,
      subject.slug,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });
}

/**
 * Normalizes a difficulty filter to a backend-compatible enum value or empty string for ALL.
 */
export function normalizeDifficultyFilter(rawDifficulty) {
  if (!rawDifficulty) {
    return 'ALL';
  }
  const upper = String(rawDifficulty).trim().toUpperCase();
  return DIFFICULTY_OPTIONS.includes(upper) ? upper : 'ALL';
}

/**
 * Formats an Axios API error cleanly without leaking internals.
 */
export function extractCatalogErrorMessage(error, fallbackMessage) {
  const status = error?.response?.status;
  const serverMessage = error?.response?.data?.message;

  if (status === 404) {
    return serverMessage || 'The requested subject could not be found.';
  }
  if (status === 400) {
    return serverMessage || 'Please check your filter selection and try again.';
  }
  if (!error?.response) {
    return 'Could not connect to CodeArena right now. Please check your internet connection and try again.';
  }
  return serverMessage || fallbackMessage;
}

/**
 * Builds the workspace route path using the canonical problem slug.
 */
export function getProblemWorkspacePath(problemSlug) {
  return `/workspace/${encodeURIComponent(problemSlug)}`;
}

const SPECIALIZED_EVALUATOR_SLUGS = new Set([
  'html',
  'css',
  'dbms',
  'os',
  'computer-networks',
]);

/**
 * Classifies whether a subject currently has live published challenges or is Coming Soon.
 */
export function getSubjectSupportMeta(subject) {
  const count =
    typeof subject?.publishedProblemCount === 'number'
      ? Math.max(0, subject.publishedProblemCount)
      : 0;
  const slug = String(subject?.slug || '').toLowerCase();
  const isMarkedComingSoon = Boolean(subject?.comingSoon);

  if (count > 0 && !isMarkedComingSoon) {
    return {
      isReady: true,
      problemCount: count,
      statusLabel: 'Ready to Practice',
      trackKind: 'console',
      note: '',
    };
  }

  if (SPECIALIZED_EVALUATOR_SLUGS.has(slug)) {
    return {
      isReady: false,
      problemCount: 0,
      statusLabel: 'Coming Soon',
      trackKind: 'specialized',
      note: 'Interactive practice challenges for this subject are currently in development.',
    };
  }

  return {
    isReady: false,
    problemCount: 0,
    statusLabel: 'Coming Soon',
    trackKind: 'console',
    note: 'Curated challenges and verified hidden test cases are being prepared.',
  };
}

/**
 * Computes real aggregate subject and published-problem totals from backend subject rows.
 */
export function computeSubjectTotals(subjects = []) {
  let totalProblems = 0;
  let readySubjectsCount = 0;

  for (const subject of subjects) {
    const count =
      typeof subject?.publishedProblemCount === 'number'
        ? Math.max(0, subject.publishedProblemCount)
        : 0;
    totalProblems += count;
    if (count > 0) {
      readySubjectsCount += 1;
    }
  }

  return {
    totalSubjects: subjects.length,
    readySubjectsCount,
    comingSoonSubjectsCount: Math.max(0, subjects.length - readySubjectsCount),
    totalProblems,
  };
}
