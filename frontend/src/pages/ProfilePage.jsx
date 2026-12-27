import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  LayoutGroup,
  animate,
  motion,
  useReducedMotion,
} from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Flame,
  LayoutGrid,
  ListChecks,
  Lock,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import LoadingLines from '../components/ui/LoadingLines';
import McqProgressCard from '../components/McqProgressCard';
import SqlProgressCard from '../components/SqlProgressCard';
import {
  fetchMySolvedProblems,
  fetchMyStats,
  fetchMySubmissions,
} from '../services/profileService';
import {
  VERDICT_FILTER_OPTIONS,
  buildActivityHeatmap,
  computeCurrentStreakDays,
  computeEarnedMilestones,
  computeLevelInfo,
  computePercentage,
  formatAccuracy,
  formatRelativeTime,
  getInitials,
  getVerdictMeta,
} from '../utils/profileUtils';

const PROFILE_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'submissions', label: 'Submissions', icon: Code2 },
  { id: 'solved', label: 'Solved Problems', icon: CheckCircle2 },
];

function formatExactDate(isoString) {
  if (!isoString) return '--';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function AnimatedXpCount({ value }) {
  const shouldReduceMotion = useReducedMotion();
  const target = typeof value === 'number' && value > 0 ? value : 0;
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (shouldReduceMotion) {
      return undefined;
    }

    const controls = animate(0, target, {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplayValue(Math.round(latest)),
    });

    return () => controls.stop();
  }, [target, shouldReduceMotion]);

  return (
    <span className="font-mono text-3xl font-bold tabular-nums text-[#D95D24]">
      {shouldReduceMotion ? target : displayValue} XP
    </span>
  );
}

