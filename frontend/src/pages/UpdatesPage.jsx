import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  BellOff,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { fetchPublicUpdates } from '../services/notificationService';
import {
  formatNotificationDate,
  getNotificationTypeMeta,
  sanitizeNotificationTargetUrl,
} from '../utils/notificationUtils';

const UPDATE_TYPE_FILTERS = [
  { id: 'ALL', label: 'All Updates' },
  { id: 'IMPORTANT', label: 'Important' },
  { id: 'NEW_PROBLEM', label: 'New Problems' },
  { id: 'NEW_SUBJECT', label: 'New Subjects' },
  { id: 'MAINTENANCE', label: 'Maintenance' },
  { id: 'GENERAL', label: 'General' },
];

export default function UpdatesPage() {
  const { isAuthenticated } = useAuth();
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [page, setPage] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);
  const [data, setData] = useState(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const requestKey = `${typeFilter}:${page}:${reloadTick}`;
  const loading = loadedKey !== requestKey;

  const reload = () => {
    setReloadTick((t) => t + 1);
  };

  useEffect(() => {
    let active = true;
    fetchPublicUpdates({ type: typeFilter, page, size: 12 })
      .then((pageData) => {
        if (!active) return;
        setData(pageData);
        setErrorMessage('');
        setLoadedKey(requestKey);
      })
      .catch((error) => {
        if (!active) return;
        const status = error?.response?.status;
        if (status === 404 || status === 401) {
          setData({ items: [], page: 0, totalPages: 0, hasNext: false, hasPrevious: false });
          setErrorMessage('');
        } else {
          setErrorMessage('Could not load platform updates right now. Please try again.');
        }
        setLoadedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [typeFilter, page, requestKey]);

  const items = Array.isArray(data?.items) ? data.items : [];

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <div className="flex flex-col gap-4 border-b border-[#E6E0D6] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow-label text-[#D95D24]">CodeArena Feed</p>
          <h1 className="mt-1.5 font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#18181B] sm:text-[36px]">
            Updates &amp; Announcements
          </h1>
          <p className="mt-1.5 max-w-prose font-sans text-[15px] leading-[1.65] text-[#44403C]">
            Latest platform releases, newly launched practice subjects, problems, and maintenance notices.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {isAuthenticated ? (
            <Link
              to="/notifications"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#C2410C]"
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>My Notifications</span>
            </Link>
          ) : (
            <Link
              to="/auth"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-4 py-2 text-xs font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24]"
            >
              <Bell className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
              <span>Sign In for Personal Alerts</span>
            </Link>
          )}
        </div>
      </div>

      <div role="tablist" aria-label="Filter updates by type" className="flex flex-wrap gap-2">
        {UPDATE_TYPE_FILTERS.map((tab) => {
          const isSelected = typeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setTypeFilter(tab.id);
                setPage(0);
              }}
              className={[
                'min-h-[40px] rounded-lg border px-4 py-2 font-mono text-xs font-medium transition-colors',
                isSelected
                  ? 'border-[#18181B] bg-[#18181B] text-white'
                  : 'border-[#E6E0D6] bg-white text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]',
              ].join(' ')}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E6E0D6] bg-white">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 font-mono text-xs text-[#57534E]">
            <Loader2 className="h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
            <span>Loading updates...</span>
          </div>
        ) : errorMessage ? (
          <div role="alert" className="space-y-3 p-6 text-xs text-rose-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={reload}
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
              No updates posted yet
            </h2>
            <p className="max-w-sm text-xs leading-relaxed text-[#57534E]">
              Published announcements, new subject launches, and problem updates will appear here.
            </p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-[#E6E0D6]">
              {items.map((item) => {
                const meta = getNotificationTypeMeta(item.type);
                const targetUrl = sanitizeNotificationTargetUrl(
                  item.targetSubjectSlug ? `/subjects/${item.targetSubjectSlug}` : null,
                );
                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[#57534E]">
                          {formatNotificationDate(item.publishedAt)}
                        </span>
                      </div>

                      <h2 className="font-display text-[16px] font-semibold text-[#18181B]">
                        {item.title}
                      </h2>
                      <p className="max-w-prose font-sans text-[14px] leading-[1.65] text-[#44403C]">
                        {item.message}
                      </p>
                    </div>

                    {targetUrl && (
                      <div className="flex shrink-0 items-center self-start sm:self-center">
                        <Link
                          to={targetUrl}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24]"
                        >
                          <span>Explore Subject</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    )}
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
