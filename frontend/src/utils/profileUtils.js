export const VERDICT_FILTER_OPTIONS = [
  'ALL',
  'ACCEPTED',
  'WRONG_ANSWER',
  'COMPILATION_ERROR',
  'RUNTIME_ERROR',
  'TIME_LIMIT_EXCEEDED',
];

const VERDICT_META = {
  ALL: { label: 'All', badgeClass: '' },
  ACCEPTED: {
    label: 'Accepted',
    badgeClass: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  },
  WRONG_ANSWER: {
    label: 'Wrong Answer',
    badgeClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  },
  COMPILATION_ERROR: {
    label: 'Compilation Error',
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  },
  RUNTIME_ERROR: {
    label: 'Runtime Error',
    badgeClass: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
  },
  TIME_LIMIT_EXCEEDED: {
    label: 'Time Limit Exceeded',
    badgeClass: 'bg-[#F4F4F5] text-[#3F3F46] border-[#E4E4E7]',
  },
};

export function getVerdictMeta(verdict) {
  return (
    VERDICT_META[verdict] || {
      label: verdict || 'Unknown',
      badgeClass: 'bg-[#F4F4F5] text-[#3F3F46] border-[#E4E4E7]',
    }
  );
}

export function getInitials(fullName = '') {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function computeLevelInfo(rawTotalXp) {
  const totalXp = typeof rawTotalXp === 'number' && rawTotalXp > 0 ? rawTotalXp : 0;
  const level = Math.floor(totalXp / 500) + 1;
  const nextLevelXp = level * 500;
  const levelProgressXp = totalXp % 500;
  const xpPercent = Math.min(100, Math.round((levelProgressXp / 500) * 100));
  return { totalXp, level, nextLevelXp, xpPercent };
}

export function formatAccuracy(accuracyPercent) {
  if (typeof accuracyPercent !== 'number' || Number.isNaN(accuracyPercent)) {
    return '0.0%';
  }
  return `${accuracyPercent.toFixed(1)}%`;
}

export function computePercentage(numerator, denominator) {
  if (!denominator || denominator <= 0 || !numerator || numerator <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((numerator / denominator) * 100));
}

function toLocalDateKey(input) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(date, deltaDays) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + deltaDays);
  return copy;
}

