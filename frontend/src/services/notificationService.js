import apiClient from './api';

export const NOTIFICATIONS_UPDATED_EVENT = 'codearena:notifications-updated';

let inFlightUnreadCountPromise = null;
let cachedUnreadCount = null;
let cachedUnreadFetchedAt = 0;
const UNREAD_COUNT_DEDUPE_MS = 2000;

export function invalidateUnreadCountCache() {
  cachedUnreadCount = null;
  cachedUnreadFetchedAt = 0;
}

export function emitNotificationsUpdated() {
  invalidateUnreadCountCache();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
  }
}

export async function fetchNotifications({ filter = 'all', page = 0, size = 15 } = {}) {
  const response = await apiClient.get('/api/notifications', {
    params: { filter, page, size },
  });
  return response.data;
}

export async function fetchUnreadNotificationCount({ force = false } = {}) {
  const now = Date.now();
  if (!force && cachedUnreadCount !== null && now - cachedUnreadFetchedAt < UNREAD_COUNT_DEDUPE_MS) {
    return cachedUnreadCount;
  }
  if (inFlightUnreadCountPromise) {
    return inFlightUnreadCountPromise;
  }

  inFlightUnreadCountPromise = apiClient
    .get('/api/notifications/unread-count')
    .then((response) => {
      const count = typeof response.data?.unreadCount === 'number' ? response.data.unreadCount : 0;
      cachedUnreadCount = count;
      cachedUnreadFetchedAt = Date.now();
      return count;
    })
    .finally(() => {
      inFlightUnreadCountPromise = null;
    });

  return inFlightUnreadCountPromise;
}

export async function markNotificationRead(id) {
  const response = await apiClient.patch(`/api/notifications/${encodeURIComponent(id)}/read`);
  emitNotificationsUpdated();
  return response.data;
}

export async function markAllNotificationsRead() {
  const response = await apiClient.patch('/api/notifications/read-all');
  emitNotificationsUpdated();
  return response.data;
}

export async function fetchPublicUpdates({ type, page = 0, size = 15 } = {}) {
  const params = { page, size };
  if (type && type !== 'ALL') {
    params.type = type;
  }
  const response = await apiClient.get('/api/announcements', {
    params,
    _skipColdStartRetry: true,
  });
  return response.data;
}
