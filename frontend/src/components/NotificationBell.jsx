import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import {
  NOTIFICATIONS_UPDATED_EVENT,
  fetchNotifications,
  fetchPublicUpdates,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';
import { formatUnreadBadgeCount } from '../utils/notificationUtils';
import NotificationDropdown from './NotificationDropdown';

export default function NotificationBell({ isAuthenticated }) {
  const containerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadUnreadCount = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }
    try {
      const count = await fetchUnreadNotificationCount();
      setUnreadCount(count);
    } catch {
      // Quietly avoid disturbing navbar if count polling fails transiently
    }
  }, [isAuthenticated]);

  const loadRecent = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      if (isAuthenticated) {
        const data = await fetchNotifications({ filter: 'all', page: 0, size: 6 });
        setNotifications(Array.isArray(data?.items) ? data.items : []);
      } else {
        const data = await fetchPublicUpdates({ page: 0, size: 6 });
        setNotifications(Array.isArray(data?.items) ? data.items : []);
      }
    } catch (error) {
      const status = error?.response?.status;
      if (!isAuthenticated && (status === 401 || status === 404)) {
        setNotifications([]);
      } else {
        setErrorMessage('Could not load notifications right now.');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }
    let active = true;

    fetchUnreadNotificationCount()
      .then((count) => {
        if (active) setUnreadCount(count);
      })
      .catch(() => {});

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      loadUnreadCount();
    }, 45000);
    const handleUpdate = () => {
      loadUnreadCount();
      if (openRef.current) loadRecent();
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleUpdate);

    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleUpdate);
    };
  }, [isAuthenticated, loadUnreadCount, loadRecent]);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      loadRecent();
      if (isAuthenticated) {
        loadUnreadCount();
      }
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, read: true } : item)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
      setUnreadCount(0);
    } finally {
      setMarkingAll(false);
    }
  };

  const effectiveUnreadCount = isAuthenticated ? unreadCount : 0;
  const badgeText = formatUnreadBadgeCount(effectiveUnreadCount);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          effectiveUnreadCount > 0
            ? `Notifications (${effectiveUnreadCount} unread)`
            : 'Notifications'
        }
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E0D6] bg-white text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {badgeText && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -top-1.5 -right-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#D95D24] px-1 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums text-white"
          >
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <NotificationDropdown
          isAuthenticated={isAuthenticated}
          notifications={notifications}
          loading={loading}
          errorMessage={errorMessage}
          unreadCount={effectiveUnreadCount}
          markingAll={markingAll}
          onMarkRead={handleMarkRead}
          onMarkAllRead={handleMarkAllRead}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
