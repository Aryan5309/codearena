package com.codearena.dto;

import java.util.List;

/**
 * Summary statistics and recent dispatch activity for the Admin Notifications view.
 */
public record AdminNotificationStatsResponse(
		long totalNotifications,
		long unreadNotifications,
		List<RecentNotificationItem> recentNotifications
) {
	public record RecentNotificationItem(
			Long id,
			String username,
			String title,
			String message,
			String type,
			boolean read,
			java.time.Instant createdAt
	) {
	}
}
