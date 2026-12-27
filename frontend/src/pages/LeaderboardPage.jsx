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
  ArrowDown,
  Award,
  ChevronLeft,
  ChevronRight,
  Crown,
  RefreshCw,
  Search,
  Trophy,
  X,
} from 'lucide-react';
import LoadingLines from '../components/ui/LoadingLines';
import { useAuth } from '../context/useAuth';
import { fetchLeaderboard } from '../services/leaderboardService';
import { getInitials } from '../utils/profileUtils';
import {
  LEADERBOARD_TABS,
  computeXpBarPercent,
  filterAndSortLeaderboard,
  formatAcceptanceRate,
  mergeDevLeaderboardEntries,
  splitLeaderboardPodium,
} from '../utils/leaderboardUtils';

const IS_DEV_RUNTIME = import.meta.env.DEV;

function getRankBadgeClass(rank) {
  if (rank === 1) {
    return 'border-[#D95D24]/40 bg-[#FDF1EA] text-[#D95D24] font-bold';
  }
  if (rank === 2) {
    return 'border-[#D6D3D1] bg-[#F5F5F4] text-[#18181B] font-bold';
  }
  if (rank === 3) {
    return 'border-amber-200 bg-amber-50/80 text-amber-900 font-bold';
  }
  return 'border-transparent bg-transparent text-[#57534E] font-medium';
}

function getAvatarRingClass(rank) {
  if (rank === 1) return 'ring-2 ring-[#D95D24] ring-offset-2 ring-offset-[#FDFBF7]';
  if (rank === 2) return 'ring-2 ring-[#A8A29E] ring-offset-2 ring-offset-white';
  if (rank === 3) return 'ring-2 ring-amber-400 ring-offset-2 ring-offset-white';
  return 'border border-[#E6E0D6]';
}

function getPodiumCardStyle(rank) {
  if (rank === 1) {
    return {
      cardClass:
        'order-1 border-[#D95D24] bg-gradient-to-b from-[#FDF6F0] to-white sm:order-2 sm:-translate-y-2',
      Icon: Crown,
      iconClass: 'text-[#D95D24]',
      avatarSize: 'h-16 w-16',
      delay: 0.05,
    };
  }
  if (rank === 2) {
    return {
      cardClass: 'order-2 border-[#D6D3D1] bg-white sm:order-1',
      Icon: Award,
      iconClass: 'text-[#57534E]',
      avatarSize: 'h-14 w-14',
      delay: 0.13,
    };
  }
  return {
    cardClass: 'order-3 border-amber-200/90 bg-white sm:order-3',
    Icon: Award,
    iconClass: 'text-amber-700',
    avatarSize: 'h-14 w-14',
    delay: 0.2,
  };
}

function StudentAvatar({ entry, sizeClass = 'h-10 w-10', textSizeClass = 'text-xs' }) {
  const [imageError, setImageError] = useState(false);
  const avatarSrc = entry?.avatarUrl && !imageError ? entry.avatarUrl : null;
  const isTopThree = entry?.rank >= 1 && entry?.rank <= 3;
  const ringClass = getAvatarRingClass(entry?.rank);

  if (avatarSrc) {
    return (
      <img
        src={avatarSrc}
        alt={`${entry.fullName} profile avatar`}
        loading="lazy"
        decoding="async"
        onError={() => setImageError(true)}
        className={`${sizeClass} shrink-0 rounded-full bg-[#FAF7F2] object-cover object-center ${ringClass}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={[
        `${sizeClass} ${textSizeClass} flex shrink-0 items-center justify-center rounded-full font-mono font-semibold`,
        isTopThree
          ? `bg-[#18181B] text-[#FAF7F2] ${ringClass}`
          : 'border border-[#E6E0D6] bg-[#FAF7F2] text-[#18181B]',
      ].join(' ')}
    >
      {getInitials(entry?.fullName)}
    </span>
  );
}

function AnimatedXpTicker({ value }) {
  const shouldReduceMotion = useReducedMotion();
  const target = typeof value === 'number' && value > 0 ? value : 0;
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (shouldReduceMotion) {
      return undefined;
    }

    const controls = animate(0, target, {
      duration: 0.85,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplayValue(Math.round(latest));
      },
    });

    return () => controls.stop();
  }, [target, shouldReduceMotion]);

  return (
    <span className="font-mono font-bold tabular-nums text-[#D95D24]">
      {shouldReduceMotion ? target : displayValue}
    </span>
  );
}