export function computeCurrentStreakDays(submissions = [], referenceDate = new Date()) {
  if (!Array.isArray(submissions) || submissions.length === 0) return 0;

  const activeDates = new Set();
  for (const item of submissions) {
    if (!item?.createdAt) continue;
    const key = toLocalDateKey(item.createdAt);
    if (key) activeDates.add(key);
  }
  if (activeDates.size === 0) return 0;

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const todayKey = toLocalDateKey(today);
  const yesterday = addDays(today, -1);
  const yesterdayKey = toLocalDateKey(yesterday);

  let cursor = null;
  if (activeDates.has(todayKey)) {
    cursor = today;
  } else if (activeDates.has(yesterdayKey)) {
    cursor = yesterday;
  } else {
    return 0;
  }

  let streak = 0;
  while (activeDates.has(toLocalDateKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function getHeatmapColorForCount(count) {
  if (!count || count <= 0) return '#EFECE6';
  if (count === 1) return '#FDBA74';
  if (count <= 3) return '#EA580C';
  return '#9A3412';
}

export function buildActivityHeatmap(
  submissions = [],
  weeks = 12,
  referenceDate = new Date(),
) {
  const countByDate = new Map();
  if (Array.isArray(submissions)) {
    for (const item of submissions) {
      if (!item?.createdAt) continue;
      const key = toLocalDateKey(item.createdAt);
      if (key) {
        countByDate.set(key, (countByDate.get(key) || 0) + 1);
      }
    }
  }

  const endDay = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  // Align grid end to Saturday of current week so columns run Sun..Sat cleanly
  const endWeekday = endDay.getDay();
  const gridEnd = addDays(endDay, 6 - endWeekday);
  const totalDays = weeks * 7;
  const gridStart = addDays(gridEnd, -(totalDays - 1));

  const columns = [];
  let totalActivityCount = 0;
  let activeDaysCount = 0;

  for (let w = 0; w < weeks; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const cellDate = addDays(gridStart, w * 7 + d);
      const isFuture = cellDate.getTime() > endDay.getTime();
      const dateKey = toLocalDateKey(cellDate);
      const count = isFuture ? 0 : countByDate.get(dateKey) || 0;
      if (!isFuture && count > 0) {
        totalActivityCount += count;
        activeDaysCount += 1;
      }
      const label = cellDate.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      days.push({
        dateKey,
        label,
        count,
        isFuture,
        color: isFuture ? 'transparent' : getHeatmapColorForCount(count),
      });
    }
    columns.push(days);
  }

  return { columns, totalActivityCount, activeDaysCount };
}

export function computeEarnedMilestones(stats) {
  const totalSubmissions = stats?.totalSubmissions ?? 0;
  const solvedCount = stats?.solvedCount ?? 0;
  const totalXp = stats?.totalXp ?? 0;
  const accuracyPercent = stats?.accuracyPercent ?? 0;
  const subjectsWithSolves = Array.isArray(stats?.subjectProgress)
    ? stats.subjectProgress.filter((s) => (s?.solvedCount ?? 0) > 0).length
    : 0;

  return [
    {
      id: 'first-code',
      label: 'First Code',
      description: 'Submit or solve at least 1 coding problem',
      unlocked: totalSubmissions >= 1 || solvedCount >= 1,
    },
    {
      id: 'xp-100',
      label: '100 XP Club',
      description: 'Reach 100 cumulative XP',
      unlocked: totalXp >= 100,
    },
    {
      id: 'multi-subject',
      label: 'Multi-Subject',
      description: 'Solve problems across 2 or more subjects',
      unlocked: subjectsWithSolves >= 2,
    },
    {
      id: 'accuracy-pro',
      label: 'Accuracy Pro',
      description: 'Maintain 75%+ accuracy over 3+ submissions',
      unlocked: totalSubmissions >= 3 && accuracyPercent >= 75,
    },
  ];
}

export function formatRelativeTime(isoString, referenceDate = new Date()) {
  if (!isoString) return '--';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--';

  const diffMs = referenceDate.getTime() - date.getTime();
  if (diffMs < 0) {
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d ago`;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const MAX_SOLVES_PAGE_SIZE = 50;

export function clampSolvesPageSize(size, maxSize = MAX_SOLVES_PAGE_SIZE) {
  const numeric = Number(size);
  if (!Number.isFinite(numeric) || numeric < 1) {
    return 10;
  }
  return Math.min(Math.trunc(numeric), maxSize);
}

/**
 * Walks all pages of GET /api/users/me/solves using a backend-compliant page size (<= 50)
 * and returns a deduplicated Set of solved problem slugs.
 */
export async function collectAllSolvedProblemSlugs({
  fetchPage,
  pageSize = MAX_SOLVES_PAGE_SIZE,
  maxPages = 50,
} = {}) {
  if (typeof fetchPage !== 'function') {
    throw new Error('fetchPage callback is required.');
  }

  const safeSize = clampSolvesPageSize(pageSize, MAX_SOLVES_PAGE_SIZE);
  const safeMaxPages = Math.max(1, Number.isFinite(maxPages) ? Math.trunc(maxPages) : 50);
  const solvedSlugs = new Set();

  for (let page = 0; page < safeMaxPages; page += 1) {
    const data = await fetchPage({ page, size: safeSize });
    const items = Array.isArray(data?.items) ? data.items : [];
    for (const item of items) {
      if (item && typeof item.problemSlug === 'string' && item.problemSlug.trim()) {
        solvedSlugs.add(item.problemSlug.trim());
      }
    }

    const totalPages = Number.isFinite(data?.totalPages) ? Number(data.totalPages) : null;
    const explicitHasNext = typeof data?.hasNext === 'boolean' ? data.hasNext : null;
    const hasMore =
      explicitHasNext !== null
        ? explicitHasNext
        : totalPages !== null
          ? page + 1 < totalPages
          : items.length >= safeSize;

    if (!hasMore || items.length === 0) {
      break;
    }
  }

  return solvedSlugs;
}
