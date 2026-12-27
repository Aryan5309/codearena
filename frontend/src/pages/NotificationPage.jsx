import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BellOff,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  fetchNotifications,
  fetchPublicUpdates,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';
import {
  formatNotificationDate,
  getNotificationTypeMeta,
  sanitizeNotificationTargetUrl,
} from '../utils/notificationUtils';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'read', label: 'Read' },
  { id: 'updates', label: 'Platform Updates' },
];

export default function NotificationPage() {
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);
  const [data, setData] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');
  const [markingAll, setMarkingAll] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const requestKey = `${filter}:${page}:${reloadTick}`;
  const loading = loadedKey !== requestKey;

  const loadData = () => {
    setReloadTick((t) => t + 1);
  };

  useEffect(() => {
    let active = true;
    const listPromise =
      filter === 'updates'
        ? fetchPublicUpdates({ page, size: 12 }).catch((err) => {
            const status = err?.response?.status;
            if (status === 404 || status === 401) {
              return { items: [], page: 0, totalPages: 0, hasNext: false, hasPrevious: false };
            }
            throw err;
          })
        : fetchNotifications({ filter, page, size: 12 });

    Promise.all([
      listPromise,
      fetchUnreadNotificationCount(),
    ])
      .then(([pageData, unread]) => {
        if (!active) return;
        setData(pageData);
        setUnreadCount(unread);
        setErrorMessage('');
        setLoadedKey(requestKey);
      })
      .catch(() => {
        if (!active) return;
        setErrorMessage('Could not load your notifications right now. Please try again.');
        setLoadedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [filter, page, requestKey]);

  const handleFilterChange = (nextFilter) => {
    setFilter(nextFilter);
    setPage(0);
  };

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setData((prev) => {
        if (!prev?.items) return prev;
        const nextItems =
          filter === 'unread'
            ? prev.items.filter((item) => item.id !== id)
            : prev.items.map((item) => (item.id === id ? { ...item, read: true } : item));
        return { ...prev, items: nextItems };
      });
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Reload on failure to keep state accurate
      loadData();
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setUnreadCount(0);
      await loadData();
    } finally {
      setMarkingAll(false);
    }
  };

  const items = Array.isArray(data?.items) ? data.items : [];

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <div className="flex flex-col gap-4 border-b border-[#E6E0D6] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow-label text-[#D95D24]">Notification Centre</p>
          <h1 className="mt-1.5 font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#18181B] sm:text-[36px]">
            Notifications
          </h1>
          <p className="mt-1.5 max-w-prose font-sans text-[15px] leading-[1.65] text-[#44403C]">
            Updates on new practice problems, launched subjects, and important CodeArena announcements.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={handleMarkAllRead}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#C2410C] disabled:opacity-60"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{markingAll ? 'Marking all...' : `Mark All Read (${unreadCount})`}</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter notifications"
        className="flex flex-wrap gap-2"
      >
        {FILTER_TABS.map((tab) => {
          const isSelected = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleFilterChange(tab.id)}
              className={[
                'min-h-[40px] rounded-lg border px-4 py-2 font-mono text-xs font-medium transition-colors',
                isSelected
                  ? 'border-[#18181B] bg-[#18181B] text-white'
                  : 'border-[#E6E0D6] bg-white text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]',
              ].join(' ')}
            >
              {tab.label}
              {tab.id === 'unread' && unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
          );
        })}
      </div>

      {/* List Container */}
      <div className="overflow-hidden rounded-xl border border-[#E6E0D6] bg-white">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 font-mono text-xs text-[#57534E]">
            <Loader2 className="h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
            <span>Loading notifications...</span>
          </div>
        ) : errorMessage ? (
          <div role="alert" className="space-y-3 p-6 text-xs text-rose-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2 text-xs font-medium text-[#18181B] hover:border-[#D95D24] hover:text-[#D95D24]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
            <BellOff className="h-7 w-7 text-[#A1A1AA]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#18181B]">
              No notifications to show
            </h2>
            <p className="max-w-sm text-xs leading-relaxed text-[#57534E]">
              {filter === 'unread'
                ? 'You have read all your notifications.'
                : filter === 'updates'
                  ? 'Published platform announcements and updates will appear here.'
                  : 'When new problems, subjects, or announcements are published, they will show up here.'}
            </p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-[#E6E0D6]">
              {items.map((item) => {
                const isUpdateItem = filter === 'updates';
                const meta = getNotificationTypeMeta(item.type);
                const rawTarget =
                  item.targetUrl ||
                  (item.targetSubjectSlug ? `/subjects/${item.targetSubjectSlug}` : null);
                const targetUrl = sanitizeNotificationTargetUrl(rawTarget);
                const isUnread = !isUpdateItem && !item.read;
                const timestamp = item.createdAt || item.publishedAt;
                return (
                  <li
                    key={item.id}
                    className={[
                      'flex flex-col gap-3 p-5 transition-colors sm:flex-row sm:items-start sm:justify-between',
                      !isUnread ? 'bg-white' : 'border-l-2 border-l-[#D95D24] bg-[#FDFBF7]',
                    ].join(' ')}
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        {isUnread && (
                          <span className="rounded bg-[#FDF1EA] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#D95D24]">
                            Unread
                          </span>
                        )}
                        <span className="font-mono text-[11px] tabular-nums text-[#57534E]">
                          {formatNotificationDate(timestamp)}
                        </span>
                      </div>

                      <h2 className="font-display text-[16px] font-semibold text-[#18181B]">
                        {item.title}
                      </h2>
                      <p className="max-w-prose font-sans text-[14px] leading-[1.65] text-[#44403C]">
                        {item.message}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
                      {targetUrl && (
                        <Link
                          to={targetUrl}
                          onClick={() => {
                            if (isUnread) handleMarkRead(item.id);
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24]"
                        >
                          <span>Open</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                      {isUnread && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(item.id)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24]"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Mark Read</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {data?.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#E6E0D6] bg-[#FDFBF7] px-5 py-3 text-xs text-[#57534E]">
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
          </>
        )}
      </div>
    </div>
  );
}
