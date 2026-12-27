export function formatUnreadBadgeCount(count) {
  const num = Number(count) || 0;
  if (num <= 0) return '';
  if (num > 99) return '99+';
  return String(num);
}

const NOTIFICATION_TYPE_META = {
  NEW_PROBLEM: {
    label: 'New Problem',
    badgeClass: 'border-[#F3D8C8] bg-[#FDF1EA] text-[#D95D24]',
  },
  NEW_SUBJECT: {
    label: 'New Subject',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  IMPORTANT: {
    label: 'Important',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  MAINTENANCE: {
    label: 'Maintenance',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  SYSTEM: {
    label: 'System',
    badgeClass: 'border-[#E6E0D6] bg-[#FAF7F2] text-[#18181B]',
  },
  GENERAL: {
    label: 'Update',
    badgeClass: 'border-[#E6E0D6] bg-[#FAF7F2] text-[#57534E]',
  },
};

export function getNotificationTypeMeta(type) {
  return NOTIFICATION_TYPE_META[type] || NOTIFICATION_TYPE_META.GENERAL;
}

export function formatNotificationDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function sanitizeNotificationTargetUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  return trimmed;
}
