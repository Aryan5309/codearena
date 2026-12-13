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
