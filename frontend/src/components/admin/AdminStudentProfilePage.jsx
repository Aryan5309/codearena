import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Database,
  ExternalLink,
  Eye,
  Flame,
  LayoutGrid,
  ListChecks,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  extractAdminErrorMessage,
  fetchAdminStudentActivity,
  fetchAdminStudentCodingActivity,
  fetchAdminStudentMcqAttemptDetail,
  fetchAdminStudentMcqHistory,
  fetchAdminStudentMockTests,
  fetchAdminStudentProfile,
  fetchAdminStudentSubjectProgress,
  fetchAdminStudentXpHistory,
} from '../../services/adminService';
import { formatAdminDate } from '../../utils/adminUtils';
import {
  VERDICT_FILTER_OPTIONS,
  buildActivityHeatmap,
  computeCurrentStreakDays,
  computeEarnedMilestones,
  computeLevelInfo,
  formatAccuracy,
  getInitials,
  getVerdictMeta,
} from '../../utils/profileUtils';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'xp', label: 'XP History', icon: Zap },
  { id: 'coding', label: 'Coding Activity', icon: Code2 },
  { id: 'mcq', label: 'MCQ & Mock Tests', icon: ListChecks },
  { id: 'subjects', label: 'Subject Progress', icon: BookOpen },
  { id: 'activity', label: 'Activity Timeline', icon: Activity },
];

const XP_ACTIVITY_TYPES = [
  'ALL',
  'CODING_SOLVE',
  'MCQ_PRACTICE_SOLVE',
  'MCQ_QUIZ_SOLVE',
  'MCQ_SOLVE_HISTORICAL',
  'SQL_SOLVE',
  'MANUAL_ADJUSTMENT',
  'REVERSAL',
];

const TIMELINE_CATEGORIES = [
  { id: 'ALL', label: 'All Activity' },
  { id: 'CODING', label: 'Coding' },
  { id: 'MCQ', label: 'MCQ' },
  { id: 'MOCK_TEST', label: 'Mock Tests' },
  { id: 'SQL', label: 'SQL' },
  { id: 'XP', label: 'XP' },
  { id: 'ACCOUNT', label: 'Account' },
];

function formatDuration(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return '--';
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s === 0 ? `${m}m` : `${m}m ${s}s`;
}

function PaginationBar({ page, totalPages, totalElements, hasPrevious, hasNext, onPage }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#27272E] bg-[#0F0F12]/40 px-4 py-3 text-xs text-[#A1A1AA]">
      <span className="font-mono text-[11px] tabular-nums">
        Page {page + 1} of {totalPages} ({totalElements} records)
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!hasPrevious}
          onClick={() => onPage(Math.max(0, page - 1))}
          className="inline-flex min-h-[34px] items-center gap-1 rounded border border-[#27272E] bg-[#16161B] px-3 py-1 text-xs text-[#FAF7F2] disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Prev</span>
        </button>
        <button
          type="button"
          disabled={!hasNext}
          onClick={() => onPage(page + 1)}
          className="inline-flex min-h-[34px] items-center gap-1 rounded border border-[#27272E] bg-[#16161B] px-3 py-1 text-xs text-[#FAF7F2] disabled:opacity-40"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function ErrorBanner({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200"
    >
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded border border-rose-400/40 bg-[#16161B] px-3 py-1 font-semibold text-rose-200 hover:border-rose-300"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}

function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3 rounded-xl border border-[#27272E] bg-[#16161B] p-5" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-[#222229]" />
      ))}
    </div>
  );
}

