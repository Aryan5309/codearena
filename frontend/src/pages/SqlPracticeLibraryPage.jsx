import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  RefreshCw,
  Search,
  Zap,
} from 'lucide-react';
import { fetchSubjectTopics } from '../services/learningService';
import { fetchSqlChallenges, fetchSqlProgress } from '../services/sqlService';
import {
  SQL_DIFFICULTY_OPTIONS,
  SQL_STATUS_OPTIONS,
  filterSqlChallengesClientSide,
  getDifficultyBadgeClass,
} from '../utils/sqlPracticeUtils';
import { formatScorePercent } from '../utils/learningUtils';

const PAGE_SIZE = 20;

export default function SqlPracticeLibraryPage() {
  const { slug = 'dbms' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const difficulty = searchParams.get('difficulty') || 'ALL';
  const topicSlug = searchParams.get('topicSlug') || '';
  const pageParam = Math.max(0, Number(searchParams.get('page')) || 0);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [topics, setTopics] = useState([]);
  const [progress, setProgress] = useState(null);

  const requestKey = `${slug}:${topicSlug}:${difficulty}:${pageParam}`;
  const [fetchedKey, setFetchedKey] = useState('');
  const [retryToken, setRetryToken] = useState(0);
  const [pageData, setPageData] = useState({ items: [], totalElements: 0, totalPages: 0, hasNext: false, hasPrevious: false });
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetchSubjectTopics(slug)
      .then((list) => {
        if (active) setTopics(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setTopics([]);
      });
    fetchSqlProgress()
      .then((data) => {
        if (active) setProgress(data);
      })
      .catch(() => {
        if (active) setProgress(null);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    let active = true;
    fetchSqlChallenges({
      subjectSlug: slug,
      topicSlug: topicSlug || undefined,
      difficulty,
      page: pageParam,
      size: PAGE_SIZE,
    })
      .then((data) => {
        if (!active) return;
        setPageData({
          items: Array.isArray(data?.items) ? data.items : [],
          totalElements: Number(data?.totalElements ?? 0),
          totalPages: Number(data?.totalPages ?? 0),
          hasNext: Boolean(data?.hasNext),
          hasPrevious: Boolean(data?.hasPrevious),
        });
        setErrorMessage('');
        setFetchedKey(`${requestKey}:${retryToken}`);
      })
      .catch((error) => {
        if (!active) return;
        setPageData({ items: [], totalElements: 0, totalPages: 0, hasNext: false, hasPrevious: false });
        setErrorMessage(error.message || 'Unable to load SQL challenges.');
        setFetchedKey(`${requestKey}:${retryToken}`);
      });

    return () => {
      active = false;
    };
  }, [slug, topicSlug, difficulty, pageParam, requestKey, retryToken]);

  const loading = fetchedKey !== `${requestKey}:${retryToken}`;

  const visibleItems = useMemo(
    () => filterSqlChallengesClientSide(pageData.items, { search: searchQuery, status: statusFilter }),
    [pageData.items, searchQuery, statusFilter],
  );

  const updateParams = (updates) => {
    const next = {};
    const merged = {
      difficulty: updates.difficulty !== undefined ? updates.difficulty : difficulty,
      topicSlug: updates.topicSlug !== undefined ? updates.topicSlug : topicSlug,
      page: updates.page !== undefined ? updates.page : 0,
    };
    if (merged.difficulty && merged.difficulty !== 'ALL') next.difficulty = merged.difficulty;
    if (merged.topicSlug) next.topicSlug = merged.topicSlug;
    if (merged.page > 0) next.page = String(merged.page);
    setSearchParams(next, { replace: true });
  };

  const hasActiveFilters = difficulty !== 'ALL' || Boolean(topicSlug) || statusFilter !== 'ALL' || Boolean(searchQuery.trim());

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="space-y-4 border-b border-[#E6E0D6] pb-6">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={`/subjects/${encodeURIComponent(slug)}`}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#18181B] hover:border-[#D95D24] hover:text-[#D95D24]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to {slug.toUpperCase()}</span>
          </Link>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-amber-800">
            Sandbox Disabled — Preview
          </span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#D95D24]">
              <Database className="h-5 w-5" aria-hidden="true" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em]">
                Practical SQL Track
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-[#18181B]">
              SQL Practice
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#57534E]">
              Browse curated DBMS SQL challenges, inspect relational schemas, and draft MySQL queries.
              Live sandbox execution will be enabled once remote isolation testing completes.
            </p>
          </div>

          {progress && (
            <div className="flex flex-wrap gap-2">
              <div className="rounded-xl border border-[#E6E0D6] bg-white px-3.5 py-2 text-center">
                <p className="font-mono text-base font-bold tabular-nums text-[#D95D24]">
                  {progress.sqlXp} XP
                </p>
                <p className="text-[10px] text-[#57534E]">SQL XP</p>
              </div>
              <div className="rounded-xl border border-[#E6E0D6] bg-white px-3.5 py-2 text-center">
                <p className="font-mono text-base font-bold tabular-nums text-[#18181B]">
                  {progress.sqlSolvedCount}
                </p>
                <p className="text-[10px] text-[#57534E]">Solved</p>
              </div>
              <div className="rounded-xl border border-[#E6E0D6] bg-white px-3.5 py-2 text-center">
                <p className="font-mono text-base font-bold tabular-nums text-[#18181B]">
                  {formatScorePercent(progress.sqlAccuracyPercent)}
                </p>
                <p className="text-[10px] text-[#57534E]">Accuracy</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <section className="space-y-3 rounded-2xl border border-[#E6E0D6] bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
              Difficulty (Server)
            </span>
            <select
              value={difficulty}
              onChange={(e) => updateParams({ difficulty: e.target.value, page: 0 })}
              className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 text-xs font-medium text-[#18181B] focus:border-[#D95D24] focus:outline-none"
            >
              {SQL_DIFFICULTY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'ALL' ? 'All Difficulties' : opt}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
              Topic (Server)
            </span>
            <select
              value={topicSlug}
              onChange={(e) => updateParams({ topicSlug: e.target.value, page: 0 })}
              className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 text-xs font-medium text-[#18181B] focus:border-[#D95D24] focus:outline-none"
            >
              <option value="">All Topics</option>
              {topics.map((t) => (
                <option key={t.id} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
              Status (This Page)
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-2 text-xs font-medium text-[#18181B] focus:border-[#D95D24] focus:outline-none"
            >
              {SQL_STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'ALL' ? 'All Statuses' : opt}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
              Search Title (This Page)
            </span>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#57534E]" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search challenges..."
                className="w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] py-2 pr-3 pl-8 text-xs text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
              />
            </div>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
          <span>
            Showing <strong className="text-[#18181B]">{visibleItems.length}</strong> of{' '}
            <strong className="text-[#18181B]">{pageData.totalElements}</strong> published challenge
            {pageData.totalElements === 1 ? '' : 's'}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="font-semibold text-[#D95D24] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* States */}
      {loading ? (
        <div className="space-y-3" aria-label="Loading SQL challenges">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-xl border border-[#E6E0D6] bg-white p-5">
              <div className="h-4 w-52 rounded bg-[#E6E0D6]" />
              <div className="mt-3 h-3 w-36 rounded bg-[#F5F1EB]" />
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        <div role="alert" className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Unable to load SQL challenges</p>
              <p className="mt-1">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRetryToken((t) => t + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 font-semibold text-rose-800 hover:bg-rose-100/50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E6E0D6] bg-white p-10 text-center text-xs text-[#57534E]">
          <Database className="mx-auto mb-3 h-7 w-7 text-[#A1A1AA]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#18181B]">No SQL challenges found</p>
          <p className="mx-auto mt-1 max-w-md leading-relaxed">
            {pageData.totalElements === 0
              ? 'No published SQL challenges are available for these filters yet. You can still practise DBMS concepts in MCQ Practice.'
              : 'No challenges on this page match your current search or completion filter.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2 font-semibold text-[#18181B]"
              >
                Clear filters
              </button>
            )}
            <Link
              to={`/subjects/${encodeURIComponent(slug)}/mcq`}
              className="rounded-lg bg-[#D95D24] px-4 py-2 font-semibold text-white hover:bg-[#C2410C]"
            >
              Open MCQ Practice
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((challenge) => (
            <Link
              key={challenge.id}
              to={`/subjects/${encodeURIComponent(slug)}/sql-practice/${encodeURIComponent(challenge.slug)}`}
              className="group flex flex-col gap-3 rounded-xl border border-[#E6E0D6] bg-white p-4 transition-colors hover:border-[#D95D24] sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {challenge.solved ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Solved" />
                  ) : (
                    <Database className="h-4 w-4 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                  )}
                  <h2 className="truncate font-display text-base font-semibold text-[#18181B] group-hover:text-[#D95D24]">
                    {challenge.title}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className={`rounded border px-2 py-0.5 font-mono font-semibold ${getDifficultyBadgeClass(challenge.difficulty)}`}>
                    {challenge.difficulty}
                  </span>
                  {challenge.topicName && (
                    <span className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2 py-0.5 text-[#57534E]">
                      {challenge.topicName}
                    </span>
                  )}
                  <span className="rounded border border-[#E6E0D6] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#57534E]">
                    {challenge.challengeMode}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#D95D24]">
                    <Zap className="h-3 w-3" aria-hidden="true" />+{challenge.xpReward} XP
                  </span>
                </div>
              </div>
              <span className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-1.5 text-xs font-semibold text-[#18181B] group-hover:border-[#D95D24] group-hover:bg-[#D95D24] group-hover:text-white">
                <span>{challenge.solved ? 'Review' : 'Open Workspace'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          ))}

          {pageData.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                disabled={!pageData.hasPrevious}
                onClick={() => updateParams({ page: Math.max(0, pageParam - 1) })}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E6E0D6] bg-white px-3 py-1.5 font-medium text-[#18181B] disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>
              <span className="font-mono text-[#57534E]">
                Page {pageParam + 1} of {pageData.totalPages}
              </span>
              <button
                type="button"
                disabled={!pageData.hasNext}
                onClick={() => updateParams({ page: pageParam + 1 })}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E6E0D6] bg-white px-3 py-1.5 font-medium text-[#18181B] disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
