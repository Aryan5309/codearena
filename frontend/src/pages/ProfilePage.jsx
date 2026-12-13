import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  LayoutGrid,
  ListChecks,
  Loader2,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import {
  fetchMySolvedProblems,
  fetchMyStats,
  fetchMySubmissions,
} from '../services/profileService';
import {
  VERDICT_FILTER_OPTIONS,
  computeLevelInfo,
  computePercentage,
  formatAccuracy,
  getInitials,
  getVerdictMeta,
} from '../utils/profileUtils';

const PROFILE_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'submissions', label: 'Submissions', icon: Code2 },
  { id: 'solved', label: 'Solved Problems', icon: CheckCircle2 },
];

function formatDate(isoString) {
  if (!isoString) return '--';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function SubmissionsTable({ rows, emptyMessage }) {
  if (!rows || rows.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-[#52525B]">
        {emptyMessage || 'No submissions recorded yet.'}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[#E6E0D6] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
            <th className="py-2.5 pr-4">Problem</th>
            <th className="px-3 py-2.5">Subject</th>
            <th className="px-3 py-2.5">Verdict</th>
            <th className="px-3 py-2.5">Language</th>
            <th className="px-3 py-2.5">Date</th>
            <th className="py-2.5 pl-3 text-right">XP</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E6E0D6]">
          {rows.map((row) => {
            const verdictMeta = getVerdictMeta(row.verdict);
            return (
              <tr key={row.id} className="hover:bg-[#FAF7F2]/70">
                <td className="py-3 pr-4 font-medium text-[#18181B]">
                  <Link
                    to={`/workspace/${encodeURIComponent(row.problemSlug)}`}
                    className="hover:text-[#D95D24]"
                  >
                    {row.problemTitle}
                  </Link>
                </td>
                <td className="px-3 py-3 text-[#52525B]">{row.subjectName}</td>
                <td className="px-3 py-3">
                  <span
                    className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${verdictMeta.badgeClass}`}
                  >
                    {verdictMeta.label}
                  </span>
                </td>
                <td className="px-3 py-3 font-mono text-[11px] text-[#52525B]">
                  {row.language}
                </td>
                <td className="px-3 py-3 text-[#52525B]">{formatDate(row.createdAt)}</td>
                <td className="py-3 pl-3 text-right font-mono font-medium text-[#047857]">
                  {row.xpAwarded > 0 ? `+${row.xpAwarded} XP` : '--'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PaginationBar({ page, totalPages, hasPrevious, hasNext, onPageChange }) {
  if (totalPages <= 1) return null;

  return (
    <div className="mt-4 flex items-center justify-between border-t border-[#E6E0D6] pt-3 text-xs text-[#52525B]">
      <span className="font-mono text-[11px]">
        Page {page + 1} of {totalPages}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!hasPrevious}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex min-h-[34px] items-center gap-1 rounded border border-[#E6E0D6] bg-white px-2.5 py-1 text-xs font-medium text-[#18181B] disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Previous</span>
        </button>
        <button
          type="button"
          disabled={!hasNext}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex min-h-[34px] items-center gap-1 rounded border border-[#E6E0D6] bg-white px-2.5 py-1 text-xs font-medium text-[#18181B] disabled:opacity-40"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [verdictFilter, setVerdictFilter] = useState('ALL');
  const [submissionsPage, setSubmissionsPage] = useState(0);
  const [solvedPage, setSolvedPage] = useState(0);

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

  const [recentSubmissions, setRecentSubmissions] = useState([]);
  const [submissionsData, setSubmissionsData] = useState(null);
  const [submissionsLoadedKey, setSubmissionsLoadedKey] = useState('');
  const [retryingSubmissions, setRetryingSubmissions] = useState(false);
  const [submissionsError, setSubmissionsError] = useState('');

  const [solvedData, setSolvedData] = useState(null);
  const [solvedLoadedKey, setSolvedLoadedKey] = useState('');
  const [retryingSolved, setRetryingSolved] = useState(false);
  const [solvedError, setSolvedError] = useState('');

  useEffect(() => {
    let active = true;

    Promise.all([
      fetchMyStats(),
      fetchMySubmissions({ page: 0, size: 5, verdict: 'ALL' }),
    ])
      .then(([statsRes, recentRes]) => {
        if (!active) return;
        setStats(statsRes);
        setRecentSubmissions(Array.isArray(recentRes?.items) ? recentRes.items : []);
        setStatsError('');
      })
      .catch((error) => {
        if (!active) return;
        setStatsError(
          error?.response?.data?.message || 'Unable to load profile statistics right now.',
        );
      })
      .finally(() => {
        if (active) setStatsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const currentSubmissionsKey = `${submissionsPage}:${verdictFilter}`;
  useEffect(() => {
    let active = true;

    fetchMySubmissions({ page: submissionsPage, size: 10, verdict: verdictFilter })
      .then((data) => {
        if (!active) return;
        setSubmissionsData(data);
        setSubmissionsError('');
        setSubmissionsLoadedKey(currentSubmissionsKey);
      })
      .catch((error) => {
        if (!active) return;
        setSubmissionsError(
          error?.response?.data?.message || 'Unable to load submission history.',
        );
        setSubmissionsLoadedKey(currentSubmissionsKey);
      });

    return () => {
      active = false;
    };
  }, [submissionsPage, verdictFilter, currentSubmissionsKey]);

  const currentSolvedKey = `${solvedPage}`;
  useEffect(() => {
    let active = true;

    fetchMySolvedProblems({ page: solvedPage, size: 10 })
      .then((data) => {
        if (!active) return;
        setSolvedData(data);
        setSolvedError('');
        setSolvedLoadedKey(currentSolvedKey);
      })
      .catch((error) => {
        if (!active) return;
        setSolvedError(
          error?.response?.data?.message || 'Unable to load solved problems.',
        );
        setSolvedLoadedKey(currentSolvedKey);
      });

    return () => {
      active = false;
    };
  }, [solvedPage, currentSolvedKey]);

  const handleRetryStats = async () => {
    setStatsLoading(true);
    setStatsError('');
    try {
      const [statsRes, recentRes] = await Promise.all([
        fetchMyStats(),
        fetchMySubmissions({ page: 0, size: 5, verdict: 'ALL' }),
      ]);
      setStats(statsRes);
      setRecentSubmissions(Array.isArray(recentRes?.items) ? recentRes.items : []);
    } catch (error) {
      setStatsError(
        error?.response?.data?.message || 'Unable to load profile statistics right now.',
      );
    } finally {
      setStatsLoading(false);
    }
  };

  const handleRetrySubmissions = async () => {
    setRetryingSubmissions(true);
    setSubmissionsError('');
    try {
      const data = await fetchMySubmissions({
        page: submissionsPage,
        size: 10,
        verdict: verdictFilter,
      });
      setSubmissionsData(data);
      setSubmissionsLoadedKey(currentSubmissionsKey);
    } catch (error) {
      setSubmissionsError(
        error?.response?.data?.message || 'Unable to load submission history.',
      );
    } finally {
      setRetryingSubmissions(false);
    }
  };

  const handleRetrySolved = async () => {
    setRetryingSolved(true);
    setSolvedError('');
    try {
      const data = await fetchMySolvedProblems({ page: solvedPage, size: 10 });
      setSolvedData(data);
      setSolvedLoadedKey(currentSolvedKey);
    } catch (error) {
      setSolvedError(
        error?.response?.data?.message || 'Unable to load solved problems.',
      );
    } finally {
      setRetryingSolved(false);
    }
  };

  const displayName = user?.fullName || 'Student';
  const displayHandle = user?.username ? `@${user.username}` : '';
  const displayEmail = user?.email || '';
  const displayRole = user?.role || 'STUDENT';
  const initials = getInitials(displayName);

  const rawXp = stats?.totalXp ?? user?.totalXp ?? 0;
  const { totalXp, level, nextLevelXp, xpPercent } = computeLevelInfo(rawXp);

  const easySolved = stats?.difficultyBreakdown?.easy ?? 0;
  const mediumSolved = stats?.difficultyBreakdown?.medium ?? 0;
  const hardSolved = stats?.difficultyBreakdown?.hard ?? 0;
  const totalDifficultySolved = easySolved + mediumSolved + hardSolved;

  const difficultyRows = [
    { level: 'Easy', xpReward: 10, count: easySolved, barColor: 'bg-[#D95D24]', dotColor: 'bg-[#D95D24]' },
    { level: 'Medium', xpReward: 20, count: mediumSolved, barColor: 'bg-[#E5A93B]', dotColor: 'bg-[#E5A93B]' },
    { level: 'Hard', xpReward: 30, count: hardSolved, barColor: 'bg-[#18181B]', dotColor: 'bg-[#18181B]' },
  ];

  const submissionsLoading =
    retryingSubmissions || submissionsLoadedKey !== currentSubmissionsKey;
  const solvedLoading = retryingSolved || solvedLoadedKey !== currentSolvedKey;

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb + Tab Bar */}
      <div className="flex flex-col gap-4 border-b border-[#E6E0D6] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
            Student Profile · {displayRole}
          </p>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-[#18181B] sm:text-2xl">
            {displayName}
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Profile views"
          className="flex flex-wrap gap-1.5"
        >
          {PROFILE_TABS.map(({ id, label, icon: Icon }) => {
            const isSelected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(id)}
                className={[
                  'inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors',
                  isSelected
                    ? 'border-[#D95D24] bg-[#D95D24] text-white'
                    : 'border-[#E6E0D6] bg-white text-[#52525B] hover:border-[#18181B] hover:text-[#18181B]',
                ].join(' ')}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Profile Summary */}
        <aside aria-label="Profile summary" className="lg:col-span-4">
          <div className="rounded-lg border border-[#E6E0D6] bg-white p-5">
            {/* Student Identity */}
            <div className="flex items-start gap-3.5 border-b border-[#E6E0D6] pb-5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[#18181B] font-mono text-base font-semibold text-[#FAF7F2]">
                {initials}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold text-[#18181B]">
                  {displayName}
                </h2>
                {displayHandle && (
                  <p className="font-mono text-xs text-[#D95D24]">{displayHandle}</p>
                )}
                {displayEmail && (
                  <p className="mt-1 truncate text-xs text-[#52525B]">{displayEmail}</p>
                )}
                <p className="text-[11px] text-[#71717A]">Role: {displayRole}</p>
              </div>
            </div>

            {/* Level & Rank */}
            <div className="border-b border-[#E6E0D6] py-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-md border border-[#F3D8C8] bg-[#FDF1EA] font-mono text-sm font-bold text-[#C2410C]">
                    L{level}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#18181B]">
                      Level {level} Learner
                    </p>
                    <p className="font-mono text-[11px] text-[#52525B]">
                      {totalXp} / {nextLevelXp} XP to Level {level + 1}
                    </p>
                  </div>
                </div>

                {stats?.rank != null && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1 font-mono text-xs font-semibold text-[#18181B]">
                    <Trophy className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
                    <span>#{stats.rank}</span>
                  </span>
                )}
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EFECE6]">
                <div
                  className="h-full rounded-full bg-[#D95D24]"
                  style={{ width: `${xpPercent}%` }}
                />
              </div>
            </div>

            {/* Quick Stats */}
            <div className="pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                Live Statistics
              </h3>

              {statsLoading ? (
                <div className="mt-3 flex items-center gap-2 font-mono text-xs text-[#52525B]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Loading statistics...</span>
                </div>
              ) : statsError ? (
                <div className="mt-3 space-y-2 text-xs text-[#B91C1C]">
                  <p>{statsError}</p>
                  <button
                    type="button"
                    onClick={handleRetryStats}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1 text-xs font-semibold text-[#18181B]"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : (
                <dl className="mt-3 grid grid-cols-2 gap-4">
                  <div>
                    <dt className="text-[11px] text-[#71717A]">Total XP</dt>
                    <dd className="mt-0.5 text-base font-bold text-[#18181B]">
                      {totalXp} XP
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#71717A]">Problems Solved</dt>
                    <dd className="mt-0.5 text-base font-bold text-[#18181B]">
                      {stats?.solvedCount ?? 0}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#71717A]">Submissions</dt>
                    <dd className="mt-0.5 text-base font-bold text-[#18181B]">
                      {stats?.acceptedSubmissions ?? 0} / {stats?.totalSubmissions ?? 0}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#71717A]">Accuracy</dt>
                    <dd className="mt-0.5 text-base font-bold text-[#18181B]">
                      {formatAccuracy(stats?.accuracyPercent)}
                    </dd>
                  </div>
                </dl>
              )}
            </div>
          </div>
        </aside>

        {/* Right Column: Tab Content */}
        <section aria-label="Learner activity" className="space-y-6 lg:col-span-8">
          {activeTab === 'overview' && (
            <>
              {/* Subject Mastery & Progress */}
              <div className="rounded-lg border border-[#E6E0D6] bg-white p-5">
                <h2 className="text-base font-bold text-[#18181B]">
                  Subject Mastery &amp; Progress
                </h2>

                {statsLoading ? (
                  <p className="mt-4 font-mono text-xs text-[#52525B]">
                    Loading subject progress...
                  </p>
                ) : statsError ? (
                  <p className="mt-4 text-xs text-[#B91C1C]">{statsError}</p>
                ) : !stats?.subjectProgress || stats.subjectProgress.length === 0 ? (
                  <p className="mt-4 text-xs text-[#52525B]">
                    No active subjects found.
                  </p>
                ) : (
                  <div className="mt-4 space-y-4">
                    {stats.subjectProgress.map((subject) => {
                      const pct = computePercentage(
                        subject.solvedCount,
                        subject.totalProblems,
                      );
                      return (
                        <div key={subject.subjectSlug}>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <Link
                              to={`/subjects/${encodeURIComponent(subject.subjectSlug)}`}
                              className="font-medium text-[#18181B] hover:text-[#D95D24]"
                            >
                              {subject.subjectName}
                            </Link>
                            <span className="font-mono text-[#52525B]">
                              {subject.solvedCount} / {subject.totalProblems} Solved ({pct}%)
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EFECE6]">
                            <div
                              className="h-full rounded-full bg-[#D95D24]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Difficulty Breakdown */}
              <div className="rounded-lg border border-[#E6E0D6] bg-white p-5">
                <h2 className="text-base font-bold text-[#18181B]">
                  Difficulty Breakdown
                </h2>

                <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-[#EFECE6]">
                  {difficultyRows.map((item) => {
                    const widthPct = totalDifficultySolved
                      ? (item.count / totalDifficultySolved) * 100
                      : 0;
                    return (
                      <div
                        key={item.level}
                        className={item.barColor}
                        style={{ width: `${widthPct}%` }}
                        title={`${item.level}: ${item.count} solved`}
                      />
                    );
                  })}
                </div>

                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#52525B]">
                  {difficultyRows.map((item) => (
                    <span key={item.level} className="inline-flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 rounded-sm ${item.dotColor}`}
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="font-semibold text-[#18181B]">
                          {item.level}
                        </strong>{' '}
                        ({item.xpReward} XP): {item.count} solved
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Recent Submissions Preview */}
              <div className="rounded-lg border border-[#E6E0D6] bg-white p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#18181B]">
                    Recent Submissions
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('submissions')}
                    className="text-xs font-semibold text-[#D95D24] hover:text-[#C2410C]"
                  >
                    View all
                  </button>
                </div>
                {statsLoading ? (
                  <p className="py-4 font-mono text-xs text-[#52525B]">
                    Loading submissions...
                  </p>
                ) : (
                  <SubmissionsTable
                    rows={recentSubmissions}
                    emptyMessage="No submissions recorded yet. Solve a problem to see history here."
                  />
                )}
              </div>
            </>
          )}

          {activeTab === 'submissions' && (
            <div className="rounded-lg border border-[#E6E0D6] bg-white p-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-base font-bold text-[#18181B]">
                  Submission History
                </h2>

                <div className="flex flex-wrap gap-1.5">
                  {VERDICT_FILTER_OPTIONS.map((verdict) => {
                    const active = verdictFilter === verdict;
                    const label = getVerdictMeta(verdict).label;
                    return (
                      <button
                        key={verdict}
                        type="button"
                        onClick={() => {
                          setVerdictFilter(verdict);
                          setSubmissionsPage(0);
                        }}
                        className={[
                          'min-h-[34px] rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors',
                          active
                            ? 'border-[#18181B] bg-[#18181B] text-white'
                            : 'border-[#E6E0D6] bg-[#FAF7F2] text-[#52525B] hover:border-[#18181B]',
                        ].join(' ')}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {submissionsLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 font-mono text-xs text-[#52525B]">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Loading submissions...</span>
                </div>
              ) : submissionsError ? (
                <div className="space-y-3 rounded border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B]">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{submissionsError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetrySubmissions}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[#FECACA] bg-white px-3 py-1 font-semibold text-[#991B1B]"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : (
                <>
                  <SubmissionsTable
                    rows={submissionsData?.items || []}
                    emptyMessage="No submissions match the selected verdict filter."
                  />
                  <PaginationBar
                    page={submissionsData?.page ?? 0}
                    totalPages={submissionsData?.totalPages ?? 0}
                    hasPrevious={Boolean(submissionsData?.hasPrevious)}
                    hasNext={Boolean(submissionsData?.hasNext)}
                    onPageChange={setSubmissionsPage}
                  />
                </>
              )}
            </div>
          )}

          {activeTab === 'solved' && (
            <div className="rounded-lg border border-[#E6E0D6] bg-white p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#18181B]">
                  Solved Problems
                </h2>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#52525B]">
                  <ListChecks className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
                  {solvedData?.totalElements ?? 0} solved
                </span>
              </div>

              {solvedLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 font-mono text-xs text-[#52525B]">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Loading solved problems...</span>
                </div>
              ) : solvedError ? (
                <div className="space-y-3 rounded border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B]">
                  <p>{solvedError}</p>
                  <button
                    type="button"
                    onClick={handleRetrySolved}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[#FECACA] bg-white px-3 py-1 font-semibold text-[#991B1B]"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : !solvedData?.items || solvedData.items.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#52525B]">
                  No accepted solves recorded yet.
                </p>
              ) : (
                <>
                  <ul className="divide-y divide-[#E6E0D6]">
                    {solvedData.items.map((problem) => (
                      <li
                        key={problem.problemSlug}
                        className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <Link
                            to={`/workspace/${encodeURIComponent(problem.problemSlug)}`}
                            className="text-sm font-semibold text-[#18181B] hover:text-[#D95D24]"
                          >
                            {problem.problemTitle}
                          </Link>
                          <p className="text-xs text-[#52525B]">
                            {problem.subjectName} · {problem.language} ·{' '}
                            {formatDate(problem.solvedAt)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-0.5 text-[11px] font-medium text-[#18181B]">
                            {problem.difficulty}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#047857]">
                            <Award className="h-3 w-3" aria-hidden="true" />
                            +{problem.xpAwarded} XP
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <PaginationBar
                    page={solvedData?.page ?? 0}
                    totalPages={solvedData?.totalPages ?? 0}
                    hasPrevious={Boolean(solvedData?.hasPrevious)}
                    hasNext={Boolean(solvedData?.hasNext)}
                    onPageChange={setSolvedPage}
                  />
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
