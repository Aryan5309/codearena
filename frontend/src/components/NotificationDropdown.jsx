import { Link } from 'react-router-dom';
import { BellOff, Check, CheckCheck, ExternalLink, Loader2 } from 'lucide-react';
import {
  formatNotificationDate,
  getNotificationTypeMeta,
  sanitizeNotificationTargetUrl,
} from '../utils/notificationUtils';

export default function NotificationDropdown({
  isAuthenticated = true,
  notifications,
  loading,
  errorMessage,
  unreadCount,
  markingAll,
  onMarkRead,
  onMarkAllRead,
  onClose,
}) {
  return (
    <div
      role="dialog"
      aria-label="Notifications"
      className="fixed inset-x-3 top-[68px] z-50 flex max-h-[calc(100dvh-5.5rem)] w-auto flex-col overflow-hidden rounded-xl border border-[#E6E0D6] bg-white shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:max-h-none sm:w-[min(92vw,380px)]"
    >
      <div className="flex items-center justify-between border-b border-[#E6E0D6] bg-[#FAF7F2] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-display text-sm font-bold tracking-[-0.02em] text-[#18181B]">
            {isAuthenticated ? 'Notifications' : 'Platform Updates'}
          </span>
          {isAuthenticated && unreadCount > 0 && (
            <span className="rounded-full bg-[#D95D24] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-white">
              {unreadCount} new
            </span>
          )}
        </div>

        {isAuthenticated && unreadCount > 0 && (
          <button
            type="button"
            disabled={markingAll}
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D95D24] transition-colors hover:text-[#18181B] disabled:opacity-50"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{markingAll ? 'Marking...' : 'Mark all read'}</span>
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 divide-y divide-[#E6E0D6] overflow-y-auto sm:max-h-[340px]">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 font-mono text-xs text-[#57534E]">
            <Loader2 className="h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
            <span>Loading notifications...</span>
          </div>
        ) : errorMessage ? (
          <div className="p-5 text-center text-xs text-rose-700">
            {errorMessage}
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
            <BellOff className="h-6 w-6 text-[#A1A1AA]" aria-hidden="true" />
            <p className="font-display text-sm font-semibold text-[#18181B]">
              You&apos;re all caught up
            </p>
            <p className="text-xs text-[#57534E]">
              {isAuthenticated
                ? 'New problems, subjects, and announcements will appear here.'
                : 'Sign in to receive personal notifications, or browse public platform updates.'}
            </p>
          </div>
        ) : (
          notifications.map((item) => {
            const meta = getNotificationTypeMeta(item.type);
            const rawTarget =
              item.targetUrl ||
              (item.targetSubjectSlug ? `/subjects/${item.targetSubjectSlug}` : null);
            const targetUrl = sanitizeNotificationTargetUrl(rawTarget);
            const timestamp = item.createdAt || item.publishedAt;
            const isUnread = isAuthenticated && !item.read;

            return (
              <div
                key={item.id}
                className={[
                  'p-3.5 transition-colors',
                  isUnread ? 'bg-[#FDFBF7]' : 'bg-white',
                ].join(' ')}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-[#57534E]">
                    {formatNotificationDate(timestamp)}
                  </span>
                </div>

                <div className="mt-1.5 flex items-start gap-2">
                  {isUnread && (
                    <span
                      aria-label="Unread"
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#D95D24]"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[13px] font-semibold text-[#18181B]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 font-sans text-xs leading-relaxed text-[#44403C]">
                      {item.message}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  {targetUrl ? (
                    <Link
                      to={targetUrl}
                      onClick={() => {
                        if (isUnread) onMarkRead(item.id);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D95D24] hover:text-[#18181B]"
                    >
                      <span>Open</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  ) : (
                    <span />
                  )}

                  {isUnread && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(item.id)}
                      className="inline-flex items-center gap-1 rounded border border-[#E6E0D6] bg-white px-2 py-0.5 text-[11px] font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24]"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Mark read</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2.5">
        {isAuthenticated ? (
          <>
            <Link
              to="/notifications"
              onClick={onClose}
              className="inline-flex items-center justify-center text-xs font-semibold text-[#D95D24] transition-colors hover:text-[#18181B]"
            >
              View All Notifications
            </Link>
            <Link
              to="/updates"
              onClick={onClose}
              className="inline-flex items-center justify-center text-xs font-medium text-[#57534E] transition-colors hover:text-[#18181B]"
            >
              Platform Updates
            </Link>
          </>
        ) : (
          <>
            <Link
              to="/updates"
              onClick={onClose}
              className="inline-flex items-center justify-center text-xs font-semibold text-[#D95D24] transition-colors hover:text-[#18181B]"
            >
              View All Updates
            </Link>
            <Link
              to="/auth"
              onClick={onClose}
              className="inline-flex items-center justify-center text-xs font-medium text-[#57534E] transition-colors hover:text-[#18181B]"
            >
              Sign In
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