export default function LeaderboardPage() {
  const { user, isAuthenticated } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [loadedPage, setLoadedPage] = useState(-1);
  const [retrying, setRetrying] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showDemoInDev, setShowDemoInDev] = useState(IS_DEV_RUNTIME);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all-time');

  useEffect(() => {
    let active = true;

    fetchLeaderboard({ page, size: 20 })
      .then((res) => {
        if (!active) return;
        setData(res);
        setErrorMessage('');
        setLoadedPage(page);
      })
      .catch((error) => {
        if (!active) return;
        setData(null);
        setErrorMessage(
          error?.response?.data?.message || 'Unable to load leaderboard right now.',
        );
        setLoadedPage(page);
      });

    return () => {
      active = false;
    };
  }, [page]);

  const handleRetry = async () => {
    setRetrying(true);
    setErrorMessage('');
    try {
      const res = await fetchLeaderboard({ page, size: 20 });
      setData(res);
      setLoadedPage(page);
    } catch (error) {
      setData(null);
      setErrorMessage(
        error?.response?.data?.message || 'Unable to load leaderboard right now.',
      );
      setLoadedPage(page);
    } finally {
      setRetrying(false);
    }
  };

  const loading = retrying || loadedPage !== page;
  const apiItems = useMemo(() => (Array.isArray(data?.items) ? data.items : []), [data]);
  const items = useMemo(() => {
    if (!IS_DEV_RUNTIME) {
      return apiItems;
    }
    return mergeDevLeaderboardEntries(apiItems, showDemoInDev);
  }, [apiItems, showDemoInDev]);

  const hasDemoItems = useMemo(() => items.some((entry) => Boolean(entry?.demo)), [items]);
  const totalRanked = useMemo(() => {
    if (IS_DEV_RUNTIME && page === 0) {
      return items.length;
    }
    return typeof data?.totalElements === 'number' ? data.totalElements : null;
  }, [data, items.length, page]);

  const leaderXp = useMemo(() => {
    if (items.length === 0) return 0;
    return Math.max(...items.map((entry) => entry?.totalXp ?? 0), 0);
  }, [items]);

  const isFilteredView = Boolean(searchQuery.trim()) || activeTab !== 'all-time';
  const filteredItems = useMemo(
    () => filterAndSortLeaderboard(items, { query: searchQuery, tab: activeTab }),
    [items, searchQuery, activeTab],
  );

  const { podium, remaining } = useMemo(() => {
    if (isFilteredView) {
      return { podium: [], remaining: filteredItems };
    }
    return splitLeaderboardPodium(filteredItems, page);
  }, [filteredItems, isFilteredView, page]);

  const currentUsername = isAuthenticated ? user?.username : null;
  const currentUserEntry = useMemo(
    () =>
      currentUsername
        ? items.find((entry) => entry.username === currentUsername) || null
        : null,
    [items, currentUsername],
  );

  const handleJumpToMyRank = () => {
    if (!currentUserEntry) return;
    const target = document.getElementById(`leaderboard-row-${currentUserEntry.username}`);
    if (target) {
      target.scrollIntoView({
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 overflow-x-hidden pb-10">
      {/* 1. Animated Editorial Header */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col gap-4 border-b border-[#E6E0D6] pb-5 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <p className="eyebrow-label text-[#D95D24]">Global Standings</p>
          <h1 className="mt-1.5 font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#18181B] sm:text-[36px]">
            Arena Leaderboard
          </h1>
          <p className="mt-2 max-w-prose font-sans text-[15px] font-normal leading-[1.68] text-[#57534E] sm:text-base">
            Active student accounts ordered by cumulative XP earned from first-time accepted submissions.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {totalRanked != null && (
            <span className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E6E0D6] bg-white px-3.5 py-2 font-mono text-xs font-medium tabular-nums text-[#18181B]">
              <Trophy className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
              <span>{totalRanked} Ranked</span>
            </span>
          )}
          <Link
            to="/home"
            className="inline-flex min-h-[40px] items-center rounded-lg border border-[#E6E0D6] bg-white px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
          >
            Solve Problems
          </Link>
        </div>
      </motion.div>

      {/* Development-Only Demo Notice (never compiled or shown in production builds) */}
      {IS_DEV_RUNTIME && (
        <div className="flex flex-col gap-2.5 rounded-lg border border-[#E6E0D6] bg-[#FDFBF7] px-4 py-3 text-xs text-[#57534E] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="shrink-0 whitespace-nowrap rounded border border-[#F3D8C8] bg-[#FDF1EA] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D95D24]">
              Dev Mode
            </span>
            <span>
              {showDemoInDev
                ? 'Showing 5 fictional demo student profiles alongside live accounts (excluded in production).'
                : 'Demo student profiles hidden. Showing real API accounts only.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowDemoInDev((prev) => !prev)}
            className="inline-flex min-h-[34px] shrink-0 items-center self-start rounded-md border border-[#E6E0D6] bg-white px-3 py-1 font-mono text-[11px] font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24] sm:self-auto"
          >
            {showDemoInDev ? 'Hide Demo Profiles' : 'Show Demo Profiles'}
          </button>
        </div>
      )}

      {/* Interactive Controls Bar: Search Input & Shared Sliding Pill Tabs */}
      {!loading && !errorMessage && items.length > 0 && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05, ease: 'easeOut' }}
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534E]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search student or username"
              placeholder="Search student or @username..."
              className="min-h-[42px] w-full rounded-lg border border-[#E6E0D6] bg-white pr-9 pl-10 font-sans text-sm text-[#18181B] placeholder:text-[#78716C] focus:border-[#D95D24] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#18181B]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <LayoutGroup id="leaderboardTabs">
            <div
              role="tablist"
              aria-label="Leaderboard sorting view"
              className="inline-flex w-full rounded-lg border border-[#E6E0D6] bg-[#FDFBF7] p-1 sm:w-auto"
            >
              {LEADERBOARD_TABS.map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.id)}
                    className={[
                      'relative flex-1 rounded-md px-3.5 py-2 font-mono text-xs font-medium transition-colors sm:flex-initial',
                      isSelected
                        ? 'text-white'
                        : 'text-[#57534E] hover:text-[#18181B]',
                    ].join(' ')}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="leaderboardTabPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-md bg-[#D95D24]"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </motion.div>
      )}

      {loading ? (
        <div className="overflow-hidden rounded-xl border border-[#E6E0D6] bg-white py-8">
          <LoadingLines text="Loading" subtext="Loading leaderboard standings..." />
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-[#E6E0D6] bg-white p-6 text-xs text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-[#E6E0D6] bg-white p-8 text-center text-sm text-[#57534E]">
          No active student standings recorded yet.
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-[#E6E0D6] bg-white p-8 text-center text-sm text-[#57534E]">
          <p>No students matched &ldquo;{searchQuery}&rdquo;.</p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="inline-flex min-h-[36px] items-center rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3.5 py-1.5 font-mono text-xs font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24]"
          >
            Clear Search
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* 2. Animated Top-3 Champions Podium */}
          {podium.length === 3 && (
            <section
              aria-label="Top three leaderboard podium"
              className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3 sm:items-end"
            >
              {podium.map((entry) => {
                const style = getPodiumCardStyle(entry.rank);
                const MedalIcon = style.Icon;
                const isCurrentUser =
                  Boolean(currentUsername) && entry.username === currentUsername;
                const acceptanceText = formatAcceptanceRate(entry);

                return (
                  <motion.article
                    key={entry.username}
                    id={`leaderboard-row-${entry.username}`}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : {
                            type: 'spring',
                            stiffness: 260,
                            damping: 24,
                            delay: style.delay,
                          }
                    }
                    whileHover={shouldReduceMotion ? undefined : { y: -4 }}
                    className={[
                      'relative flex flex-col items-center rounded-xl border p-5 text-center transition-colors duration-200',
                      style.cardClass,
                      isCurrentUser ? 'ring-2 ring-[#D95D24]/65' : '',
                    ].join(' ')}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] tabular-nums ${getRankBadgeClass(entry.rank)}`}
                      >
                        <MedalIcon className={`h-3 w-3 ${style.iconClass}`} aria-hidden="true" />
                        <span>#{entry.rank}</span>
                      </span>

                      <div className="flex items-center gap-1">
                        {isCurrentUser && (
                          <span className="rounded bg-[#D95D24]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D95D24]">
                            You
                          </span>
                        )}
                        {entry.demo && (
                          <span className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#57534E]">
                            Demo
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-3">
                      <StudentAvatar
                        entry={entry}
                        sizeClass={style.avatarSize}
                        textSizeClass="text-sm"
                      />
                    </div>

                    <h2 className="mt-3 max-w-full truncate font-display text-base font-bold tracking-[-0.02em] text-[#18181B]">
                      {entry.fullName}
                    </h2>
                    <p className="mt-0.5 max-w-full truncate font-mono text-xs text-[#57534E]">
                      @{entry.username}
                    </p>

                    {entry.specialization && (
                      <span className="mt-2 inline-flex max-w-full truncate rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-0.5 font-sans text-[11px] font-medium text-[#57534E]">
                        {entry.specialization}
                      </span>
                    )}

                    <div className="mt-4 grid w-full grid-cols-3 divide-x divide-[#E6E0D6] rounded-lg border border-[#E6E0D6] bg-[#FAF7F2]/75 py-2">
                      <div className="px-1.5">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                          XP
                        </p>
                        <p className="mt-0.5 text-xs">
                          <AnimatedXpTicker value={entry.totalXp} />
                        </p>
                      </div>
                      <div className="px-1.5">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                          Solved
                        </p>
                        <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[#18181B]">
                          {entry.solvedCount}
                        </p>
                      </div>
                      <div className="px-1.5">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                          Acc.
                        </p>
                        <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[#047857]">
                          {acceptanceText}
                        </p>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </section>
          )}

          {/* 3. Interactive Ranked Leaderboard List */}
          {remaining.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-[#E6E0D6] bg-white">
              <div className="divide-y divide-[#E6E0D6]">
                <AnimatePresence mode="popLayout" initial={false}>
                  {remaining.map((entry, idx) => {
                    const isCurrentUser =
                      Boolean(currentUsername) && entry.username === currentUsername;
                    const acceptanceText = formatAcceptanceRate(entry);
                    const barWidthPercent = computeXpBarPercent(entry.totalXp, leaderXp);

                    return (
                      <motion.div
                        key={entry.username}
                        id={`leaderboard-row-${entry.username}`}
                        layout={!shouldReduceMotion}
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.22,
                          delay: shouldReduceMotion ? 0 : Math.min(idx * 0.03, 0.18),
                          ease: 'easeOut',
                        }}
                        className={[
                          'flex items-center justify-between gap-3 border-l-2 px-4 py-3.5 transition-colors duration-150 sm:px-6 sm:py-4',
                          isCurrentUser
                            ? 'border-l-[#D95D24] bg-[#FAF7F2]'
                            : 'border-l-transparent hover:border-l-[#D95D24] hover:bg-[#FDFBF7]',
                        ].join(' ')}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                          <span
                            className={`inline-flex min-w-[38px] shrink-0 items-center justify-center rounded-md border px-2 py-1 font-mono text-sm tabular-nums ${getRankBadgeClass(entry.rank)}`}
                          >
                            #{entry.rank}
                          </span>

                          <StudentAvatar
                            entry={entry}
                            sizeClass="h-10 w-10"
                            textSizeClass="text-xs"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                              <p className="truncate font-display text-sm font-semibold text-[#18181B] sm:text-[15px]">
                                {entry.fullName}
                              </p>
                              {isCurrentUser && (
                                <span className="rounded bg-[#D95D24]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D95D24]">
                                  You
                                </span>
                              )}
                              {entry.demo && (
                                <span className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#57534E]">
                                  Demo
                                </span>
                              )}
                              {entry.specialization && (
                                <span className="hidden rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2 py-0.5 font-sans text-[11px] font-medium text-[#57534E] sm:inline-flex">
                                  {entry.specialization}
                                </span>
                              )}
                            </div>

                            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-xs tabular-nums text-[#57534E]">
                              <span>@{entry.username}</span>
                              <span aria-hidden="true">·</span>
                              <span>{entry.solvedCount} solved</span>
                              {acceptanceText !== '--' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#047857]">{acceptanceText} acc.</span>
                                </>
                              )}
                            </p>

                            {/* Proportional Horizontal XP Bar */}
                            <div
                              aria-hidden="true"
                              className="mt-2 h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-[#EFECE6]"
                            >
                              <motion.div
                                initial={shouldReduceMotion ? false : { width: '0%' }}
                                animate={{ width: `${barWidthPercent}%` }}
                                transition={{
                                  duration: shouldReduceMotion ? 0 : 0.65,
                                  delay: shouldReduceMotion ? 0 : 0.08,
                                  ease: [0.22, 1, 0.36, 1],
                                }}
                                className="h-full rounded-full bg-[#D95D24]"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#18181B] sm:text-base">
                            {entry.totalXp} XP
                          </span>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>

              {data?.totalPages > 1 && !hasDemoItems && (
                <div className="flex items-center justify-between border-t border-[#E6E0D6] bg-[#FDFBF7] px-4 py-3 text-xs text-[#57534E] sm:px-6">
                  <span className="font-mono text-[11px] tabular-nums">
                    Page {(data?.page ?? 0) + 1} of {data.totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!data?.hasPrevious}
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#E6E0D6] bg-white px-3 py-1 text-xs font-medium text-[#18181B] disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Previous</span>
                    </button>
                    <button
                      type="button"
                      disabled={!data?.hasNext}
                      onClick={() => setPage((p) => p + 1)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#E6E0D6] bg-white px-3 py-1 text-xs font-medium text-[#18181B] disabled:opacity-40"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. Sticky "Your Current Standing" Bar (When Logged In) */}
      {isAuthenticated && currentUserEntry && (
        <aside
          aria-label="Your current standing"
          className="sticky bottom-0 z-20 rounded-t-xl border border-b-0 border-[#E6E0D6] bg-white/95 px-4 py-3 shadow-[0_-6px_24px_rgba(24,24,27,0.06)] backdrop-blur-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <span className="rounded-md border border-[#D95D24]/35 bg-[#FDF1EA] px-2 py-1 font-mono text-xs font-bold tabular-nums text-[#D95D24]">
                #{currentUserEntry.rank}
              </span>
              <StudentAvatar
                entry={currentUserEntry}
                sizeClass="h-8 w-8"
                textSizeClass="text-[11px]"
              />
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-semibold text-[#18181B] sm:text-sm">
                  Your Standing · @{currentUserEntry.username}
                </p>
                <p className="font-mono text-[11px] font-medium tabular-nums text-[#57534E]">
                  <span className="font-semibold text-[#D95D24]">
                    {currentUserEntry.totalXp} XP
                  </span>{' '}
                  · {currentUserEntry.solvedCount} solved
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleJumpToMyRank}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1.5 font-mono text-[11px] font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24]"
            >
              <span>Jump to my rank</span>
              <ArrowDown className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