function StatCard({ label, value, sub, accent = 'text-[#FAF7F2]' }) {
  return (
    <div className="rounded-xl border border-[#27272E] bg-[#16161B] p-4">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-[#A1A1AA]">
        {label}
      </p>
      <p className={`mt-1.5 font-mono text-xl font-bold tabular-nums ${accent}`}>{value}</p>
      {sub && <p className="mt-1 font-mono text-[10px] text-[#71717A]">{sub}</p>}
    </div>
  );
}

export default function AdminStudentProfilePage() {
  const { userId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') || 'overview';
  const activeTab = TABS.some((t) => t.id === rawTab) ? rawTab : 'overview';

  const setActiveTab = (tabId) => {
    setSearchParams(tabId === 'overview' ? {} : { tab: tabId }, { replace: true });
  };

  // Overview state
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState('');

  // XP History state
  const [xpData, setXpData] = useState(null);
  const [xpLoading, setXpLoading] = useState(false);
  const [xpError, setXpError] = useState('');
  const [xpPage, setXpPage] = useState(0);
  const [xpType, setXpType] = useState('ALL');
  const [xpSubject, setXpSubject] = useState('');
  const [xpFrom, setXpFrom] = useState('');
  const [xpTo, setXpTo] = useState('');

  // Coding Activity state
  const [codingData, setCodingData] = useState(null);
  const [codingLoading, setCodingLoading] = useState(false);
  const [codingError, setCodingError] = useState('');
  const [codingPage, setCodingPage] = useState(0);
  const [codingVerdict, setCodingVerdict] = useState('ALL');
  const [codingSubject, setCodingSubject] = useState('');
  const [codingLang, setCodingLang] = useState('');
  const [codingSearch, setCodingSearch] = useState('');
  const [codingFirstOnly, setCodingFirstOnly] = useState(false);

  // MCQ & Mock Tests state
  const [mcqData, setMcqData] = useState(null);
  const [mcqLoading, setMcqLoading] = useState(false);
  const [mcqError, setMcqError] = useState('');
  const [mcqPage, setMcqPage] = useState(0);
  const [mcqMode, setMcqMode] = useState('ALL');
  const [mcqStatus, setMcqStatus] = useState('ALL');
  const [mcqSubject, setMcqSubject] = useState('');
  const [mockData, setMockData] = useState(null);
  const [selectedAttempt, setSelectedAttempt] = useState(null);
  const [attemptLoading, setAttemptLoading] = useState(false);
  const [attemptError, setAttemptError] = useState('');

  // Subject Progress state
  const [subjectRows, setSubjectRows] = useState([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);
  const [subjectsError, setSubjectsError] = useState('');

  // Activity Timeline state
  const [timelineData, setTimelineData] = useState(null);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [timelineError, setTimelineError] = useState('');
  const [timelinePage, setTimelinePage] = useState(0);
  const [timelineCat, setTimelineCat] = useState('ALL');
  const [timelineFrom, setTimelineFrom] = useState('');
  const [timelineTo, setTimelineTo] = useState('');

  const [hoveredCell, setHoveredCell] = useState(null);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError('');
    try {
      const res = await fetchAdminStudentProfile(userId);
      setOverview(res);
    } catch (error) {
      setOverviewError(extractAdminErrorMessage(error, 'Unable to load student profile.'));
    } finally {
      setOverviewLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const loadXp = useCallback(async () => {
    setXpLoading(true);
    setXpError('');
    try {
      const params = { page: xpPage, size: 15 };
      if (xpType !== 'ALL') params.activityType = xpType;
      if (xpSubject) params.subjectSlug = xpSubject;
      if (xpFrom) params.from = xpFrom;
      if (xpTo) params.to = xpTo;
      setXpData(await fetchAdminStudentXpHistory(userId, params));
    } catch (error) {
      setXpError(extractAdminErrorMessage(error, 'Unable to load XP transaction history.'));
    } finally {
      setXpLoading(false);
    }
  }, [userId, xpPage, xpType, xpSubject, xpFrom, xpTo]);

  useEffect(() => {
    if (activeTab === 'xp') void loadXp();
  }, [activeTab, loadXp]);

  const loadCoding = useCallback(async () => {
    setCodingLoading(true);
    setCodingError('');
    try {
      const params = { page: codingPage, size: 15 };
      if (codingVerdict !== 'ALL') params.verdict = codingVerdict;
      if (codingSubject) params.subjectSlug = codingSubject;
      if (codingLang.trim()) params.language = codingLang.trim();
      if (codingSearch.trim()) params.search = codingSearch.trim();
      if (codingFirstOnly) params.firstSolveOnly = true;
      setCodingData(await fetchAdminStudentCodingActivity(userId, params));
    } catch (error) {
      setCodingError(extractAdminErrorMessage(error, 'Unable to load coding activity.'));
    } finally {
      setCodingLoading(false);
    }
  }, [userId, codingPage, codingVerdict, codingSubject, codingLang, codingSearch, codingFirstOnly]);

  useEffect(() => {
    if (activeTab === 'coding') void loadCoding();
  }, [activeTab, loadCoding]);

  const loadMcq = useCallback(async () => {
    setMcqLoading(true);
    setMcqError('');
    try {
      const params = { page: mcqPage, size: 15 };
      if (mcqMode !== 'ALL') params.mode = mcqMode;
      if (mcqStatus !== 'ALL') params.status = mcqStatus;
      if (mcqSubject) params.subjectSlug = mcqSubject;
      const [hist, mocks] = await Promise.all([
        fetchAdminStudentMcqHistory(userId, params),
        fetchAdminStudentMockTests(userId, { page: 0, size: 10 }),
      ]);
      setMcqData(hist);
      setMockData(mocks);
    } catch (error) {
      setMcqError(extractAdminErrorMessage(error, 'Unable to load MCQ history.'));
    } finally {
      setMcqLoading(false);
    }
  }, [userId, mcqPage, mcqMode, mcqStatus, mcqSubject]);

  useEffect(() => {
    if (activeTab === 'mcq') void loadMcq();
  }, [activeTab, loadMcq]);

  const loadSubjects = useCallback(async () => {
    setSubjectsLoading(true);
    setSubjectsError('');
    try {
      setSubjectRows(await fetchAdminStudentSubjectProgress(userId));
    } catch (error) {
      setSubjectsError(extractAdminErrorMessage(error, 'Unable to load subject progress.'));
    } finally {
      setSubjectsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (activeTab === 'subjects') void loadSubjects();
  }, [activeTab, loadSubjects]);

  const loadTimeline = useCallback(async () => {
    setTimelineLoading(true);
    setTimelineError('');
    try {
      const params = { page: timelinePage, size: 20 };
      if (timelineCat !== 'ALL') params.category = timelineCat;
      if (timelineFrom) params.from = timelineFrom;
      if (timelineTo) params.to = timelineTo;
      setTimelineData(await fetchAdminStudentActivity(userId, params));
    } catch (error) {
      setTimelineError(extractAdminErrorMessage(error, 'Unable to load activity timeline.'));
    } finally {
      setTimelineLoading(false);
    }
  }, [userId, timelinePage, timelineCat, timelineFrom, timelineTo]);

  useEffect(() => {
    if (activeTab === 'activity') void loadTimeline();
  }, [activeTab, loadTimeline]);

  const handleInspectAttempt = async (attemptId) => {
    setAttemptLoading(true);
    setAttemptError('');
    setSelectedAttempt(null);
    try {
      setSelectedAttempt(await fetchAdminStudentMcqAttemptDetail(userId, attemptId));
    } catch (error) {
      setAttemptError(extractAdminErrorMessage(error, 'Unable to load MCQ attempt details.'));
    } finally {
      setAttemptLoading(false);
    }
  };

  const subjectOptions = useMemo(() => {
    const list = overview?.subjectProgress || [];
    return list.map((s) => ({ slug: s.subjectSlug, name: s.subjectName }));
  }, [overview]);

  const heatmap = useMemo(
    () => buildActivityHeatmap(overview?.heatmapSubmissions || [], 12),
    [overview],
  );
  const streakDays = useMemo(
    () => computeCurrentStreakDays(overview?.heatmapSubmissions || []),
    [overview],
  );
  const milestones = useMemo(
    () =>
      overview
        ? computeEarnedMilestones({
            totalSubmissions: overview.totalCodingSubmissions,
            solvedCount: overview.totalSolvedCodingProblems,
            totalXp: overview.totalXp,
            accuracyPercent: overview.codingAccuracyPercent,
            subjectProgress: overview.subjectProgress,
          })
        : [],
    [overview],
  );
  const levelInfo = computeLevelInfo(overview?.totalXp ?? 0);

  return (
    <div className="space-y-6 pb-10">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/users"
          className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#27272E] bg-[#16161B] px-3.5 py-1.5 text-xs font-medium text-[#FAF7F2] transition-colors hover:border-[#D95D24]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to User Management</span>
        </Link>

        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272E] bg-[#16161B] px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#A1A1AA]">
          <Lock className="h-3 w-3 text-[#D95D24]" aria-hidden="true" />
          Read-Only Admin Inspection
        </span>
      </div>

      {/* Student Identity Header */}
      {overviewLoading ? (
        <LoadingSkeleton rows={3} />
      ) : overviewError ? (
        <ErrorBanner message={overviewError} onRetry={loadOverview} />
      ) : overview ? (
        <>
          <section className="rounded-2xl border border-[#27272E] bg-[#16161B] p-5 sm:p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#D95D24]/40 bg-[#D95D24]/15 font-display text-lg font-bold text-[#FDBA74]">
                  {getInitials(overview.fullName)}
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#FAF7F2]">
                      {overview.fullName}
                    </h1>
                    <span className="rounded bg-[#222229] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#A1A1AA]">
                      {overview.role}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        overview.active
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {overview.accountStatusLabel}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-[#A1A1AA]">
                    @{overview.username} · {overview.email} · ID #{overview.id}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 font-mono text-[11px] text-[#71717A]">
                    <span>Joined: {formatAdminDate(overview.createdAt)}</span>
                    <span>
                      Last session token:{' '}
                      {overview.lastSessionAt ? formatAdminDate(overview.lastSessionAt) : 'Not recorded'}
                    </span>
                    <span>
                      Last learning activity:{' '}
                      {overview.lastActivityAt ? formatAdminDate(overview.lastActivityAt) : 'No activity yet'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <div className="rounded-xl border border-[#D95D24]/40 bg-[#0F0F12] px-4 py-2.5 text-right">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                    Level {levelInfo.level} · Balance
                  </p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#FDBA74]">
                    {overview.totalXp} XP
                  </p>
                  <p className="font-mono text-[10px] text-[#71717A]">
                    {overview.totalXp % 500}/500 to Level {levelInfo.level + 1}
                  </p>
                </div>
                <div className="rounded-xl border border-[#27272E] bg-[#0F0F12] px-4 py-2.5 text-center">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#A1A1AA]">Rank</p>
                  <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-xl font-bold tabular-nums text-[#FAF7F2]">
                    <Trophy className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
                    {overview.leaderboardRank ? `#${overview.leaderboardRank}` : '--'}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Navigation Tabs */}
          <nav
            role="tablist"
            aria-label="Student profile inspection tabs"
            className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto border-b border-[#27272E] pb-3 sm:flex-wrap sm:overflow-visible"
          >
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(id)}
                  className={[
                    'inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors',
                    active
                      ? 'border-[#D95D24] bg-[#D95D24] text-white'
                      : 'border-[#27272E] bg-[#16161B] text-[#A1A1AA] hover:border-[#D95D24]/60 hover:text-[#FAF7F2]',
                  ].join(' ')}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {overview.unattributedXpDelta !== 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  <p>
                    XP reconciliation notice: balance is <strong>{overview.totalXp} XP</strong>, while
                    verified solve/ledger records sum to <strong>{overview.accountedTotalXp} XP</strong>{' '}
                    (delta: <strong>{overview.unattributedXpDelta > 0 ? '+' : ''}{overview.unattributedXpDelta} XP</strong>).
                    Historical balances are never altered or fabricated.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  label="Total XP"
                  value={`${overview.totalXp} XP`}
                  sub={`Coding ${overview.codingXp} · MCQ ${overview.mcqXp} · SQL ${overview.sqlXp}`}
                  accent="text-[#FDBA74]"
                />
                <StatCard
                  label="Coding Solved"
                  value={overview.totalSolvedCodingProblems}
                  sub={`${overview.acceptedCodingSubmissions} AC / ${overview.failedCodingSubmissions} failed (${formatAccuracy(overview.codingAccuracyPercent)})`}
                  accent="text-emerald-400"
                />
                <StatCard
                  label="Total Submissions"
                  value={overview.totalCodingSubmissions}
                  sub={`Unique solves counted separately`}
                />
                <StatCard
                  label="Subjects Practiced"
                  value={overview.subjectsPracticedCount}
                  sub={`${overview.totalRecordedActivityCount} recorded events`}
                />
                <StatCard
                  label="MCQ Practice"
                  value={overview.totalMcqPracticeAttempts}
                  sub={`${overview.mcqSolvedQuestions} unique MCQs solved`}
                />
                <StatCard
                  label="MCQ Quizzes"
                  value={`${overview.completedMcqQuizzes} / ${overview.totalMcqQuizAttempts}`}
                  sub={`Completed / started · Avg ${formatAccuracy(overview.averageMcqQuizScorePercent)}`}
                />
                <StatCard
                  label="MCQ Accuracy"
                  value={formatAccuracy(overview.mcqAccuracyPercent)}
                  sub={`${overview.mcqAttemptedAnswers} submitted answers`}
                />
                <StatCard
                  label="Mock Tests"
                  value="N/A"
                  sub="Not implemented yet"
                  accent="text-[#A1A1AA]"
                />
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Subject Mastery */}
                <div className="space-y-4 rounded-2xl border border-[#27272E] bg-[#16161B] p-5 lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-[#FAF7F2]">
                      Subject Progress Snapshot
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('subjects')}
                      className="font-mono text-[11px] font-medium text-[#FDBA74] hover:underline"
                    >
                      Detailed view →
                    </button>
                  </div>
                  <div className="space-y-3">
                    {(overview.subjectProgress || []).map((s) => {
                      const pct =
                        s.totalProblems > 0
                          ? Math.min(100, Math.round((s.solvedCount * 100) / s.totalProblems))
                          : 0;
                      return (
                        <div key={s.subjectSlug}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#FAF7F2]">{s.subjectName}</span>
                            <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                              {s.totalProblems > 0
                                ? `${s.solvedCount}/${s.totalProblems} (${pct}%)`
                                : 'No coding problems'}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#27272E]">
                            <div
                              className="h-full rounded-full bg-[#D95D24]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Difficulty, SQL & Milestones */}
                <div className="space-y-4 lg:col-span-5">
                  <div className="rounded-2xl border border-[#27272E] bg-[#16161B] p-5">
                    <h2 className="font-display text-base font-bold text-[#FAF7F2]">
                      Difficulty Breakdown
                    </h2>
                    <div className="mt-3 grid grid-cols-3 gap-2.5 text-center">
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                        <p className="font-mono text-lg font-bold tabular-nums text-emerald-300">
                          {overview.difficultyBreakdown?.easy ?? 0}
                        </p>
                        <p className="font-mono text-[10px] uppercase text-emerald-200/80">Easy</p>
                      </div>
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                        <p className="font-mono text-lg font-bold tabular-nums text-amber-300">
                          {overview.difficultyBreakdown?.medium ?? 0}
                        </p>
                        <p className="font-mono text-[10px] uppercase text-amber-200/80">Medium</p>
                      </div>
                      <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
                        <p className="font-mono text-lg font-bold tabular-nums text-rose-300">
                          {overview.difficultyBreakdown?.hard ?? 0}
                        </p>
                        <p className="font-mono text-[10px] uppercase text-rose-200/80">Hard</p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#27272E] bg-[#16161B] p-5">
                    <div className="flex items-center gap-2">
                      <Database className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
                      <h2 className="font-display text-base font-bold text-[#FAF7F2]">SQL Progress</h2>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono text-xs">
                      <div className="rounded-lg border border-[#27272E] bg-[#0F0F12] p-2.5">
                        <p className="text-base font-bold text-[#FAF7F2]">{overview.sqlSolvedCount}</p>
                        <p className="text-[10px] text-[#71717A]">Solved</p>
                      </div>
                      <div className="rounded-lg border border-[#27272E] bg-[#0F0F12] p-2.5">
                        <p className="text-base font-bold text-[#FAF7F2]">{overview.sqlSubmissionCount}</p>
                        <p className="text-[10px] text-[#71717A]">Subs</p>
                      </div>
                      <div className="rounded-lg border border-[#27272E] bg-[#0F0F12] p-2.5">
                        <p className="text-base font-bold text-[#FDBA74]">{overview.sqlXp} XP</p>
                        <p className="text-[10px] text-[#71717A]">{formatAccuracy(overview.sqlAccuracyPercent)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#27272E] bg-[#16161B] p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="font-display text-base font-bold text-[#FAF7F2]">Milestones</h2>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#FDBA74]">
                        <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                        Streak {streakDays}d
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {milestones.map((m) => (
                        <span
                          key={m.id}
                          title={m.description}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] ${
                            m.unlocked
                              ? 'border-[#D95D24]/60 bg-[#D95D24]/10 text-[#FDBA74]'
                              : 'border-[#27272E] bg-[#0F0F12] text-[#71717A]'
                          }`}
                        >
                          {m.unlocked ? (
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Lock className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{m.label}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 12-week Coding Activity Heatmap (same logic as Student Profile) */}
              <div className="rounded-2xl border border-[#27272E] bg-[#16161B] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#FAF7F2]">
                      Daily Coding Activity (Last 12 Weeks)
                    </h2>
                    <p className="mt-0.5 font-mono text-[11px] text-[#A1A1AA]">
                      {heatmap.totalActivityCount} submissions across {heatmap.activeDaysCount} active days
                      (computed from up to 50 most recent submissions, matching the Student Profile page)
                    </p>
                  </div>
                </div>
                <div className="mt-4 overflow-x-auto pb-1">
                  <div className="inline-flex gap-1.5">
                    {heatmap.columns.map((week, wIdx) => (
                      <div key={wIdx} className="flex flex-col gap-1.5">
                        {week.map((cell) =>
                          cell.isFuture ? (
                            <span key={cell.dateKey} className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <button
                              key={cell.dateKey}
                              type="button"
                              onMouseEnter={() => setHoveredCell(cell)}
                              onMouseLeave={() => setHoveredCell(null)}
                              aria-label={`${cell.label}: ${cell.count} submissions`}
                              className="h-3.5 w-3.5 rounded-[3px] border border-white/10"
                              style={{
                                backgroundColor: cell.count === 0 ? '#27272E' : cell.color,
                              }}
                            />
                          ),
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                <p className="mt-2 min-h-[16px] font-mono text-[11px] text-[#71717A]">
                  {hoveredCell
                    ? `${hoveredCell.label} · ${hoveredCell.count} submissions`
                    : 'Hover a square to inspect daily coding submissions.'}
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: XP HISTORY */}
          {activeTab === 'xp' && (
            <div className="space-y-5">
              {xpError && <ErrorBanner message={xpError} onRetry={loadXp} />}
              {xpData && (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <StatCard label="Account Balance" value={`${xpData.userBalanceXp} XP`} accent="text-[#FDBA74]" />
                    <StatCard label="Live Ledger XP" value={`${xpData.liveLedgerXp} XP`} sub="V17 xp_transactions" accent="text-emerald-400" />
                    <StatCard label="Verified Historical" value={`${xpData.verifiedHistoricalXp} XP`} sub="Pre-V17 solve tables" />
                    <StatCard
                      label="Unattributed Delta"
                      value={`${xpData.unattributedXpDelta} XP`}
                      accent={xpData.unattributedXpDelta === 0 ? 'text-emerald-400' : 'text-amber-300'}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-[#27272E] bg-[#16161B] p-4">
                      <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                        XP by Activity Type
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(xpData.xpByActivityType || {}).length === 0 ? (
                          <span className="text-xs text-[#71717A]">No XP transactions recorded yet.</span>
                        ) : (
                          Object.entries(xpData.xpByActivityType).map(([k, v]) => (
                            <span key={k} className="rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 font-mono text-[11px] text-[#FAF7F2]">
                              {k}: <strong className="text-[#FDBA74]">{v >= 0 ? `+${v}` : v} XP</strong>
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#27272E] bg-[#16161B] p-4">
                      <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                        XP by Subject
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(xpData.xpBySubject || {}).length === 0 ? (
                          <span className="text-xs text-[#71717A]">No subject XP recorded yet.</span>
                        ) : (
                          Object.entries(xpData.xpBySubject).map(([k, v]) => (
                            <span key={k} className="rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 font-mono text-[11px] text-[#FAF7F2]">
                              {k}: <strong className="text-[#FDBA74]">{v >= 0 ? `+${v}` : v} XP</strong>
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#27272E] bg-[#16161B] p-4 sm:grid-cols-4">
                <select
                  aria-label="Filter XP by activity type"
                  value={xpType}
                  onChange={(e) => { setXpType(e.target.value); setXpPage(0); }}
                  className="min-h-[38px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-2.5 text-xs text-[#FAF7F2]"
                >
                  {XP_ACTIVITY_TYPES.map((t) => (
                    <option key={t} value={t}>{t === 'ALL' ? 'All Activity Types' : t}</option>
                  ))}
                </select>
                <select
                  aria-label="Filter XP by subject"
                  value={xpSubject}
                  onChange={(e) => { setXpSubject(e.target.value); setXpPage(0); }}
                  className="min-h-[38px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-2.5 text-xs text-[#FAF7F2]"
                >
                  <option value="">All Subjects</option>
                  {subjectOptions.map((s) => (
                    <option key={s.slug} value={s.slug}>{s.name}</option>
                  ))}
                </select>
                <input
                  type="date"
                  aria-label="XP from date"
                  value={xpFrom}
                  onChange={(e) => { setXpFrom(e.target.value); setXpPage(0); }}
                  className="min-h-[38px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-2.5 text-xs text-[#FAF7F2]"
                />
                <input
                  type="date"
                  aria-label="XP to date"
                  value={xpTo}
                  onChange={(e) => { setXpTo(e.target.value); setXpPage(0); }}
                  className="min-h-[38px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-2.5 text-xs text-[#FAF7F2]"
                />
              </div>

              {xpLoading ? (
                <LoadingSkeleton rows={5} />
              ) : (
                <div className="overflow-hidden rounded-xl border border-[#27272E] bg-[#16161B]">
                  {!xpData?.items?.length ? (
                    <p className="p-8 text-center text-xs text-[#A1A1AA]">
                      No XP records match your filters.
                    </p>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#27272E] bg-[#0F0F12]/50 font-mono text-[10px] uppercase text-[#A1A1AA]">
                              <th className="px-4 py-3">Date & Time</th>
                              <th className="px-4 py-3">Activity / Reason</th>
                              <th className="px-4 py-3">Subject</th>
                              <th className="px-4 py-3">Origin / Ref</th>
                              <th className="px-4 py-3 text-right">XP</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#27272E]">
                            {xpData.items.map((row) => (
                              <tr key={row.entryKey} className="hover:bg-[#1D1D24]/60">
                                <td className="px-4 py-3 font-mono text-[11px] text-[#A1A1AA]">
                                  {formatAdminDate(row.createdAt)}
                                </td>
                                <td className="px-4 py-3">
                                  <p className="font-medium text-[#FAF7F2]">{row.reason}</p>
                                  <p className="font-mono text-[10px] text-[#71717A]">
                                    {row.activityType}
                                    {row.relatedTitle ? ` · ${row.relatedTitle}` : ''}
                                  </p>
                                  {row.hintsUsed != null && row.originalXp != null && (
                                    <p className="mt-0.5 font-mono text-[10px] text-[#FDBA74]">
                                      Original {row.originalXp} XP · {row.hintsUsed}{' '}
                                      {row.hintsUsed === 1 ? 'hint' : 'hints'} ·{' '}
                                      {Math.round(Number(row.xpMultiplier ?? 1) * 100)}%
                                      {row.rewardPolicyVersion ? ` (${row.rewardPolicyVersion})` : ''}
                                    </p>
                                  )}
                                </td>
                                <td className="px-4 py-3 font-mono text-[11px] text-[#E4E4E7]">
                                  {row.subjectName || '--'}
                                </td>
                                <td className="px-4 py-3 font-mono text-[10px]">
                                  <span
                                    className={`rounded px-2 py-0.5 font-semibold ${
                                      row.origin === 'LIVE_LEDGER'
                                        ? 'bg-emerald-500/15 text-emerald-300'
                                        : 'bg-sky-500/15 text-sky-300'
                                    }`}
                                  >
                                    {row.origin === 'LIVE_LEDGER' ? 'LIVE LEDGER' : 'HISTORICAL SOURCE'}
                                  </span>
                                  <span className="ml-1.5 text-[#71717A]">
                                    {row.sourceType}#{row.sourceRefId}
                                  </span>
                                </td>
                                <td
                                  className={`px-4 py-3 text-right font-mono text-sm font-bold tabular-nums ${
                                    row.xpAmount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {row.xpAmount >= 0 ? `+${row.xpAmount}` : row.xpAmount}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <PaginationBar
                        page={xpData.page}
                        totalPages={xpData.totalPages}
                        totalElements={xpData.totalElements}
                        hasPrevious={xpData.hasPrevious}
                        hasNext={xpData.hasNext}
                        onPage={setXpPage}
                      />
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CODING ACTIVITY */}
          {activeTab === 'coding' && (
            <div className="space-y-4">
              {codingError && <ErrorBanner message={codingError} onRetry={loadCoding} />}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#27272E] bg-[#16161B] p-4 sm:grid-cols-5">
                <div className="relative sm:col-span-2">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" aria-hidden="true" />
                  <input
                    type="search"
                    value={codingSearch}
                    onChange={(e) => { setCodingSearch(e.target.value); setCodingPage(0); }}
                    placeholder="Search problem title or slug..."
                    aria-label="Search coding submissions"
                    className="min-h-[38px] w-full rounded-lg border border-[#27272E] bg-[#0F0F12] pr-3 pl-9 text-xs text-[#FAF7F2]"
                  />
                </div>
                <select
                  aria-label="Filter by verdict"
                  value={codingVerdict}
                  onChange={(e) => { setCodingVerdict(e.target.value); setCodingPage(0); }}
                  className="min-h-[38px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-2.5 text-xs text-[#FAF7F2]"
                >
                  {VERDICT_FILTER_OPTIONS.map((v) => (
                    <option key={v} value={v}>{v === 'ALL' ? 'All Verdicts' : getVerdictMeta(v).label}</option>
                  ))}
                </select>
                <select
                  aria-label="Filter coding by subject"
                  value={codingSubject}
                  onChange={(e) => { setCodingSubject(e.target.value); setCodingPage(0); }}
                  className="min-h-[38px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-2.5 text-xs text-[#FAF7F2]"
                >
                  <option value="">All Subjects</option>
                  {subjectOptions.map((s) => (
                    <option key={s.slug} value={s.slug}>{s.name}</option>
                  ))}
                </select>
                <label className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#27272E] bg-[#0F0F12] px-3 text-xs text-[#FAF7F2]">
                  <input
                    type="checkbox"
                    checked={codingFirstOnly}
                    onChange={(e) => { setCodingFirstOnly(e.target.checked); setCodingPage(0); }}
                  />
                  <span>First solves only</span>
                </label>
              </div>
              <div className="flex items-center justify-between px-1 text-[11px] font-mono text-[#71717A]">
                <span>Language filter:</span>
                <input
                  type="text"
                  value={codingLang}
                  onChange={(e) => { setCodingLang(e.target.value); setCodingPage(0); }}
                  placeholder="e.g. java, cpp, python"
                  aria-label="Filter by programming language"
                  className="w-44 rounded border border-[#27272E] bg-[#16161B] px-2.5 py-1 text-xs text-[#FAF7F2]"
                />
              </div>

              {codingLoading ? (
                <LoadingSkeleton rows={5} />
              ) : (
                <div className="overflow-hidden rounded-xl border border-[#27272E] bg-[#16161B]">
                  {!codingData?.items?.length ? (
                    <p className="p-8 text-center text-xs text-[#A1A1AA]">No coding submissions found.</p>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#27272E] bg-[#0F0F12]/50 font-mono text-[10px] uppercase text-[#A1A1AA]">
                              <th className="px-4 py-3">Problem</th>
                              <th className="px-3 py-3">Subject / Diff</th>
                              <th className="px-3 py-3">Lang</th>
                              <th className="px-3 py-3">Status</th>
                              <th className="px-3 py-3">Test Cases</th>
                              <th className="px-3 py-3 text-right">XP</th>
                              <th className="px-4 py-3 text-right">Submitted</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#27272E]">
                            {codingData.items.map((sub) => (
                              <tr key={sub.id} className="hover:bg-[#1D1D24]/60">
                                <td className="px-4 py-3">
                                  <Link
                                    to={`/workspace/${encodeURIComponent(sub.problemSlug)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 font-display text-sm font-semibold text-[#FAF7F2] hover:text-[#FDBA74]"
                                  >
                                    <span>{sub.problemTitle}</span>
                                    <ExternalLink className="h-3 w-3 text-[#71717A]" aria-hidden="true" />
                                  </Link>
                                  <p className="font-mono text-[10px] text-[#71717A]">
                                    {sub.problemSlug} · #{sub.problemId}
                                    {sub.firstAcceptedSolve && (
                                      <span className="ml-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                                        FIRST SOLVE
                                      </span>
                                    )}
                                  </p>
                                </td>
                                <td className="px-3 py-3 font-mono text-[11px]">
                                  <p className="text-[#E4E4E7]">{sub.subjectName}</p>
                                  <p className="text-[10px] text-[#71717A]">{sub.difficulty}</p>
                                </td>
                                <td className="px-3 py-3 font-mono text-[11px] text-[#A1A1AA]">{sub.language}</td>
                                <td className="px-3 py-3 font-mono text-[11px]">
                                  <span className="rounded border border-[#27272E] bg-[#0F0F12] px-2 py-0.5 text-[#FAF7F2]">
                                    {sub.verdict}
                                  </span>
                                </td>
                                <td className="px-3 py-3 font-mono text-[11px] text-[#71717A]">
                                  {sub.testCaseCountsRecorded
                                    ? `${sub.passedTestCases}/${sub.totalTestCases}`
                                    : 'Not recorded'}
                                </td>
                                <td className="px-3 py-3 text-right font-mono font-bold text-emerald-400">
                                  {sub.xpAwarded > 0 ? `+${sub.xpAwarded}` : '--'}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-[11px] text-[#A1A1AA]">
                                  {formatAdminDate(sub.createdAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <PaginationBar
                        page={codingData.page}
                        totalPages={codingData.totalPages}
                        totalElements={codingData.totalElements}
                        hasPrevious={codingData.hasPrevious}
                        hasNext={codingData.hasNext}
                        onPage={setCodingPage}
                      />
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MCQ & MOCK TESTS */}
          {activeTab === 'mcq' && (
            <div className="space-y-5">
              {mcqError && <ErrorBanner message={mcqError} onRetry={loadMcq} />}

              <div className="rounded-xl border border-[#27272E] bg-[#16161B] p-4 text-xs text-[#A1A1AA]">
                <p className="font-semibold text-[#FAF7F2]">Dedicated Mock Tests Status</p>
                <p className="mt-1">
                  {mockData?.message ||
                    'Dedicated mock test sessions are not yet implemented in CodeArena. Multi-question quiz attempts appear below under mode QUIZ.'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#27272E] bg-[#16161B] p-4 sm:grid-cols-3">
                <select
                  aria-label="Filter MCQ mode"
                  value={mcqMode}
                  onChange={(e) => { setMcqMode(e.target.value); setMcqPage(0); }}
                  className="min-h-[38px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-2.5 text-xs text-[#FAF7F2]"
                >
                  <option value="ALL">All Modes (Practice + Quizzes)</option>
                  <option value="PRACTICE">Individual Practice Only</option>
                  <option value="QUIZ">Multi-Question Quizzes Only</option>
                </select>
                <select
                  aria-label="Filter MCQ status"
                  value={mcqStatus}
                  onChange={(e) => { setMcqStatus(e.target.value); setMcqPage(0); }}
                  className="min-h-[38px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-2.5 text-xs text-[#FAF7F2]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="IN_PROGRESS">In Progress</option>
                </select>
                <select
                  aria-label="Filter MCQ by subject"
                  value={mcqSubject}
                  onChange={(e) => { setMcqSubject(e.target.value); setMcqPage(0); }}
                  className="min-h-[38px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-2.5 text-xs text-[#FAF7F2]"
                >
                  <option value="">All Subjects</option>
                  {subjectOptions.map((s) => (
                    <option key={s.slug} value={s.slug}>{s.name}</option>
                  ))}
                </select>
              </div>

              {attemptError && <ErrorBanner message={attemptError} />}
              {(attemptLoading || selectedAttempt) && (
                <div className="space-y-4 rounded-xl border border-[#D95D24]/40 bg-[#16161B] p-5">
                  <div className="flex items-start justify-between gap-3 border-b border-[#27272E] pb-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#FAF7F2]">
                        {selectedAttempt?.title || 'Loading attempt...'}
                      </h3>
                      {selectedAttempt && (
                        <p className="mt-0.5 font-mono text-[11px] text-[#A1A1AA]">
                          {selectedAttempt.mode} · {selectedAttempt.status} · Score{' '}
                          {selectedAttempt.marksObtained}/{selectedAttempt.maxMarks} ({selectedAttempt.scorePercent}%) ·{' '}
                          +{selectedAttempt.xpAwarded} XP · Duration {formatDuration(selectedAttempt.durationSeconds)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedAttempt(null)}
                      aria-label="Close attempt detail"
                      className="rounded p-1 text-[#A1A1AA] hover:text-white"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  {selectedAttempt?.answerKeysRedacted && (
                    <p className="rounded border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                      This attempt is still in progress. Correct answers and explanations are strictly redacted until submission.
                    </p>
                  )}
                  {selectedAttempt && (
                    <div className="space-y-3">
                      {selectedAttempt.questions.map((q, idx) => (
                        <div key={q.questionId} className="rounded-lg border border-[#27272E] bg-[#0F0F12] p-3.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-medium text-[#FAF7F2]">
                              Q{idx + 1}. {q.questionText}
                            </p>
                            {q.correct === true && (
                              <span className="shrink-0 rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                                CORRECT
                              </span>
                            )}
                            {q.correct === false && q.selectedOption != null && (
                              <span className="shrink-0 rounded bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] text-rose-300">
                                INCORRECT
                              </span>
                            )}
                            {q.selectedOption == null && (
                              <span className="shrink-0 rounded bg-[#27272E] px-2 py-0.5 font-mono text-[10px] text-[#A1A1AA]">
                                UNANSWERED
                              </span>
                            )}
                          </div>
                          <p className="mt-2 font-mono text-[11px] text-[#A1A1AA]">
                            Selected: <strong className="text-[#FAF7F2]">{q.selectedOption || '--'}</strong>
                            {q.correctOption && (
                              <>
                                {' '}· Correct: <strong className="text-emerald-300">{q.correctOption}</strong>
                              </>
                            )}
                          </p>
                          {q.explanation && (
                            <p className="mt-1.5 text-[11px] text-[#A1A1AA]">Explanation: {q.explanation}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {mcqLoading ? (
                <LoadingSkeleton rows={5} />
              ) : (
                <div className="overflow-hidden rounded-xl border border-[#27272E] bg-[#16161B]">
                  {!mcqData?.items?.length ? (
                    <p className="p-8 text-center text-xs text-[#A1A1AA]">No MCQ practice or quiz attempts recorded.</p>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#27272E] bg-[#0F0F12]/50 font-mono text-[10px] uppercase text-[#A1A1AA]">
                              <th className="px-4 py-3">Attempt</th>
                              <th className="px-3 py-3">Mode / Status</th>
                              <th className="px-3 py-3">C / W / U</th>
                              <th className="px-3 py-3">Score</th>
                              <th className="px-3 py-3">XP</th>
                              <th className="px-3 py-3">Duration</th>
                              <th className="px-3 py-3">Date</th>
                              <th className="px-4 py-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#27272E]">
                            {mcqData.items.map((a) => (
                              <tr key={a.attemptId} className="hover:bg-[#1D1D24]/60">
                                <td className="px-4 py-3">
                                  <p className="font-medium text-[#FAF7F2]">{a.title}</p>
                                  <p className="font-mono text-[10px] text-[#71717A]">{a.totalQuestions} questions</p>
                                </td>
                                <td className="px-3 py-3 font-mono text-[10px]">
                                  <span className="rounded bg-[#222229] px-1.5 py-0.5 text-[#E4E4E7]">{a.mode}</span>
                                  <span
                                    className={`ml-1.5 rounded px-1.5 py-0.5 ${
                                      a.status === 'COMPLETED'
                                        ? 'bg-emerald-500/15 text-emerald-300'
                                        : 'bg-amber-500/15 text-amber-300'
                                    }`}
                                  >
                                    {a.status}
                                  </span>
                                </td>
                                <td className="px-3 py-3 font-mono text-[11px] tabular-nums text-[#E4E4E7]">
                                  {a.correctCount} / {a.answeredIncorrectCount} / {a.unansweredCount}
                                </td>
                                <td className="px-3 py-3 font-mono text-[11px] tabular-nums text-[#FAF7F2]">
                                  {a.marksObtained}/{a.maxMarks} ({a.scorePercent}%)
                                </td>
                                <td className="px-3 py-3 font-mono text-[11px] font-semibold text-[#FDBA74]">
                                  {a.xpAwarded > 0 ? `+${a.xpAwarded}` : '0'}
                                </td>
                                <td className="px-3 py-3 font-mono text-[11px] text-[#A1A1AA]">
                                  {formatDuration(a.durationSeconds)}
                                </td>
                                <td className="px-3 py-3 font-mono text-[11px] text-[#A1A1AA]">
                                  {formatAdminDate(a.submittedAt || a.startedAt)}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleInspectAttempt(a.attemptId)}
                                    className="inline-flex items-center gap-1 rounded border border-[#27272E] bg-[#0F0F12] px-2.5 py-1 text-[11px] text-[#FAF7F2] hover:border-[#D95D24]"
                                  >
                                    <Eye className="h-3 w-3" aria-hidden="true" />
                                    <span>Inspect</span>
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <PaginationBar
                        page={mcqData.page}
                        totalPages={mcqData.totalPages}
                        totalElements={mcqData.totalElements}
                        hasPrevious={mcqData.hasPrevious}
                        hasNext={mcqData.hasNext}
                        onPage={setMcqPage}
                      />
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: SUBJECT PROGRESS */}
          {activeTab === 'subjects' && (
            <div className="space-y-4">
              {subjectsError && <ErrorBanner message={subjectsError} onRetry={loadSubjects} />}
              {subjectsLoading ? (
                <LoadingSkeleton rows={6} />
              ) : (
                <div className="overflow-hidden rounded-xl border border-[#27272E] bg-[#16161B]">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[860px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#27272E] bg-[#0F0F12]/50 font-mono text-[10px] uppercase text-[#A1A1AA]">
                          <th className="px-4 py-3">Subject</th>
                          <th className="px-3 py-3">Coding Progress</th>
                          <th className="px-3 py-3">Submissions (AC/Tot)</th>
                          <th className="px-3 py-3">MCQ (Ans/Sol/Quiz)</th>
                          <th className="px-3 py-3">SQL (Sol/Sub)</th>
                          <th className="px-3 py-3 text-right">XP Earned</th>
                          <th className="px-4 py-3 text-right">Last Activity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#27272E]">
                        {subjectRows.map((s) => (
                          <tr key={s.subjectSlug} className="hover:bg-[#1D1D24]/60">
                            <td className="px-4 py-3.5 font-display text-sm font-semibold text-[#FAF7F2]">
                              {s.subjectName}
                            </td>
                            <td className="px-3 py-3.5">
                              {s.codingProgressPercent == null ? (
                                <span className="font-mono text-[11px] text-[#71717A]">N/A</span>
                              ) : (
                                <div className="w-40">
                                  <div className="flex justify-between font-mono text-[11px] text-[#E4E4E7]">
                                    <span>{s.uniqueProblemsSolved}/{s.totalProblemsAvailable}</span>
                                    <span>{s.codingProgressPercent}%</span>
                                  </div>
                                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#27272E]">
                                    <div
                                      className="h-full rounded-full bg-[#D95D24]"
                                      style={{ width: `${s.codingProgressPercent}%` }}
                                    />
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-3.5 font-mono text-[11px] tabular-nums text-[#E4E4E7]">
                              {s.acceptedSubmissions} / {s.totalSubmissions}
                            </td>
                            <td className="px-3 py-3.5 font-mono text-[11px] tabular-nums text-[#E4E4E7]">
                              {s.mcqAttemptedAnswers} / {s.mcqSolvedQuestions} / {s.mcqCompletedQuizzes}
                            </td>
                            <td className="px-3 py-3.5 font-mono text-[11px] tabular-nums text-[#E4E4E7]">
                              {s.sqlSolvedCount} / {s.sqlSubmissions}
                            </td>
                            <td className="px-3 py-3.5 text-right font-mono">
                              <span className="font-bold text-[#FDBA74]">{s.totalXpFromSubject} XP</span>
                              <p className="text-[10px] text-[#71717A]">
                                C:{s.codingXp} M:{s.mcqXp} S:{s.sqlXp}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-right font-mono text-[11px] text-[#A1A1AA]">
                              {s.lastActivityAt ? formatAdminDate(s.lastActivityAt) : '--'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: ACTIVITY TIMELINE */}
          {activeTab === 'activity' && (
            <div className="space-y-4">
              {timelineError && <ErrorBanner message={timelineError} onRetry={loadTimeline} />}
              <div className="space-y-3 rounded-xl border border-[#27272E] bg-[#16161B] p-4">
                <div className="flex flex-wrap gap-1.5">
                  {TIMELINE_CATEGORIES.map((c) => {
                    const active = timelineCat === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => { setTimelineCat(c.id); setTimelinePage(0); }}
                        className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] transition-colors ${
                          active
                            ? 'border-[#D95D24] bg-[#D95D24] text-white'
                            : 'border-[#27272E] bg-[#0F0F12] text-[#A1A1AA] hover:text-[#FAF7F2]'
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-3">
                  <input
                    type="date"
                    aria-label="Activity from date"
                    value={timelineFrom}
                    onChange={(e) => { setTimelineFrom(e.target.value); setTimelinePage(0); }}
                    className="min-h-[36px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-2.5 text-xs text-[#FAF7F2]"
                  />
                  <input
                    type="date"
                    aria-label="Activity to date"
                    value={timelineTo}
                    onChange={(e) => { setTimelineTo(e.target.value); setTimelinePage(0); }}
                    className="min-h-[36px] rounded-lg border border-[#27272E] bg-[#0F0F12] px-2.5 text-xs text-[#FAF7F2]"
                  />
                </div>
              </div>

              {timelineData?.windowTruncated && (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  Showing events within the latest {timelineData.windowCap}-record window per category for fast performance. Narrow the date range to inspect older events.
                </p>
              )}

              {timelineLoading ? (
                <LoadingSkeleton rows={6} />
              ) : !timelineData?.items?.length ? (
                <div className="rounded-xl border border-[#27272E] bg-[#16161B] p-8 text-center text-xs text-[#A1A1AA]">
                  No recorded activity matches the selected filters.
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-[#27272E] bg-[#16161B]">
                  <ul className="divide-y divide-[#27272E]">
                    {timelineData.items.map((ev) => (
                      <li key={ev.eventId} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-[#222229] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FDBA74]">
                              {ev.category}
                            </span>
                            <span className="text-xs font-medium text-[#FAF7F2]">{ev.description}</span>
                            {ev.subjectName && (
                              <span className="rounded border border-[#27272E] bg-[#0F0F12] px-2 py-0.5 font-mono text-[10px] text-[#A1A1AA]">
                                {ev.subjectName}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 flex items-center gap-2 font-mono text-[10px] text-[#71717A]">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            <span>{formatAdminDate(ev.occurredAt)}</span>
                            <span>· {ev.eventType}</span>
                            {ev.status && <span>· {ev.status}</span>}
                          </p>
                        </div>
                        {ev.xpDelta != null && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300">
                            <Award className="h-3 w-3" aria-hidden="true" />
                            {ev.xpDelta >= 0 ? `+${ev.xpDelta}` : ev.xpDelta} XP
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                  <PaginationBar
                    page={timelineData.page}
                    totalPages={timelineData.totalPages}
                    totalElements={timelineData.totalElements}
                    hasPrevious={timelineData.hasPrevious}
                    hasNext={timelineData.hasNext}
                    onPage={setTimelinePage}
                  />
                </div>
              )}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
