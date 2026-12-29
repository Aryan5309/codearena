export const PREP_TRACK_OPTIONS = [
  { id: 'ALL', label: 'All' },
  { id: 'GATE', label: 'GATE CSE' },
  { id: 'INTERVIEW', label: 'Interview' },
  { id: 'FUNDAMENTALS', label: 'Fundamentals' },
];

const DIFFICULTY_RANK = { EASY: 0, MEDIUM: 1, HARD: 2 };

/**
 * Stably sorts problems by difficulty level (EASY -> MEDIUM -> HARD), preserving
 * backend display order within each difficulty tier.
 */
export function sortProblemsByDifficulty(problems = []) {
  return [...problems].sort((a, b) => {
    const ra = Object.prototype.hasOwnProperty.call(DIFFICULTY_RANK, a?.difficulty)
      ? DIFFICULTY_RANK[a.difficulty]
      : 3;
    const rb = Object.prototype.hasOwnProperty.call(DIFFICULTY_RANK, b?.difficulty)
      ? DIFFICULTY_RANK[b.difficulty]
      : 3;
    return ra - rb;
  });
}

/**
 * Returns a clean topic badge without syllabus unit/semester prefixes (e.g. "Unit 1 - ...").
 */
export function getCleanTopicBadge(problem) {
  const label = String(problem?.topicLabel || '').trim();
  const isUnitLabel = /^unit\s+\d+\b/i.test(label);
  if (label && !isUnitLabel) {
    return label;
  }
  return problem?.topicName || problem?.subjectName || '';
}

export const STATUS_FILTER_OPTIONS = [
  { id: 'ALL', label: 'All' },
  { id: 'UNSOLVED', label: 'Unsolved' },
  { id: 'SOLVED', label: 'Solved' },
];

export const INTERVIEW_PATTERN_OPTIONS = [
  'Arrays',
  'Strings',
  'Hashing',
  'Two Pointers',
  'Sliding Window',
  'Binary Search',
  'Recursion & Backtracking',
  'Linked Lists',
  'Stacks & Queues',
  'Trees & BST',
  'Heaps',
  'Graphs',
  'Greedy',
  'Dynamic Programming',
  'Tries',
  'Bit Manipulation',
  'Divide & Conquer',
  'Frontend & Accessibility',
];

/**
 * Filters a problem list client-side by search query (title, slug, topic, subtopic, pattern)
 * and optional solved status.
 */
export function filterProblemsList(
  problems = [],
  { searchQuery = '', statusFilter = 'ALL', solvedSlugs = new Set() } = {},
) {
  const q = String(searchQuery || '').trim().toLowerCase();
  const status = String(statusFilter || 'ALL').toUpperCase();

  return problems.filter((p) => {
    if (status === 'SOLVED' && !solvedSlugs.has(p.slug)) {
      return false;
    }
    if (status === 'UNSOLVED' && solvedSlugs.has(p.slug)) {
      return false;
    }
    if (!q) {
      return true;
    }
    const haystack = [
      p.title,
      p.slug,
      p.topicName,
      p.topicLabel,
      p.subtopic,
      p.provenanceLabel,
      p.beuSubjectCode,
      p.gateTopic,
      ...(Array.isArray(p.interviewPatterns) ? p.interviewPatterns : []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Computes difficulty and preparation-track progress counts over a list of problems.
 */
export function computePrepProgress(problems = [], solvedSlugs = new Set()) {
  const byDifficulty = { EASY: 0, MEDIUM: 0, HARD: 0 };
  const byTrack = { BEU: 0, GATE: 0, INTERVIEW: 0, FUNDAMENTALS: 0 };
  let solved = 0;

  for (const p of problems) {
    if (solvedSlugs.has(p.slug)) solved += 1;
    if (p.difficulty && Object.prototype.hasOwnProperty.call(byDifficulty, p.difficulty)) {
      byDifficulty[p.difficulty] += 1;
    }
    for (const cat of Array.isArray(p.prepCategories) ? p.prepCategories : []) {
      if (Object.prototype.hasOwnProperty.call(byTrack, cat)) {
        byTrack[cat] += 1;
      }
    }
  }

  return {
    total: problems.length,
    solved,
    percent: problems.length > 0 ? Math.round((solved / problems.length) * 100) : 0,
    byDifficulty,
    byTrack,
  };
}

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
