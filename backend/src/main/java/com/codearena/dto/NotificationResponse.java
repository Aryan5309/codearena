package com.codearena.dto;

import com.codearena.entity.NotificationType;
import java.time.Instant;

/**
 * Student-safe representation of a persistent notification.
 */
public record NotificationResponse(
		Long id,
		String title,
		String message,
		NotificationType type,
		String targetUrl,
		boolean read,
		Instant createdAt,
		Instant readAt
) {
}
