import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Database,
  Layers,
  ListChecks,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { fetchSubjectProblems } from '../services/catalogService';
import { fetchTopicBySlug } from '../services/learningService';
import { fetchAllMySolvedProblemSlugs } from '../services/profileService';
import {
  DIFFICULTY_OPTIONS,
  getProblemWorkspacePath,
  normalizeDifficultyFilter,
} from '../utils/catalogUtils';
import { getDifficultyPillClass } from '../utils/learningUtils';

export default function TopicDetailPage() {
  const { slug = '', topicSlug = '' } = useParams();
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const difficulty = normalizeDifficultyFilter(searchParams.get('difficulty'));
  const requestKey = `${slug}:${topicSlug}:${difficulty}`;

  const [topic, setTopic] = useState(null);
  const [problems, setProblems] = useState([]);
  const [solvedSlugs, setSolvedSlugs] = useState(() => new Set());
  const [fetchedKey, setFetchedKey] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [retrying, setRetrying] = useState(false);

  const loadData = async () => {
    const [topicData, problemList] = await Promise.all([
      isAuthenticated ? fetchTopicBySlug(topicSlug, slug) : Promise.resolve(null),
      fetchSubjectProblems(slug, difficulty, topicSlug),
    ]);
    return { topicData, problemList };
  };

  useEffect(() => {
    if (!slug || !topicSlug) return;
    let active = true;

    Promise.all([
      isAuthenticated ? fetchTopicBySlug(topicSlug, slug) : Promise.resolve(null),
      fetchSubjectProblems(slug, difficulty, topicSlug),
    ])
      .then(([topicData, problemList]) => {
        if (!active) return;
        setTopic(topicData);
        setProblems(problemList);
        setErrorMessage('');
        setFetchedKey(requestKey);
      })
      .catch((error) => {
        if (!active) return;
        setTopic(null);
        setProblems([]);
        setErrorMessage(error.message || 'Unable to load topic details.');
        setFetchedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [slug, topicSlug, difficulty, isAuthenticated, requestKey]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    fetchAllMySolvedProblemSlugs()
      .then((collected) => {
        if (!active) return;
        setSolvedSlugs(collected);
      })
      .catch(() => {
        if (active) setSolvedSlugs(new Set());
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handleRetry = async () => {
    setRetrying(true);
    setErrorMessage('');
    try {
      const { topicData, problemList } = await loadData();
      setTopic(topicData);
      setProblems(problemList);
      setFetchedKey(requestKey);
    } catch (error) {
      setErrorMessage(error.message || 'Unable to load topic details.');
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
  const activeSolvedSlugs = isAuthenticated ? solvedSlugs : new Set();
  const solvedCountInTopic = problems.filter((p) => activeSolvedSlugs.has(p.slug)).length;
  const isDbms = slug.toLowerCase() === 'dbms';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <Link
          to={`/subjects/${encodeURIComponent(slug)}`}
          className="inline-flex items-center gap-1.5 font-medium text-[#57534E] transition-colors hover:text-[#D95D24]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to {topic?.subjectName || slug}</span>
        </Link>
      </div>

      {loading ? (
        <div className="space-y-4 rounded-2xl border border-[#E6E0D6] bg-white p-6">
          <div className="h-6 w-1/3 animate-pulse rounded bg-[#EFEAE2]" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-[#F5F1EB]" />
          <div className="h-24 animate-pulse rounded-xl bg-[#FAF7F2]" />
        </div>
      ) : errorMessage ? (
        <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">Unable to load topic</p>
              <p className="text-xs opacity-90">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100/50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          <section className="rounded-2xl border border-[#E6E0D6] bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                  <Layers className="h-3 w-3 text-[#D95D24]" aria-hidden="true" />
                  <span>{topic?.subjectName || slug}</span>
                </div>
                <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#18181B] sm:text-3xl">
                  {topic?.name || topicSlug.replace(/-/g, ' ')}
                </h1>
                {topic?.description && (
                  <p className="max-w-2xl text-sm leading-relaxed text-[#57534E]">
                    {topic.description}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2.5">
                {topic && (
                  <>
                    <div className="rounded-xl border border-[#E6E0D6] bg-[#FAF7F2] px-3.5 py-2 text-center">
                      <p className="font-mono text-lg font-bold tabular-nums text-[#18181B]">
                        {topic.codingProblemCount}
                      </p>
                      <p className="text-[11px] text-[#57534E]">Coding</p>
                    </div>
                    <div className="rounded-xl border border-[#E6E0D6] bg-[#FAF7F2] px-3.5 py-2 text-center">
                      <p className="font-mono text-lg font-bold tabular-nums text-[#18181B]">
                        {topic.mcqQuestionCount}
                      </p>
                      <p className="text-[11px] text-[#57534E]">MCQs</p>
                    </div>
                  </>
                )}
                {isAuthenticated && problems.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-center">
                    <p className="font-mono text-lg font-bold tabular-nums text-emerald-800">
                      {solvedCountInTopic}/{problems.length}
                    </p>
                    <p className="text-[11px] text-emerald-700">Coding Solved</p>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* MCQ Practice Launch Card */}
          <section className="rounded-2xl border border-[#E6E0D6] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[#18181B]">
                  <ListChecks className="h-5 w-5 text-[#D95D24]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold">MCQ Practice</h2>
                </div>
                <p className="text-xs text-[#57534E]">
                  {isAuthenticated
                    ? topic?.mcqQuestionCount > 0
                      ? `Answer ${topic.mcqQuestionCount} curated question${topic.mcqQuestionCount === 1 ? '' : 's'} with full navigation, final submission, XP, and explanations.`
                      : 'No published MCQs are linked to this topic yet.'
                    : 'Sign in to answer topic-wise MCQs, review explanations, and earn XP.'}
                </p>
              </div>
              {isAuthenticated ? (
                <Link
                  to={`/subjects/${encodeURIComponent(slug)}/mcq?topicSlug=${encodeURIComponent(topicSlug)}`}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C2410C]"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>Open MCQ Practice</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : (
                <Link
                  to="/auth"
                  state={{ from: `/subjects/${slug}/topics/${topicSlug}` }}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C2410C]"
                >
                  <span>Sign In to Practise</span>
                </Link>
              )}
            </div>
          </section>

          {/* Future DBMS Practical SQL Section */}
          {isDbms && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-amber-900">
                    <Database className="h-4 w-4" aria-hidden="true" />
                    <h2 className="text-sm font-bold">Practical SQL Practice — Coming Soon</h2>
                  </div>
                  <p className="max-w-2xl text-xs leading-relaxed text-amber-800">
                    DBMS on CodeArena is designed for both MCQ practice and hands-on SQL challenges.
                    The isolated SQL execution sandbox (separate from the production database) is planned for a future stage.
                  </p>
                </div>
                <Link
                  to={
                    isAuthenticated
                      ? `/subjects/${encodeURIComponent(slug)}/sql-practice?topicSlug=${encodeURIComponent(topicSlug)}`
                      : '/auth'
                  }
                  state={isAuthenticated ? undefined : { from: `/subjects/${slug}/sql-practice?topicSlug=${topicSlug}` }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100/60"
                >
                  <span>{isAuthenticated ? 'Browse SQL Challenges' : 'Sign In'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </section>
          )}

          {/* Coding Practice Section */}
          <section className="space-y-4 rounded-2xl border border-[#E6E0D6] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Code2 className="h-5 w-5 text-[#D95D24]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-[#18181B]">Coding Practice</h2>
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by difficulty">
                {DIFFICULTY_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleDifficultyChange(opt)}
                    className={[
                      'rounded-lg border px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors',
                      difficulty === opt
                        ? 'border-[#D95D24] bg-[#D95D24] text-white'
                        : 'border-[#E6E0D6] bg-[#FAF7F2] text-[#57534E] hover:border-[#D95D24]/50 hover:text-[#18181B]',
                    ].join(' ')}
                  >
                    {opt === 'ALL' ? 'All' : opt}
                  </button>
                ))}
              </div>
            </div>

            {problems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E6E0D6] bg-[#FAF7F2] p-8 text-center text-xs text-[#57534E]">
                No published coding problems match this topic and difficulty filter yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E6E0D6] rounded-xl border border-[#E6E0D6]">
                {problems.map((problem) => {
                  const solved = activeSolvedSlugs.has(problem.slug);
                  return (
                    <Link
                      key={problem.id}
                      to={getProblemWorkspacePath(problem.slug)}
                      className="flex flex-wrap items-center justify-between gap-3 p-4 transition-colors hover:bg-[#FAF7F2]"
                    >
                      <div className="flex items-center gap-3">
                        {solved ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Code2 className="h-4 w-4 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                        )}
                        <span className="text-sm font-semibold text-[#18181B]">{problem.title}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${getDifficultyPillClass(problem.difficulty)}`}
                        >
                          {problem.difficulty}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#D95D24]">
                          <Zap className="h-3 w-3" aria-hidden="true" />
                          {problem.xpReward} XP
                        </span>
                        <ArrowRight className="h-4 w-4 text-[#A1A1AA]" aria-hidden="true" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
