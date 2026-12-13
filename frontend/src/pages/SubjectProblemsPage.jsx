import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Clock, Code2, RefreshCw, Zap } from 'lucide-react';
import { fetchSubjectProblems, fetchSubjects } from '../services/catalogService';
import {
  DIFFICULTY_OPTIONS,
  getProblemWorkspacePath,
  getSubjectSupportMeta,
  normalizeDifficultyFilter,
} from '../utils/catalogUtils';

function getDifficultyBadgeStyle(difficulty) {
  switch (difficulty) {
    case 'EASY':
      return 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]';
    case 'MEDIUM':
      return 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]';
    case 'HARD':
      return 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]';
    default:
      return 'border-[#D9D5CB] bg-[#F2EFE7] text-[#20283D]';
  }
}

export default function SubjectProblemsPage() {
  const { slug = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const difficultyFilter = normalizeDifficultyFilter(searchParams.get('difficulty'));
  const requestKey = `${slug}:${difficultyFilter}`;

  const [subjectMeta, setSubjectMeta] = useState(null);
  const [problems, setProblems] = useState([]);
  const [fetchedKey, setFetchedKey] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorStatus, setErrorStatus] = useState(null);

  useEffect(() => {
    let active = true;

    fetchSubjects()
      .then((list) => {
        if (!active) return;
        const matched = list.find((item) => item.slug === slug) || null;
        setSubjectMeta(matched);
      })
      .catch(() => {
        // Problem endpoint error handling handles connectivity/404 display cleanly.
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    let active = true;

    fetchSubjectProblems(slug, difficultyFilter)
      .then((data) => {
        if (!active) return;
        setProblems(data);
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
  }, [slug, difficultyFilter, requestKey]);

  const handleRetry = async () => {
    if (!slug) return;
    setRetrying(true);
    setErrorMessage('');
    setErrorStatus(null);

    try {
      const data = await fetchSubjectProblems(slug, difficultyFilter);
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

  const handleDifficultyChange = (nextDifficulty) => {
    if (nextDifficulty === 'ALL') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ difficulty: nextDifficulty }, { replace: true });
    }
  };

  const loading = retrying || fetchedKey !== requestKey;
  const activeSubjectMeta = subjectMeta?.slug === slug ? subjectMeta : null;
  const resolvedSubjectName =
    activeSubjectMeta?.name || problems[0]?.subjectName || slug;
  const subjectSupport = getSubjectSupportMeta(activeSubjectMeta || { slug, publishedProblemCount: problems.length });

  return (
    <div className="space-y-6 pb-8">
      {/* Top Breadcrumb & Subject Header */}
      <div className="space-y-4 border-b border-[#D9D5CB] pb-6">
        <Link
          to="/home"
          className="inline-flex min-h-[40px] items-center gap-2 border border-[#D9D5CB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#20283D] transition-colors hover:border-[#4059C7] hover:text-[#4059C7]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Subject Catalogue</span>
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#D8785B]">
              {activeSubjectMeta?.category || 'Subject Problems'} · /{slug}
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#20283D] sm:text-4xl">
              {resolvedSubjectName}
            </h1>
            {activeSubjectMeta?.description && (
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#20283D]/75">
                {activeSubjectMeta.description}
              </p>
            )}
          </div>

          {!loading && !errorMessage && (
            <span className="shrink-0 font-mono text-xs text-[#20283D]/65">
              {problems.length} {problems.length === 1 ? 'problem' : 'problems'}
            </span>
          )}
        </div>
      </div>

      {/* Difficulty Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter problems by difficulty"
          className="flex flex-wrap gap-2"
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
                  'min-h-[40px] border px-4 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors',
                  isSelected
                    ? 'border-[#4059C7] bg-[#4059C7] font-medium text-white'
                    : 'border-[#D9D5CB] bg-white text-[#20283D]/75 hover:border-[#20283D] hover:text-[#20283D]',
                ].join(' ')}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* States: Loading / Error (incl. 404) / Empty / Problem List */}
      {loading ? (
        <div aria-label="Loading problems" className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse border border-[#D9D5CB] bg-white p-5"
            >
              <div className="h-4 w-48 bg-[#E6E0D6]" />
              <div className="mt-3 h-3 w-32 bg-[#EFECE6]" />
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="border border-[#FECACA] bg-white p-6 text-sm text-[#20283D]"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
            <div className="space-y-3">
              <div>
                <p className="font-semibold text-[#B91C1C]">
                  {errorStatus === 404 ? 'Subject not found' : 'Could not load problems'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#20283D]/75">
                  {errorMessage}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {errorStatus !== 404 && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex min-h-[40px] items-center gap-2 border border-[#D9D5CB] bg-[#FAF7F2] px-4 py-2 text-xs font-semibold text-[#20283D] transition-colors hover:border-[#4059C7] hover:text-[#4059C7]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
                <Link
                  to="/home"
                  className="inline-flex min-h-[40px] items-center border border-[#D9D5CB] bg-white px-4 py-2 text-xs font-semibold text-[#20283D] transition-colors hover:border-[#4059C7] hover:text-[#4059C7]"
                >
                  Return to Catalogue
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : problems.length === 0 ? (
        <div className="border border-[#D9D5CB] bg-white p-8 text-center">
          {difficultyFilter === 'ALL' ? (
            <Clock className="mx-auto h-7 w-7 text-[#D8785B]" aria-hidden="true" />
          ) : (
            <Code2 className="mx-auto h-7 w-7 text-[#20283D]/40" aria-hidden="true" />
          )}
          {difficultyFilter === 'ALL' && (
            <span className="mt-3 inline-block border border-[#D9D5CB] bg-[#F2EFE7] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#20283D]/75">
              Coming Soon
            </span>
          )}
          <h2 className="mt-3 font-serif text-lg font-semibold text-[#20283D]">
            {difficultyFilter === 'ALL'
              ? `${resolvedSubjectName} Track Coming Soon`
              : `No ${difficultyFilter} problems found`}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#20283D]/75">
            {difficultyFilter === 'ALL'
              ? `${subjectSupport.note} In the meantime, try published challenges in Data Structures & Algorithms or Java.`
              : `There are currently no published ${difficultyFilter} challenges in ${resolvedSubjectName}.`}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {difficultyFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => handleDifficultyChange('ALL')}
                className="inline-flex min-h-[40px] items-center border border-[#4059C7] bg-[#4059C7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#20283D]"
              >
                Show All Difficulties
              </button>
            )}
            <Link
              to="/subjects/dsa"
              className="inline-flex min-h-[40px] items-center border border-[#4059C7] bg-[#4059C7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#20283D]"
            >
              Practice DSA
            </Link>
            <Link
              to="/subjects/java"
              className="inline-flex min-h-[40px] items-center border border-[#D9D5CB] bg-white px-4 py-2 text-xs font-semibold text-[#20283D] transition-colors hover:border-[#4059C7] hover:text-[#4059C7]"
            >
              Practice Java
            </Link>
            <Link
              to="/home"
              className="inline-flex min-h-[40px] items-center border border-[#D9D5CB] bg-[#FAF7F2] px-4 py-2 text-xs font-semibold text-[#20283D] transition-colors hover:border-[#4059C7] hover:text-[#4059C7]"
            >
              Browse All Subjects
            </Link>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-[#D9D5CB] border border-[#D9D5CB] bg-white">
          {problems.map((problem, index) => (
            <Link
              key={problem.id ?? problem.slug}
              to={getProblemWorkspacePath(problem.slug)}
              className="group flex flex-col gap-3 p-4 transition-colors hover:bg-[#FAF7F2] sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-[#20283D]/50">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h2 className="truncate font-sans text-base font-semibold text-[#20283D] group-hover:text-[#4059C7]">
                    {problem.title}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center border px-2 py-0.5 font-mono text-[11px] font-medium ${getDifficultyBadgeStyle(problem.difficulty)}`}
                  >
                    {problem.difficulty}
                  </span>

                  <span className="inline-flex items-center gap-1 border border-[#D9D5CB] bg-[#F2EFE7] px-2 py-0.5 font-mono text-[11px] font-medium text-[#20283D]">
                    <Zap className="h-3 w-3 text-[#D8785B]" aria-hidden="true" />
                    +{problem.xpReward} XP
                  </span>

                  <span className="font-mono text-[11px] text-[#20283D]/55">
                    {problem.subjectName} · /{problem.slug}
                  </span>
                </div>
              </div>

              <span className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 border border-[#D9D5CB] bg-[#F2EFE7] px-4 py-2 text-xs font-semibold text-[#20283D] transition-colors group-hover:border-[#4059C7] group-hover:bg-[#4059C7] group-hover:text-white">
                <span>Solve</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
