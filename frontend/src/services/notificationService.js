import apiClient from './api';

export const NOTIFICATIONS_UPDATED_EVENT = 'codearena:notifications-updated';

export function emitNotificationsUpdated() {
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

export async function fetchUnreadNotificationCount() {
  const response = await apiClient.get('/api/notifications/unread-count');
  return typeof response.data?.unreadCount === 'number' ? response.data.unreadCount : 0;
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
