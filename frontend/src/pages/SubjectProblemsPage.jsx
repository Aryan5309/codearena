import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  Database,
  Layers,
  ListChecks,
  RefreshCw,
  Search,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { fetchSubjectProblems, fetchSubjects } from '../services/catalogService';
import { fetchSubjectTopics } from '../services/learningService';
import { fetchAllMySolvedProblemSlugs } from '../services/profileService';
import {
  DIFFICULTY_OPTIONS,
  INTERVIEW_PATTERN_OPTIONS,
  PREP_TRACK_OPTIONS,
  STATUS_FILTER_OPTIONS,
  computePrepProgress,
  filterProblemsList,
  getProblemWorkspacePath,
  getSubjectSupportMeta,
  normalizeDifficultyFilter,
} from '../utils/catalogUtils';

const EMPTY_SOLVED_SET = new Set();

function getDifficultyBadgeStyle(difficulty) {
  switch (difficulty) {
    case 'EASY':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'MEDIUM':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case 'HARD':
      return 'border-rose-200 bg-rose-50 text-rose-800';
    default:
      return 'border-[#E6E0D6] bg-[#FAF7F2] text-[#18181B]';
  }
}

export default function SubjectProblemsPage() {
  const { slug = '' } = useParams();
  const { user, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const difficultyFilter = normalizeDifficultyFilter(searchParams.get('difficulty'));
  const topicFilter = searchParams.get('topicSlug') || '';
  const prepFilter = (searchParams.get('prep') || 'ALL').toUpperCase();
  const patternFilter = searchParams.get('pattern') || '';
  const semesterFilter = searchParams.get('semester') || '';
  const unitFilter = searchParams.get('unit') || '';
  const statusFilter = (searchParams.get('status') || 'ALL').toUpperCase();
  const requestKey = `${slug}:${difficultyFilter}:${topicFilter}:${prepFilter}:${patternFilter}:${semesterFilter}:${unitFilter}`;

  const [allSubjects, setAllSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [problems, setProblems] = useState([]);
  const [knownPatternsBySlug, setKnownPatternsBySlug] = useState({});
  const [solvedSlugs, setSolvedSlugs] = useState(() => new Set());
  const [solvedFetchStatus, setSolvedFetchStatus] = useState('idle'); // 'idle' | 'loaded' | 'error'
  const [solvedError, setSolvedError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [fetchedKey, setFetchedKey] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorStatus, setErrorStatus] = useState(null);

  useEffect(() => {
    let active = true;

    fetchSubjects()
      .then((list) => {
        if (!active) return;
        setAllSubjects(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        // Problem endpoint error handling manages connectivity/404 display cleanly.
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }
    let active = true;

    fetchAllMySolvedProblemSlugs()
      .then((collected) => {
        if (!active) return;
        setSolvedSlugs(collected);
        setSolvedError('');
        setSolvedFetchStatus('loaded');
      })
      .catch(() => {
        if (!active) return;
        setSolvedSlugs(new Set());
        setSolvedError('Solved status badges could not be loaded right now.');
        setSolvedFetchStatus('error');
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const solvedLoading = isAuthenticated && solvedFetchStatus === 'idle';
  const effectiveSolvedError = isAuthenticated ? solvedError : '';

  useEffect(() => {
    if (!slug || !isAuthenticated) {
      return undefined;
    }
    let active = true;
    fetchSubjectTopics(slug)
      .then((list) => {
        if (!active) return;
        setTopics(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setTopics([]);
      });
    return () => {
      active = false;
    };
  }, [slug, isAuthenticated]);

  useEffect(() => {
    if (!slug) return;
    let active = true;

    fetchSubjectProblems(slug, difficultyFilter, topicFilter, prepFilter, {
      pattern: patternFilter,
      semester: semesterFilter,
      unit: unitFilter,
    })
      .then((data) => {
        if (!active) return;
        setProblems(data);
        if (!patternFilter && Array.isArray(data) && data.length > 0) {
          const discovered = new Set();
          for (const p of data) {
            for (const pat of Array.isArray(p.interviewPatterns) ? p.interviewPatterns : []) {
              if (pat) discovered.add(pat);
            }
          }
          if (discovered.size > 0) {
            const ordered = INTERVIEW_PATTERN_OPTIONS.filter((pat) => discovered.has(pat));
            setKnownPatternsBySlug((prev) => ({
              ...prev,
              [slug]: [...new Set([...(prev[slug] || []), ...ordered])],
            }));
          }
        }
        setErrorMessage('');
        setErrorStatus(null);
        setFetchedKey(requestKey);
      })
      .catch((error) => {
        if (!active) return;
        setProblems([]);
        setErrorStatus(error.status ?? null);
        setErrorMessage(error.message || 'Unable to load problems for this subject.');
        setFetchedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [slug, difficultyFilter, topicFilter, prepFilter, patternFilter, semesterFilter, unitFilter, requestKey]);

  const handleRetry = async () => {
    if (!slug) return;
    setRetrying(true);
    setErrorMessage('');
    setErrorStatus(null);

    try {
      const data = await fetchSubjectProblems(slug, difficultyFilter, topicFilter, prepFilter, {
        pattern: patternFilter,
        semester: semesterFilter,
        unit: unitFilter,
      });
      setProblems(data);
      setFetchedKey(requestKey);
    } catch (error) {
      setProblems([]);
      setErrorStatus(error.status ?? null);
      setErrorMessage(error.message || 'Unable to load problems for this subject.');
      setFetchedKey(requestKey);
    } finally {
      setRetrying(false);
    }
  };

  const updateFilterParams = (overrides = {}) => {
    const merged = {
      difficulty: difficultyFilter,
      topicSlug: topicFilter,
      prep: prepFilter,
      pattern: patternFilter,
      semester: semesterFilter,
      unit: unitFilter,
      status: statusFilter,
      ...overrides,
    };
    const next = {};
    if (merged.difficulty && merged.difficulty !== 'ALL') next.difficulty = merged.difficulty;
    if (merged.topicSlug) next.topicSlug = merged.topicSlug;
    if (merged.prep && merged.prep !== 'ALL') next.prep = merged.prep;
    if (merged.pattern) next.pattern = merged.pattern;
    if (merged.semester) next.semester = merged.semester;
    if (merged.unit) next.unit = merged.unit;
    if (merged.status && merged.status !== 'ALL') next.status = merged.status;
    setSearchParams(next, { replace: true });
  };

  const handleDifficultyChange = (nextDifficulty) => updateFilterParams({ difficulty: nextDifficulty });
  const handleTopicFilterChange = (nextTopic) => updateFilterParams({ topicSlug: nextTopic });
  const handlePrepFilterChange = (nextPrep) =>
    updateFilterParams({
      prep: nextPrep,
      semester: nextPrep === 'BEU' ? semesterFilter : '',
      unit: nextPrep === 'BEU' || slug === 'java' ? unitFilter : '',
      pattern: nextPrep === 'INTERVIEW' || nextPrep === 'ALL' ? patternFilter : '',
    });
  const handlePatternFilterChange = (nextPattern) => updateFilterParams({ pattern: nextPattern });
  const handleSemesterFilterChange = (nextSem) => updateFilterParams({ semester: nextSem });
  const handleUnitFilterChange = (nextUnit) => updateFilterParams({ unit: nextUnit });
  const handleStatusFilterChange = (nextStatus) => updateFilterParams({ status: nextStatus });
  const handleResetFilters = () => {
    setSearchQuery('');
    setSearchParams({}, { replace: true });
  };

  const loading = retrying || fetchedKey !== requestKey;
  const activeSubjectMeta = allSubjects.find((item) => item.slug === slug) || null;
  const resolvedSubjectName =
    activeSubjectMeta?.name || problems[0]?.subjectName || slug;
  const subjectSupport = getSubjectSupportMeta(
    activeSubjectMeta || { slug, publishedProblemCount: problems.length },
  );

  const activeSolvedSlugs = isAuthenticated ? solvedSlugs : EMPTY_SOLVED_SET;
  const effectiveStatusFilter = isAuthenticated ? statusFilter : 'ALL';
  const visibleProblems = useMemo(
    () =>
      filterProblemsList(problems, {
        searchQuery,
        statusFilter: effectiveStatusFilter,
        solvedSlugs: activeSolvedSlugs,
      }),
    [problems, searchQuery, effectiveStatusFilter, activeSolvedSlugs],
  );
  const progress = useMemo(
    () => computePrepProgress(problems, activeSolvedSlugs),
    [problems, activeSolvedSlugs],
  );
  const solvedInViewCount = progress.solved;
  const hasActiveFilters =
    difficultyFilter !== 'ALL' ||
    Boolean(topicFilter) ||
    prepFilter !== 'ALL' ||
    Boolean(patternFilter) ||
    Boolean(semesterFilter) ||
    Boolean(unitFilter) ||
    statusFilter !== 'ALL' ||
    Boolean(searchQuery.trim());
  const availablePatterns = useMemo(() => {
    const cached = knownPatternsBySlug[slug];
    if (Array.isArray(cached) && cached.length > 0) {
      return INTERVIEW_PATTERN_OPTIONS.filter((pat) => cached.includes(pat));
    }
    const set = new Set();
    for (const p of problems) {
      for (const pat of Array.isArray(p.interviewPatterns) ? p.interviewPatterns : []) {
        if (pat) set.add(pat);
      }
    }
    return set.size > 0
      ? INTERVIEW_PATTERN_OPTIONS.filter((pat) => set.has(pat))
      : INTERVIEW_PATTERN_OPTIONS;
  }, [knownPatternsBySlug, slug, problems]);
  const totalXp = typeof user?.totalXp === 'number' ? user.totalXp : 0;

  return (
    <div className="space-y-6 pb-10">
      {/* Top Breadcrumb, Header & Inline Student XP / Solved Pill */}
      <div className="space-y-4 border-b border-[#E6E0D6] pb-6">
        <Link
          to="/home"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E6E0D6] bg-white px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Subject Catalogue</span>
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="eyebrow-label text-[#D95D24]">
              {activeSubjectMeta?.category || 'Track'} Track
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#18181B] sm:text-[36px]">
              {resolvedSubjectName}
            </h1>
            {activeSubjectMeta?.description && (
              <p className="mt-2 max-w-prose font-sans text-[15px] font-normal leading-[1.68] text-[#44403C] sm:text-base">
                {activeSubjectMeta.description}
              </p>
            )}
          </div>

          {/* Inline Student Summary Pill */}
          <div className="flex shrink-0 flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {isAuthenticated && user && (
              <Link
                to="/profile"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E6E0D6] bg-white px-3.5 py-1.5 font-mono text-xs font-medium tabular-nums text-[#18181B] transition-colors duration-200 hover:border-[#D95D24]"
              >
                <Zap className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
                <span>{totalXp} XP</span>
                <span className="text-[#E6E0D6]" aria-hidden="true">|</span>
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {solvedLoading
                    ? 'Loading...'
                    : effectiveSolvedError
                      ? 'Solved N/A'
                      : `${solvedInViewCount}/${problems.length} Solved`}
                </span>
              </Link>
            )}

            {!loading && !errorMessage && (
              <span className="inline-flex min-h-[40px] items-center rounded-lg border border-[#E6E0D6] bg-[#FDFBF7] px-3 py-1.5 font-mono text-xs font-medium tabular-nums text-[#57534E]">
                {visibleProblems.length} {visibleProblems.length === 1 ? 'problem' : 'problems'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Horizontal Scrollable Subject Selector Pill Bar (reserve height to avoid CLS) */}
      <nav aria-label="Switch subject track" className="relative min-h-[48px]">
        <LayoutGroup id="subject-track-pills">
          {allSubjects.length > 0 ? (
            <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 pr-6 sm:flex-wrap sm:overflow-visible sm:pr-0">
              {allSubjects.map((subject) => {
                const isCurrent = subject.slug === slug;
                return (
                  <Link
                    key={subject.slug}
                    to={`/subjects/${encodeURIComponent(subject.slug)}`}
                    className={[
                      'relative inline-flex min-h-[44px] shrink-0 items-center overflow-hidden rounded-lg border px-3.5 py-2 font-mono text-xs font-medium transition-colors duration-200',
                      isCurrent
                        ? 'border-[#18181B] bg-[#18181B] text-white'
                        : 'border-[#E6E0D6] bg-white text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]',
                    ].join(' ')}
                  >
                    {isCurrent && (
                      <motion.span
                        layoutId="subjectActivePill"
                        layoutDependency={slug}
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-md bg-[#18181B]"
                      />
                    )}
                    <span className="relative z-10">{subject.name}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="flex gap-2 overflow-hidden pb-1" aria-hidden="true">
              {[1, 2, 3, 4].map((pill) => (
                <div
                  key={pill}
                  className="h-[44px] w-24 shrink-0 animate-pulse rounded-lg border border-[#E6E0D6] bg-white"
                />
              ))}
            </div>
          )}
        </LayoutGroup>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 bottom-1 w-8 bg-gradient-to-l from-[#FAF7F2] to-transparent sm:hidden"
        />
      </nav>

      {/* Learning Modes & Topics Section (Stage 18.2) */}
      {(() => {
        const subjectTopics = isAuthenticated ? topics : [];
        const totalMcqs = subjectTopics.reduce((sum, t) => sum + (t.mcqQuestionCount || 0), 0);
        const isDbms = slug.toLowerCase() === 'dbms';
        return (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#E6E0D6] bg-white p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[#18181B]">
                    <Code2 className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
                    <h2 className="text-sm font-bold">Coding Practice</h2>
                  </div>
                  <p className="text-xs text-[#57534E]">
                    {loading
                      ? 'Loading challenges for this track...'
                      : problems.length > 0
                        ? `${problems.length} published problem${problems.length === 1 ? '' : 's'} available.`
                        : 'Challenges coming soon for this track.'}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold uppercase tracking-wide text-[#57534E]">
                  {loading ? 'Loading' : problems.length > 0 ? 'Active Below' : 'Coming Soon'}
                </span>
              </div>

              <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#E6E0D6] bg-white p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[#18181B]">
                    <ListChecks className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
                    <h2 className="text-sm font-bold">MCQ Practice</h2>
                  </div>
                  <p className="text-xs text-[#57534E]">
                    {isAuthenticated
                      ? totalMcqs > 0
                        ? `${totalMcqs} curated MCQs across ${subjectTopics.length} topics.`
                        : 'No published MCQs yet for this subject.'
                      : 'Sign in to view and practise topic-wise MCQs.'}
                  </p>
                </div>
                <Link
                  to={isAuthenticated ? `/subjects/${encodeURIComponent(slug)}/mcq` : '/auth'}
                  state={isAuthenticated ? undefined : { from: `/subjects/${slug}/mcq` }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#D95D24] hover:underline"
                >
                  <span>{isAuthenticated ? 'Open MCQ Practice' : 'Sign In for MCQs'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {isDbms && (
                <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-amber-900">
                      <Database className="h-4 w-4" aria-hidden="true" />
                      <h2 className="text-sm font-bold">SQL Practice</h2>
                    </div>
                    <p className="text-xs text-amber-800">
                      Browse DBMS SQL challenges & schemas. Live sandbox execution is coming soon.
                    </p>
                  </div>
                  <Link
                    to={isAuthenticated ? `/subjects/${encodeURIComponent(slug)}/sql-practice` : '/auth'}
                    state={isAuthenticated ? undefined : { from: `/subjects/${slug}/sql-practice` }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-amber-900 hover:underline"
                  >
                    <span>{isAuthenticated ? 'Open SQL Practice' : 'Sign In for SQL Practice'}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>

            {isAuthenticated && subjectTopics.length > 0 && (
              <section className="space-y-3 rounded-2xl border border-[#E6E0D6] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
                    <h2 className="font-display text-base font-bold text-[#18181B]">
                      Topics ({subjectTopics.length})
                    </h2>
                  </div>
                  {topicFilter && (
                    <button
                      type="button"
                      onClick={() => handleTopicFilterChange('')}
                      className="text-xs font-medium text-[#D95D24] hover:underline"
                    >
                      Clear topic filter
                    </button>
                  )}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {subjectTopics.map((topic) => (
                    <Link
                      key={topic.id}
                      to={`/subjects/${encodeURIComponent(slug)}/topics/${encodeURIComponent(topic.slug)}`}
                      className="group flex flex-col justify-between gap-2 rounded-xl border border-[#E6E0D6] bg-[#FAF7F2] p-3.5 transition-colors hover:border-[#D95D24] hover:bg-white"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#18181B] group-hover:text-[#D95D24]">
                          {topic.name}
                        </p>
                        {topic.description && (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#57534E]">
                            {topic.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-1 font-mono text-xs text-[#57534E]">
                        <span>
                          {topic.codingProblemCount} coding · {topic.mcqQuestionCount} MCQs
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#A1A1AA] group-hover:text-[#D95D24]" aria-hidden="true" />
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        );
      })()}

      {/* Search Input + Difficulty Filter Pills */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <LayoutGroup id="difficulty-filter-pills">
          <div
            role="tablist"
            aria-label="Filter problems by difficulty"
            className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          >
            {DIFFICULTY_OPTIONS.map((option) => {
              const isSelected = difficultyFilter === option;
              const label =
                option === 'ALL'
                  ? 'All'
                  : option.charAt(0) + option.slice(1).toLowerCase();

              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleDifficultyChange(option)}
                  className={[
                    'relative inline-flex min-h-[44px] shrink-0 items-center overflow-hidden rounded-lg border px-4 py-2 font-mono text-xs font-medium uppercase tracking-[0.06em] transition-colors duration-200',
                    isSelected
                      ? 'border-[#18181B] bg-[#18181B] text-white'
                      : 'border-[#E6E0D6] bg-white text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]',
                  ].join(' ')}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="difficultyActivePill"
                      layoutDependency={difficultyFilter}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-md bg-[#18181B]"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534E]"
            aria-hidden="true"
          />
          <input
            id="subject-problem-search"
            name="problemSearch"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter problems by title..."
            aria-label="Filter problems"
            className="min-h-[44px] w-full rounded-lg border border-[#E6E0D6] bg-white pr-4 pl-10 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
          />
        </div>
      </div>

      {/* Prep Category, Pattern, Semester & Completion Filters (Stage 20/21) */}
      <div className="space-y-3 rounded-xl border border-[#E6E0D6] bg-white p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by preparation track">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-[#57534E]">
              Prep Track:
            </span>
            {PREP_TRACK_OPTIONS.map((item) => {
              const active = prepFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePrepFilterChange(item.id)}
                  aria-pressed={active}
                  className={[
                    'min-h-[38px] rounded-md border px-3 py-1.5 font-mono text-xs font-medium transition-colors',
                    active
                      ? 'border-[#D95D24] bg-[#FFF4EE] text-[#B94A17]'
                      : 'border-[#E6E0D6] bg-[#FAF7F2] text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]',
                  ].join(' ')}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex min-h-[44px] items-center px-2 font-mono text-xs font-medium text-[#D95D24] hover:underline"
            >
              Reset Filters
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {prepFilter === 'BEU' && (
            <label className="inline-flex items-center gap-2 font-mono text-[11px] text-[#57534E]">
              <span>Semester:</span>
              <select
                value={semesterFilter}
                onChange={(e) => handleSemesterFilterChange(e.target.value)}
                aria-label="Filter by BEU semester"
                className="min-h-[34px] rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1 text-xs text-[#18181B] focus:border-[#D95D24] focus:outline-none"
              >
                <option value="">All</option>
                {[1, 2, 3, 4, 5, 6].map((sem) => (
                  <option key={sem} value={String(sem)}>Sem {sem}</option>
                ))}
              </select>
            </label>
          )}

          {(prepFilter === 'BEU' || slug === 'java' || unitFilter) && (
            <label className="inline-flex items-center gap-2 font-mono text-[11px] text-[#57534E]">
              <span>Unit:</span>
              <select
                value={unitFilter}
                onChange={(e) => handleUnitFilterChange(e.target.value)}
                aria-label="Filter by syllabus unit"
                className="min-h-[34px] rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1 text-xs text-[#18181B] focus:border-[#D95D24] focus:outline-none"
              >
                <option value="">All Units</option>
                {[1, 2, 3, 4, 5, 6].map((u) => (
                  <option key={u} value={String(u)}>Unit {u}</option>
                ))}
              </select>
            </label>
          )}

          {(prepFilter === 'INTERVIEW' || prepFilter === 'GATE' || patternFilter) && (
            <label className="inline-flex items-center gap-2 font-mono text-[11px] text-[#57534E]">
              <span>Pattern:</span>
              <select
                value={patternFilter}
                onChange={(e) => handlePatternFilterChange(e.target.value)}
                aria-label="Filter by algorithmic pattern"
                className="min-h-[34px] rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1 text-xs text-[#18181B] focus:border-[#D95D24] focus:outline-none"
              >
                <option value="">All Patterns</option>
                {availablePatterns.map((pat) => (
                  <option key={pat} value={pat}>{pat}</option>
                ))}
              </select>
            </label>
          )}

          {isAuthenticated && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by completion status">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-[#57534E]">
                Status:
              </span>
              {STATUS_FILTER_OPTIONS.map((opt) => {
                const active = statusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleStatusFilterChange(opt.id)}
                    aria-pressed={active}
                    className={[
                      'min-h-[38px] rounded-md border px-3 py-1 font-mono text-xs transition-colors',
                      active
                        ? 'border-[#18181B] bg-[#18181B] text-white'
                        : 'border-[#E6E0D6] bg-white text-[#57534E] hover:border-[#18181B]',
                    ].join(' ')}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}

          {!loading && !errorMessage && problems.length > 0 && (
            <div className="ml-auto flex flex-wrap items-center gap-2 font-mono text-xs text-[#57534E]">
              <span>E:{progress.byDifficulty.EASY}</span>
              <span>M:{progress.byDifficulty.MEDIUM}</span>
              <span>H:{progress.byDifficulty.HARD}</span>
              {isAuthenticated && (
                <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                  {progress.percent}% complete
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* States: Loading / Error (incl. 404) / Empty / Scannable Problem Cards */}
      {loading ? (
        <div aria-label="Loading problems" className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse rounded-lg border border-[#E6E0D6] bg-white p-5"
            >
              <div className="h-4 w-48 bg-[#E6E0D6]" />
              <div className="mt-3 h-3 w-32 bg-[#EFECE6]" />
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-white p-6 text-sm text-[#18181B]"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
            <div className="space-y-3">
              <div>
                <p className="font-semibold text-rose-800">
                  {errorStatus === 404 ? 'Subject not found' : 'Could not load problems'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                  {errorMessage}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {errorStatus !== 404 && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
                <Link
                  to="/home"
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E6E0D6] bg-white px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
                >
                  Return to Catalogue
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : problems.length === 0 ? (
        <div className="rounded-lg border border-[#E6E0D6] bg-white p-8 text-center">
          {difficultyFilter === 'ALL' ? (
            <Clock className="mx-auto h-7 w-7 text-[#D95D24]" aria-hidden="true" />
          ) : (
            <Code2 className="mx-auto h-7 w-7 text-[#57534E]" aria-hidden="true" />
          )}
          {difficultyFilter === 'ALL' && (
            <span className="mt-3 inline-block rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
              Coming Soon
            </span>
          )}
          <h2 className="mt-3 font-display text-lg font-bold tracking-[-0.015em] text-[#18181B]">
            {difficultyFilter === 'ALL'
              ? `${resolvedSubjectName} Track Coming Soon`
              : `No ${difficultyFilter} problems found`}
          </h2>
          <p className="mx-auto mt-1.5 max-w-prose font-sans text-xs leading-[1.65] text-[#57534E]">
            {difficultyFilter === 'ALL'
              ? `${subjectSupport.note} In the meantime, try published challenges in Data Structures & Algorithms or Java.`
              : `There are currently no published ${difficultyFilter} challenges in ${resolvedSubjectName}.`}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {difficultyFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => handleDifficultyChange('ALL')}
                className="inline-flex min-h-[44px] items-center rounded-lg bg-[#D95D24] px-5 py-2.5 text-xs font-medium text-white transition-colors duration-200 hover:bg-[#C2410C]"
              >
                Show All Difficulties
              </button>
            )}
            <Link
              to="/subjects/dsa"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[#D95D24] px-5 py-2.5 text-xs font-medium text-white transition-colors duration-200 hover:bg-[#C2410C]"
            >
              Practice DSA
            </Link>
            <Link
              to="/subjects/java"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E6E0D6] bg-white px-5 py-2.5 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
            >
              Practice Java
            </Link>
            <Link
              to="/home"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-5 py-2.5 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
            >
              Browse All Subjects
            </Link>
          </div>
        </div>
      ) : visibleProblems.length === 0 ? (
        <div className="space-y-3 rounded-lg border border-[#E6E0D6] bg-white p-6 text-center">
          <p className="text-sm text-[#57534E]">
            No problems match &ldquo;{searchQuery}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
          >
            Clear Search
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleProblems.map((problem, index) => {
            const isSolved = activeSolvedSlugs.has(problem.slug);
            return (
              <Link
                key={problem.id ?? problem.slug}
                to={getProblemWorkspacePath(problem.slug)}
                className="group flex flex-col gap-3 rounded-lg border border-[#E6E0D6] bg-white p-4 transition-colors duration-200 hover:border-[#D95D24] focus:border-[#D95D24] focus:outline-none sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {isSolved ? (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-emerald-700"
                        aria-label="Solved"
                      />
                    ) : (
                      <span className="w-5 shrink-0 font-mono text-xs font-medium tabular-nums text-[#57534E]">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    )}
                    <h2 className="truncate font-display text-[16px] font-semibold leading-snug tracking-[-0.02em] text-[#18181B] transition-colors duration-200 group-hover:text-[#D95D24] sm:text-[17px]">
                      {problem.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${getDifficultyBadgeStyle(problem.difficulty)}`}
                    >
                      {problem.difficulty}
                    </span>

                    <span className="inline-flex items-center gap-1 rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#18181B]">
                      <Zap className="h-3 w-3 text-[#D95D24]" aria-hidden="true" />
                      +{problem.xpReward} XP
                    </span>

                    <span className="rounded border border-[#E6E0D6] bg-white px-2 py-0.5 font-mono text-[11px] text-[#57534E]">
                      {problem.topicLabel || problem.topicName || problem.subjectName}
                    </span>

                    {problem.beuSubjectCode && (
                      <span className="rounded border border-sky-200 bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-medium text-sky-900">
                        BEU {problem.beuSubjectCode}{problem.beuSemester ? ` · Sem ${problem.beuSemester}` : ''}
                      </span>
                    )}

                    {problem.gateTopic && (
                      <span className="rounded border border-violet-200 bg-violet-50 px-2 py-0.5 font-mono text-[10px] font-medium text-violet-900">
                        GATE
                      </span>
                    )}

                    {problem.challengeType === 'PRACTICAL_FRONTEND' && (
                      <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-medium text-amber-900">
                        Practical UI
                      </span>
                    )}

                    {Array.isArray(problem.interviewPatterns) && problem.interviewPatterns.slice(0, 2).map((pat) => (
                      <span
                        key={pat}
                        className="rounded border border-[#E6E0D6] bg-[#FDFBF7] px-2 py-0.5 font-mono text-[10px] text-[#57534E]"
                      >
                        {pat}
                      </span>
                    ))}
                  </div>
                </div>

                <span className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 group-hover:border-[#D95D24] group-hover:bg-[#D95D24] group-hover:text-white">
                  <span>{isSolved ? 'Review' : 'Solve'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