function XpLevelRing({ totalXp, level }) {
  const shouldReduceMotion = useReducedMotion();
  const progressFraction = Math.min(1, Math.max(0, (totalXp % 500) / 500));
  const size = 64;
  const strokeWidth = 5;
  const radius = (size - strokeWidth) / 2;

  return (
    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#EFECE6"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#D95D24"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          initial={shouldReduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: progressFraction }}
          transition={{
            duration: shouldReduceMotion ? 0 : 0.85,
            ease: [0.22, 1, 0.36, 1],
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
          LVL
        </span>
        <span className="font-mono text-sm font-bold leading-none tabular-nums text-[#18181B]">
          {level}
        </span>
      </div>
    </div>
  );
}

function SubmissionsTable({ rows, emptyMessage }) {
  const shouldReduceMotion = useReducedMotion();

  if (!rows || rows.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-[#57534E]">
        {emptyMessage || 'No submissions recorded yet.'}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[#E6E0D6] font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
            <th className="py-2.5 pr-4">Problem</th>
            <th className="px-3 py-2.5">Subject</th>
            <th className="px-3 py-2.5">Language</th>
            <th className="px-3 py-2.5">Verdict</th>
            <th className="px-3 py-2.5 text-right">XP</th>
            <th className="py-2.5 pl-3 text-right">Submitted</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E6E0D6]">
          {rows.map((row, idx) => {
            const verdictMeta = getVerdictMeta(row.verdict);
            return (
              <motion.tr
                key={row.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.22,
                  delay: shouldReduceMotion ? 0 : Math.min(idx * 0.03, 0.18),
                }}
                className="transition-colors duration-150 hover:bg-[#FAF7F2]/80"
              >
                <td className="py-3 pr-4 font-display text-[13px] font-semibold text-[#18181B]">
                  <Link
                    to={`/workspace/${encodeURIComponent(row.problemSlug)}`}
                    className="transition-colors duration-200 hover:text-[#D95D24]"
                  >
                    {row.problemTitle}
                  </Link>
                </td>
                <td className="px-3 py-3">
                  <span className="inline-flex rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2 py-0.5 text-[11px] font-medium text-[#57534E]">
                    {row.subjectName}
                  </span>
                </td>
                <td className="px-3 py-3 font-mono text-[11px] text-[#57534E]">
                  {row.language}
                </td>
                <td className="px-3 py-3">
                  <span
                    className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${verdictMeta.badgeClass}`}
                  >
                    {verdictMeta.label}
                  </span>
                </td>
                <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-[#047857]">
                  {row.xpAwarded > 0 ? `+${row.xpAwarded} XP` : '--'}
                </td>
                <td
                  title={formatExactDate(row.createdAt)}
                  className="py-3 pl-3 text-right font-mono text-[11px] tabular-nums text-[#57534E]"
                >
                  {formatRelativeTime(row.createdAt)}
                </td>
              </motion.tr>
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
    <div className="mt-4 flex items-center justify-between border-t border-[#E6E0D6] pt-3 text-xs text-[#57534E]">
      <span className="font-mono text-[11px] tabular-nums">
        Page {page + 1} of {totalPages}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!hasPrevious}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#E6E0D6] bg-white px-3 py-1 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Previous</span>
        </button>
        <button
          type="button"
          disabled={!hasNext}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#E6E0D6] bg-white px-3 py-1 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] disabled:opacity-40"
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
  const shouldReduceMotion = useReducedMotion();

  const [activeTab, setActiveTab] = useState('overview');
  const [verdictFilter, setVerdictFilter] = useState('ALL');
  const [submissionsPage, setSubmissionsPage] = useState(0);
  const [solvedPage, setSolvedPage] = useState(0);

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

  const [overviewSubmissions, setOverviewSubmissions] = useState([]);
  const [hoveredCell, setHoveredCell] = useState(null);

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
      fetchMySubmissions({ page: 0, size: 50, verdict: 'ALL' }),
    ])
      .then(([statsRes, activityRes]) => {
        if (!active) return;
        setStats(statsRes);
        setOverviewSubmissions(
          Array.isArray(activityRes?.items) ? activityRes.items : [],
        );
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
      const [statsRes, activityRes] = await Promise.all([
        fetchMyStats(),
        fetchMySubmissions({ page: 0, size: 50, verdict: 'ALL' }),
      ]);
      setStats(statsRes);
      setOverviewSubmissions(
        Array.isArray(activityRes?.items) ? activityRes.items : [],
      );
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
  const { totalXp, level, nextLevelXp } = computeLevelInfo(rawXp);

  const totalCurriculumProblems = useMemo(() => {
    if (!Array.isArray(stats?.subjectProgress)) return 0;
    return stats.subjectProgress.reduce((sum, item) => sum + (item?.totalProblems ?? 0), 0);
  }, [stats]);

  const solvedCount = stats?.solvedCount ?? 0;
  const curriculumPercent = computePercentage(solvedCount, totalCurriculumProblems);
  const totalSubmissionsCount = stats?.totalSubmissions ?? 0;
  const acceptedSubmissionsCount = stats?.acceptedSubmissions ?? 0;
  const streakDays = useMemo(
    () => computeCurrentStreakDays(overviewSubmissions),
    [overviewSubmissions],
  );
  const heatmap = useMemo(
    () => buildActivityHeatmap(overviewSubmissions, 12),
    [overviewSubmissions],
  );
  const milestones = useMemo(() => computeEarnedMilestones(stats), [stats]);
  const recentSubmissions = useMemo(
    () => overviewSubmissions.slice(0, 5),
    [overviewSubmissions],
  );

  const easySolved = stats?.difficultyBreakdown?.easy ?? 0;
  const mediumSolved = stats?.difficultyBreakdown?.medium ?? 0;
  const hardSolved = stats?.difficultyBreakdown?.hard ?? 0;
  const totalDifficultySolved = easySolved + mediumSolved + hardSolved;

  const difficultyRows = [
    {
      level: 'Easy',
      xpReward: 10,
      count: easySolved,
      dotClass: 'bg-emerald-600',
      barClass: 'bg-emerald-600',
      pillClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    },
    {
      level: 'Medium',
      xpReward: 20,
      count: mediumSolved,
      dotClass: 'bg-amber-500',
      barClass: 'bg-amber-500',
      pillClass: 'border-amber-200 bg-amber-50 text-amber-800',
    },
    {
      level: 'Hard',
      xpReward: 30,
      count: hardSolved,
      dotClass: 'bg-rose-600',
      barClass: 'bg-rose-600',
      pillClass: 'border-rose-200 bg-rose-50 text-rose-800',
    },
  ];

  const statTiles = [
    {
      label: 'SOLVED',
      value: solvedCount,
      hint: `${curriculumPercent}% of curriculum`,
    },
    {
      label: 'ACCURACY',
      value: formatAccuracy(stats?.accuracyPercent),
      hint: `${acceptedSubmissionsCount} accepted`,
    },
    {
      label: 'SUBMISSIONS',
      value: `${acceptedSubmissionsCount} / ${totalSubmissionsCount}`,
      hint: 'accepted / total',
    },
    {
      label: 'CURRENT STREAK',
      value: `${streakDays} ${streakDays === 1 ? 'day' : 'days'}`,
      hint: streakDays > 0 ? 'consecutive active' : 'solve today to start',
    },
  ];

  const submissionsLoading =
    retryingSubmissions || submissionsLoadedKey !== currentSubmissionsKey;
  const solvedLoading = retryingSolved || solvedLoadedKey !== currentSolvedKey;

  return (
    <div className="space-y-6 overflow-x-hidden pb-10">
      {/* 1. Animated Header & Tab Bar */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col gap-4 border-b border-[#E6E0D6] pb-5 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <p className="eyebrow-label text-[#D95D24]">
            Student Profile · {displayRole}
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">
            {displayName}
          </h1>
        </div>

        <LayoutGroup id="profile-view-tabs">
          <div
            role="tablist"
            aria-label="Profile views"
            className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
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
                    'relative inline-flex min-h-[42px] shrink-0 items-center gap-2 overflow-hidden rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors duration-200',
                    isSelected
                      ? 'border-[#D95D24] bg-[#D95D24] text-white'
                      : 'border-[#E6E0D6] bg-white text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]',
                  ].join(' ')}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="profileActiveTab"
                      layoutDependency={activeTab}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-md bg-[#D95D24]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>
      </motion.div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* 2. Left Column — Interactive Identity & Stats Card */}
        <motion.aside
          aria-label="Profile summary"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6 lg:col-span-4"
        >
          <div className="rounded-2xl border border-[#E6E0D6] bg-white p-6">
            {/* Identity Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#E6E0D6] pb-5">
              <div className="flex min-w-0 items-start gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#18181B] font-display text-lg font-bold text-white">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-xl font-bold leading-tight tracking-[-0.02em] text-[#18181B]">
                    {displayName}
                  </h2>
                  {displayHandle && (
                    <p className="mt-0.5 truncate font-mono text-xs text-[#57534E]">
                      {displayHandle}
                    </p>
                  )}
                  {displayEmail && (
                    <p className="mt-1 truncate font-mono text-xs text-[#57534E]">
                      {displayEmail}
                    </p>
                  )}
                </div>
              </div>

              {stats?.rank != null && (
                <Link
                  to="/leaderboard"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs font-bold tabular-nums text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
                >
                  <Trophy className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
                  <span>#{stats.rank}</span>
                </Link>
              )}
            </div>

            {/* Animated XP & Level Ring */}
            <div className="flex items-center gap-4 border-b border-[#E6E0D6] py-5">
              <XpLevelRing totalXp={totalXp} level={level} />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#57534E]">
                  TOTAL XP
                </p>
                <p className="mt-0.5">
                  <AnimatedXpCount value={totalXp} />
                </p>
                <p className="mt-1 font-sans text-xs font-medium text-[#18181B]">
                  Level {level} Learner{' '}
                  <span className="font-mono text-[11px] text-[#57534E]">
                    ({totalXp}/{nextLevelXp})
                  </span>
                </p>
              </div>
            </div>

            {/* 2x2 Live Statistics Grid */}
            <div className="border-b border-[#E6E0D6] py-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                  Live Statistics
                </h3>
                {streakDays > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#D95D24]">
                    <Flame className="h-3 w-3" aria-hidden="true" />
                    Active
                  </span>
                )}
              </div>

              {statsLoading ? (
                <div className="py-2">
                  <LoadingLines text="Loading" subtext="Loading statistics..." />
                </div>
              ) : statsError ? (
                <div className="space-y-2 text-xs text-rose-700">
                  <p>{statsError}</p>
                  <button
                    type="button"
                    onClick={handleRetryStats}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1 text-xs font-semibold text-[#18181B]"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {statTiles.map((tile) => (
                    <motion.div
                      key={tile.label}
                      whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 25 }}
                      className="rounded-xl border border-[#E6E0D6] bg-[#FAF7F2] p-3.5"
                    >
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                        {tile.label}
                      </p>
                      <p className="mt-1 font-mono text-base font-bold tabular-nums text-[#18181B]">
                        {tile.value}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-[#57534E]">
                        {tile.hint}
                      </p>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>

            {/* Earned Milestones */}
            <div className="pt-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                  Earned Milestones
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-[#57534E]">
                  {milestones.filter((m) => m.unlocked).length}/{milestones.length}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {milestones.map((badge) => (
                  <span
                    key={badge.id}
                    title={badge.description}
                    className={[
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors',
                      badge.unlocked
                        ? 'border-[#D95D24] bg-[#FDFBF7] text-[#18181B]'
                        : 'border-[#E6E0D6] bg-[#FAF7F2]/60 text-[#78716C]',
                    ].join(' ')}
                  >
                    {badge.unlocked ? (
                      <Sparkles className="h-3 w-3 text-[#D95D24]" aria-hidden="true" />
                    ) : (
                      <Lock className="h-3 w-3 text-[#A8A29E]" aria-hidden="true" />
                    )}
                    <span>{badge.label}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <McqProgressCard stats={stats} />
          <SqlProgressCard stats={stats} />
        </motion.aside>

        {/* 3 & 4. Right Column — Tabbed Content */}
        <section aria-label="Profile details" className="lg:col-span-8">
          <AnimatePresence mode="wait">
            {activeTab === 'overview' && (
              <motion.div
                key="overview"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="space-y-6"
              >
                {/* Subject Mastery & Progress Card */}
                <div className="rounded-2xl border border-[#E6E0D6] bg-white p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-[#18181B]">
                      Subject Mastery &amp; Progress
                    </h2>
                    <Link
                      to="/home"
                      className="font-mono text-[11px] font-medium text-[#D95D24] transition-colors hover:text-[#18181B]"
                    >
                      All Subjects →
                    </Link>
                  </div>

                  {statsLoading ? (
                    <div className="py-4">
                      <LoadingLines text="Loading" subtext="Loading subject progress..." />
                    </div>
                  ) : statsError ? (
                    <p className="mt-4 text-xs text-rose-700">{statsError}</p>
                  ) : !stats?.subjectProgress || stats.subjectProgress.length === 0 ? (
                    <p className="mt-4 text-xs text-[#57534E]">
                      No active subjects found.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-4">
                      {stats.subjectProgress.map((subject, idx) => {
                        const pct = computePercentage(
                          subject.solvedCount,
                          subject.totalProblems,
                        );
                        return (
                          <Link
                            key={subject.subjectSlug}
                            to={`/subjects/${encodeURIComponent(subject.subjectSlug)}`}
                            className="group block rounded-xl border border-transparent p-2 -mx-2 transition-colors hover:border-[#E6E0D6] hover:bg-[#FAF7F2]/60"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-sans text-sm font-medium text-[#18181B] transition-colors group-hover:text-[#D95D24]">
                                {subject.subjectName}
                              </span>
                              <span className="font-mono text-xs font-medium tabular-nums text-[#57534E]">
                                {subject.solvedCount} / {subject.totalProblems} Solved ({pct}%)
                              </span>
                            </div>
                            <div className="mt-2 h-[6px] w-full overflow-hidden rounded-full bg-[#EFECE6]">
                              <motion.div
                                initial={shouldReduceMotion ? false : { width: '0%' }}
                                animate={{ width: `${pct}%` }}
                                transition={{
                                  duration: shouldReduceMotion ? 0 : 0.65,
                                  delay: shouldReduceMotion ? 0 : idx * 0.07,
                                  ease: [0.22, 1, 0.36, 1],
                                }}
                                className="h-full rounded-full bg-[#D95D24]"
                              />
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Difficulty Breakdown Strip */}
                <div className="rounded-2xl border border-[#E6E0D6] bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-[#18181B]">
                      Difficulty Breakdown
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {difficultyRows.map((item) => (
                        <span
                          key={item.level}
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xs font-medium tabular-nums ${item.pillClass}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-2 w-2 rounded-full ${item.dotClass}`}
                          />
                          <span>
                            {item.level} · {item.xpReward} XP
                          </span>
                          <span className="font-bold">{item.count}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex h-[6px] w-full overflow-hidden rounded-full bg-[#EFECE6]">
                    {difficultyRows.map((item) => {
                      const widthPct = totalDifficultySolved
                        ? (item.count / totalDifficultySolved) * 100
                        : 0;
                      return (
                        <motion.div
                          key={item.level}
                          initial={shouldReduceMotion ? false : { width: '0%' }}
                          animate={{ width: `${widthPct}%` }}
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.65,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={item.barClass}
                          title={`${item.level}: ${item.count} solved`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Daily Coding Activity Heatmap */}
                <div className="rounded-2xl border border-[#E6E0D6] bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-[#18181B]">
                        Daily Coding Activity
                      </h2>
                      <p className="mt-0.5 font-mono text-xs text-[#57534E]">
                        {heatmap.totalActivityCount}{' '}
                        {heatmap.totalActivityCount === 1 ? 'submission' : 'submissions'} across{' '}
                        {heatmap.activeDaysCount} active{' '}
                        {heatmap.activeDaysCount === 1 ? 'day' : 'days'} (last 12 weeks)
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#57534E]">
                      <span>Less</span>
                      {['#EFECE6', '#FDBA74', '#EA580C', '#9A3412'].map((hex) => (
                        <span
                          key={hex}
                          aria-hidden="true"
                          className="h-3 w-3 rounded-[3px] border border-[#18181B]/10"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <span>More</span>
                    </div>
                  </div>

                  {statsLoading ? (
                    <div className="py-4">
                      <LoadingLines text="Loading" subtext="Mapping activity..." />
                    </div>
                  ) : (
                    <>
                      <div className="mt-4 overflow-x-auto pb-1">
                        <div className="inline-flex gap-1.5">
                          {heatmap.columns.map((week, weekIdx) => (
                            <div key={weekIdx} className="flex flex-col gap-1.5">
                              {week.map((cell) =>
                                cell.isFuture ? (
                                  <span
                                    key={cell.dateKey}
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                  />
                                ) : (
                                  <button
                                    key={cell.dateKey}
                                    type="button"
                                    onMouseEnter={() => setHoveredCell(cell)}
                                    onFocus={() => setHoveredCell(cell)}
                                    onMouseLeave={() => setHoveredCell(null)}
                                    aria-label={`${cell.label}: ${cell.count} ${cell.count === 1 ? 'submission' : 'submissions'}`}
                                    title={`${cell.label}: ${cell.count} ${cell.count === 1 ? 'submission' : 'submissions'}`}
                                    className="h-3.5 w-3.5 rounded-[3px] border border-[#18181B]/10 transition-transform duration-150 hover:scale-125 focus:outline-none"
                                    style={{ backgroundColor: cell.color }}
                                  />
                                ),
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      <p className="mt-2 min-h-[16px] font-mono text-[11px] text-[#57534E]">
                        {hoveredCell
                          ? `${hoveredCell.label} · ${hoveredCell.count} ${hoveredCell.count === 1 ? 'submission' : 'submissions'}`
                          : 'Hover or focus a square to inspect daily submissions.'}
                      </p>
                    </>
                  )}
                </div>

                {/* Recent Submissions Preview */}
                <div className="rounded-2xl border border-[#E6E0D6] bg-white p-6">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-[#18181B]">
                      Recent Submissions
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('submissions')}
                      className="text-xs font-semibold text-[#D95D24] transition-colors duration-200 hover:text-[#C2410C]"
                    >
                      View all
                    </button>
                  </div>
                  {statsLoading ? (
                    <div className="py-2">
                      <LoadingLines text="Loading" subtext="Loading recent activity..." />
                    </div>
                  ) : (
                    <SubmissionsTable
                      rows={recentSubmissions}
                      emptyMessage="No submissions recorded yet. Solve a problem to see history here."
                    />
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === 'submissions' && (
              <motion.div
                key="submissions"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="rounded-2xl border border-[#E6E0D6] bg-white p-6"
              >
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-[#18181B]">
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
                            'min-h-[34px] rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors duration-200',
                            active
                              ? 'border-[#18181B] bg-[#18181B] text-white'
                              : 'border-[#E6E0D6] bg-[#FAF7F2] text-[#57534E] hover:border-[#18181B]',
                          ].join(' ')}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {submissionsLoading ? (
                  <div className="py-4">
                    <LoadingLines text="Loading" subtext="Loading submissions..." />
                  </div>
                ) : submissionsError ? (
                  <div className="space-y-3 rounded-md border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{submissionsError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRetrySubmissions}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-rose-200 bg-white px-3 py-1 font-semibold text-rose-800"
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
              </motion.div>
            )}

            {activeTab === 'solved' && (
              <motion.div
                key="solved"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="rounded-2xl border border-[#E6E0D6] bg-white p-6"
              >
                <div className="mb-5 flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-[#18181B]">
                    Solved Problems
                  </h2>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums text-[#57534E]">
                    <ListChecks className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
                    {solvedData?.totalElements ?? 0} solved
                  </span>
                </div>

                {solvedLoading ? (
                  <div className="py-4">
                    <LoadingLines text="Loading" subtext="Loading solved problems..." />
                  </div>
                ) : solvedError ? (
                  <div className="space-y-3 rounded-md border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                    <p>{solvedError}</p>
                    <button
                      type="button"
                      onClick={handleRetrySolved}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-rose-200 bg-white px-3 py-1 font-semibold text-rose-800"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  </div>
                ) : !solvedData?.items || solvedData.items.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#57534E]">
                    No accepted solves recorded yet.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {solvedData.items.map((problem, idx) => (
                        <motion.article
                          key={problem.problemSlug}
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.25,
                            delay: shouldReduceMotion ? 0 : Math.min(idx * 0.04, 0.2),
                          }}
                          className="flex flex-col justify-between rounded-xl border border-[#E6E0D6] bg-[#FDFBF7] p-4 transition-colors hover:border-[#D95D24]/60"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <CheckCircle2
                                  className="h-4 w-4 shrink-0 text-emerald-600"
                                  aria-hidden="true"
                                />
                                <Link
                                  to={`/workspace/${encodeURIComponent(problem.problemSlug)}`}
                                  className="truncate font-display text-sm font-semibold text-[#18181B] transition-colors hover:text-[#D95D24]"
                                >
                                  {problem.problemTitle}
                                </Link>
                              </div>
                              <span className="shrink-0 rounded border border-[#E6E0D6] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#18181B]">
                                {problem.difficulty}
                              </span>
                            </div>

                            <p className="mt-2 font-mono text-[11px] tabular-nums text-[#57534E]">
                              {problem.subjectName} · {problem.language} ·{' '}
                              {formatRelativeTime(problem.solvedAt)}
                            </p>
                          </div>

                          <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E6E0D6] pt-3">
                            <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-emerald-800">
                              <Award className="h-3 w-3" aria-hidden="true" />
                              +{problem.xpAwarded} XP
                            </span>

                            <Link
                              to={`/workspace/${encodeURIComponent(problem.problemSlug)}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D95D24] transition-colors hover:text-[#18181B]"
                            >
                              <span>Solve Again</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </div>
                        </motion.article>
                      ))}
                    </div>
                    <PaginationBar
                      page={solvedData?.page ?? 0}
                      totalPages={solvedData?.totalPages ?? 0}
                      hasPrevious={Boolean(solvedData?.hasPrevious)}
                      hasNext={Boolean(solvedData?.hasNext)}
                      onPageChange={setSolvedPage}
                    />
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>
    </div>
  );
}
